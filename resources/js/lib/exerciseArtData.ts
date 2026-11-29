import table from '@/data/exerciseArt.json'
import { findArt, type Art, type ArtTable } from '@/lib/exerciseArt'

const files = import.meta.glob('../assets/exercises/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const url = (name: string): string | null => files[`../assets/exercises/${name}`] ?? null

export interface Found { art: Art; urls: string[] }

/** The picture(s) for a Hevy title, or null. Images load lazily from hashed asset URLs. */
export function artFor(title: string | null | undefined): Found | null {
  const art = findArt(title, table as ArtTable)
  if (!art) return null
  const urls = art.imgs.map(url).filter((u): u is string => !!u)
  return urls.length ? { art, urls } : null
}
