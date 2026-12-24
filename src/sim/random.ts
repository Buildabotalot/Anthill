// Mulberry32 with the stream position in the JSON snapshot.
export interface Stream { seed: number }
export const HZ = 60
export const DT = 1 / HZ
export function random(s: Stream) {
  let t = s.seed = (s.seed + 0x6d2b79f5) >>> 0
  t = Math.imul(t ^ t >>> 15, t | 1)
  t ^= t + Math.imul(t ^ t >>> 7, t | 61)
  return ((t ^ t >>> 14) >>> 0) / 4294967296
}
export function pick<T>(s: Stream, items: readonly T[]): T {
  if (!items.length) throw new Error('Empty draw')
  return items[Math.floor(random(s) * items.length)]
}
