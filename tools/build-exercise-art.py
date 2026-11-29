#!/usr/bin/env python3
"""Builds resources/js/data/exerciseArt.json and copies the matching RepDB images.

Usage: python3 tools/build-exercise-art.py /path/to/clone/of/sergei-argutin/exercise-dataset

Matching is a HAND-MADE alias table (Hevy title -> RepDB name). 'e' = same movement,
'c' = close (different equipment/grip), shown with a "similar movement" note.
Anything not listed gets NO picture. Never add a guess. Images: RepDB free tier,
in-app use only, credit on the About page (see LICENSE-DATA.md).
"""
import json, re, shutil, sys, os
src = sys.argv[1]
A = {  # hevy title: (repdb name, tier)
 'Bench Press (Barbell)': ('Barbell Bench Press','e'), 'Bench Press (Dumbbell)': ('Dumbbell Bench Press','e'),
 'Bench Press (Smith Machine)': ('Smith Machine Bench Press','e'), 'Bench Press - Close Grip (Barbell)': ('Close-Grip Bench Press','e'),
 'Bent Over Row (Barbell)': ('Bent-Over Barbell Row','e'), 'Bent Over Row (Dumbbell)': ('Bent-Over Dumbbell Row','e'),
 'Bicep Curl (Barbell)': ('Barbell Curl','e'), 'Bicep Curl (Cable)': ('Cable Curl','e'),
 'Bulgarian Split Squat (Dumbbell)': ('Bulgarian Split Squat','e'), 'Butterfly (Pec Deck)': ('Pec Deck','e'),
 'Cable Crunch': ('Cable Crunch','e'), 'Chest Dip (Weighted)': ('Weighted Dips','e'), 'Chest Fly (Dumbbell)': ('Dumbbell Fly','e'),
 'Chest Press (Machine)': ('Machine Chest Press','e'), 'Chest Supported Incline Row (Dumbbell)': ('Chest-Supported Dumbbell Row','c'),
 'Chest Supported T Bar Row': ('Chest-Supported Machine Row','c'), 'Concentration Curl': ('Concentration Curl','e'),
 'Dead Bug': ('Dead Bug','e'), 'Dead Hang': ('Dead Hang','e'), 'Deadlift (Barbell)': ('Barbell Deadlift','e'),
 'Deadlift (Trap bar)': ('Hex Bar Deadlift','e'), 'Dumbbell Row': ('Single-Arm Dumbbell Row','e'), 'EZ Bar Biceps Curl': ('EZ-Bar Curl','e'),
 'Face Pull': ('Cable Face Pull','e'), 'Front Squat': ('Front Squat','e'), 'Goblet Squat': ('Goblet Squat','e'),
 'Hammer Curl (Dumbbell)': ('Dumbbell Hammer Curl','e'), 'Hanging Leg Raise': ('Hanging Leg Raise','e'), 'Hip Thrust (Barbell)': ('Barbell Hip Thrust','e'),
 'Incline Bench Press (Dumbbell)': ('Incline Dumbbell Press','e'), 'Incline Chest Fly (Dumbbell)': ('Incline Dumbbell Fly','e'),
 'Inverted Row': ('Inverted Row','e'), 'Iso-Lateral Row (Machine)': ('Chest-Supported Machine Row','c'), 'Jump Rope': ('Jump Rope','e'),
 'Lat Pulldown (Cable)': ('Lat Pulldown','e'), 'Lat Pulldown (Machine)': ('Lat Pulldown','e'),
 'Lateral Raise (Cable)': ('Cable Lateral Raise','e'), 'Lateral Raise (Dumbbell)': ('Dumbbell Lateral Raise','e'),
 'Leg Extension (Machine)': ('Leg Extension','e'), 'Leg Press (Machine)': ('Leg Press','e'), 'Low Cable Fly Crossovers': ('Cable Fly','c'),
 'Lying Leg Curl (Machine)': ('Lying Leg Curl','e'), 'Overhead Press (Barbell)': ('Barbell Overhead Press','e'),
 'Overhead Triceps Extension (Cable)': ('Cable Overhead Tricep Extension','e'), 'Plank': ('Plank','e'),
 'Preacher Curl (Barbell)': ('Barbell Preacher Curl','e'), 'Pull Up': ('Pull-Up','e'), 'Pull Up (Assisted)': ('Assisted Pull Ups','e'),
 'Pull Up (Weighted)': ('Weighted Pull-Up','e'), 'Rear Delt Reverse Fly (Machine)': ('Machine Reverse Fly','e'),
 'Reverse Grip Lat Pulldown (Cable)': ('Reverse Grip Lat Pulldown','e'), 'Romanian Deadlift (Barbell)': ('Romanian Deadlift','e'),
 'Romanian Deadlift (Dumbbell)': ('Dumbbell Romanian Deadlift','e'), 'Seated Cable Row - Bar Grip': ('Seated Cable Row','e'),
 'Seated Calf Raise': ('Seated Calf Raise','e'), 'Seated Incline Curl (Dumbbell)': ('Incline Dumbbell Curl','e'),
 'Seated Incline Hammer Curl (Dumbbell)': ('Incline Hammer Curl','e'), 'Seated Leg Curl (Machine)': ('Seated Leg Curl','e'),
 'Seated Overhead Press (Dumbbell)': ('Seated Dumbbell Shoulder Press','e'), 'Shoulder Press (Dumbbell)': ('Dumbbell Shoulder Press','e'),
 'Single Arm Tricep Extension (Dumbbell)': ('Single-Arm Dumbbell Overhead Tricep Extension','c'),
 'Single Leg Standing Calf Raise (Dumbbell)': ('Single Leg Calf Raise','c'), 'Spider Curl (Barbell)': ('Spider Curl','e'),
 'Squat (Barbell)': ('Barbell Back Squat','e'), 'Standing Calf Raise (Dumbbell)': ('Dumbbell Calf Raise','e'),
 'Standing Calf Raise (Smith)': ('Smith Machine Calf Raise','e'), 'Standing Military Press (Barbell)': ('Barbell Overhead Press','e'),
 'Straight Arm Lat Pulldown (Cable)': ('Straight-Arm Pulldown','e'), 'T Bar Row': ('T-Bar Row','e'),
 'Triceps Dip': ('Chest Dips','c'), 'Triceps Extension (Cable)': ('Cable Tricep Pushdown','c'), 'Triceps Pushdown': ('Cable Tricep Pushdown','e'),
 'Triceps Rope Pushdown': ('Cable Tricep Pushdown','c'), 'Walking Lunge (Dumbbell)': ('Walking Lunge','e'),
}
ex = {e['name_en']: e for e in json.load(open(f'{src}/exercises.json'))['exercises']}
norm = lambda s: re.sub(r'[^a-z0-9]+', ' ', s.lower()).strip()
out, ids, bad = {}, set(), []
for hevy, (name, tier) in A.items():
    e = ex.get(name)
    if not e: bad.append((hevy, name)); continue
    fl = e['images']['flat']  # {start, peak} or {main} for static holds
    files = [fl[k] for k in ('start', 'peak') if k in fl] or [fl['main']]
    out[norm(hevy)] = {'id': e['id'], 'name': e['name_en'], 'tier': tier, 'how': e['description_en'],
                       'imgs': [os.path.basename(f) for f in files]}
    ids.update(files)
if bad: sys.exit(f'missing in RepDB: {bad}')
dst = 'resources/js/assets/exercises'
for f in os.listdir(dst): os.remove(f'{dst}/{f}')
for f in sorted(ids): shutil.copy(f'{src}/{f}', f'{dst}/{os.path.basename(f)}')
json.dump(out, open('resources/js/data/exerciseArt.json', 'w'), indent=1, ensure_ascii=False)
print(len(out), 'titles,', len(ids), 'image files')
