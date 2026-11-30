import type { Position, SquadPlayer } from '../types'

export const PITCH_W = 1406
export const PITCH_H = 792

export type FormationKey = '4-3-3' | '4-2-3-1' | '4-4-2' | '3-5-2' | '5-4-1' | '4-1-4-1'

export const FORMATION_KEYS: FormationKey[] = [
  '4-3-3',
  '4-2-3-1',
  '4-4-2',
  '3-5-2',
  '5-4-1',
  '4-1-4-1',
]

export interface FormationSlot {
  pos: Position
  x: number // pixel x on home side (1406 x 792)
  y: number // pixel y on home side (1406 x 792)
}

/**
 * Home-side coordinates (11 slots) ordered to match s0..s10 in 4-3-3
 * so existing saved photos stay on their corresponding pitch spots.
 */
export const FORMATIONS: Record<FormationKey, FormationSlot[]> = {
  '4-3-3': [
    { pos: 'LB',  x: 352, y: 195 }, // s0
    { pos: 'CM',  x: 460, y: 220 }, // s1
    { pos: 'LW',  x: 628, y: 220 }, // s2
    { pos: 'CB',  x: 338, y: 305 }, // s3
    { pos: 'GK',  x: 218, y: 360 }, // s4
    { pos: 'CDM', x: 448, y: 365 }, // s5
    { pos: 'ST',  x: 622, y: 365 }, // s6
    { pos: 'CB',  x: 317, y: 425 }, // s7
    { pos: 'CM',  x: 438, y: 510 }, // s8
    { pos: 'RW',  x: 616, y: 510 }, // s9
    { pos: 'RB',  x: 302, y: 560 }, // s10
  ],
  '4-2-3-1': [
    { pos: 'LB',  x: 352, y: 195 },
    { pos: 'CDM', x: 425, y: 280 },
    { pos: 'LW',  x: 530, y: 210 },
    { pos: 'CB',  x: 338, y: 305 },
    { pos: 'GK',  x: 218, y: 360 },
    { pos: 'CAM', x: 522, y: 365 },
    { pos: 'ST',  x: 642, y: 365 },
    { pos: 'CB',  x: 317, y: 425 },
    { pos: 'CDM', x: 412, y: 450 },
    { pos: 'RW',  x: 515, y: 520 },
    { pos: 'RB',  x: 302, y: 560 },
  ],
  '4-4-2': [
    { pos: 'LB',  x: 352, y: 195 },
    { pos: 'LM',  x: 465, y: 195 },
    { pos: 'ST',  x: 622, y: 285 },
    { pos: 'CB',  x: 338, y: 305 },
    { pos: 'GK',  x: 218, y: 360 },
    { pos: 'CM',  x: 452, y: 310 },
    { pos: 'ST',  x: 616, y: 445 },
    { pos: 'CB',  x: 317, y: 425 },
    { pos: 'CM',  x: 442, y: 425 },
    { pos: 'RM',  x: 428, y: 550 },
    { pos: 'RB',  x: 302, y: 560 },
  ],
  '3-5-2': [
    { pos: 'CB',  x: 344, y: 245 },
    { pos: 'LM',  x: 465, y: 190 },
    { pos: 'ST',  x: 622, y: 285 },
    { pos: 'CB',  x: 326, y: 365 },
    { pos: 'GK',  x: 218, y: 360 },
    { pos: 'CDM', x: 438, y: 365 },
    { pos: 'ST',  x: 616, y: 445 },
    { pos: 'CB',  x: 308, y: 495 },
    { pos: 'CM',  x: 490, y: 285 },
    { pos: 'CM',  x: 480, y: 450 },
    { pos: 'RM',  x: 428, y: 550 },
  ],
  '5-4-1': [
    { pos: 'LB',  x: 356, y: 185 },
    { pos: 'LM',  x: 468, y: 205 },
    { pos: 'CM',  x: 452, y: 315 },
    { pos: 'CB',  x: 338, y: 285 },
    { pos: 'GK',  x: 218, y: 360 },
    { pos: 'CB',  x: 324, y: 375 },
    { pos: 'ST',  x: 626, y: 365 },
    { pos: 'CB',  x: 312, y: 470 },
    { pos: 'CM',  x: 442, y: 430 },
    { pos: 'RM',  x: 428, y: 545 },
    { pos: 'RB',  x: 298, y: 565 },
  ],
  '4-1-4-1': [
    { pos: 'LB',  x: 352, y: 195 },
    { pos: 'LM',  x: 512, y: 195 },
    { pos: 'CM',  x: 502, y: 305 },
    { pos: 'CB',  x: 338, y: 305 },
    { pos: 'GK',  x: 218, y: 360 },
    { pos: 'CDM', x: 415, y: 365 },
    { pos: 'ST',  x: 632, y: 365 },
    { pos: 'CB',  x: 317, y: 425 },
    { pos: 'CM',  x: 492, y: 430 },
    { pos: 'RM',  x: 478, y: 545 },
    { pos: 'RB',  x: 302, y: 560 },
  ],
}

/** Maps home slot index 0..10 to away slot index 0..10 (matching s11..s21 in 4-3-3) */
const AWAY_SLOT_ORDER = [2, 1, 0, 3, 6, 5, 4, 7, 9, 8, 10]

export function getFormationNodes(formation: FormationKey, side: 'home' | 'away') {
  const slots = FORMATIONS[formation] ?? FORMATIONS['4-3-3']
  if (side === 'home') {
    return slots.map((s, idx) => ({
      id: `s${idx}`,
      pos: s.pos,
      x: (s.x / PITCH_W) * 100,
      y: (s.y / PITCH_H) * 100,
    }))
  }
  return slots.map((s, idx) => {
    const awayOffset = AWAY_SLOT_ORDER[idx]
    return {
      id: `s${11 + awayOffset}`,
      pos: s.pos,
      x: ((PITCH_W - s.x) / PITCH_W) * 100,
      y: (s.y / PITCH_H) * 100,
    }
  })
}

const POS_GROUP: Record<Position, 'GK' | 'DEF' | 'MID' | 'FWD'> = {
  GK: 'GK',
  LB: 'DEF',
  CB: 'DEF',
  RB: 'DEF',
  CDM: 'MID',
  LM: 'MID',
  CM: 'MID',
  RM: 'MID',
  CAM: 'MID',
  LW: 'FWD',
  CF: 'FWD',
  RW: 'FWD',
  ST: 'FWD',
}

/**
 * Auto-fills 11 starter slots and up to 9 sub slots from a team's squad by matching positions.
 */
export function autoFillFormation(
  formation: FormationKey,
  side: 'home' | 'away',
  squad: SquadPlayer[],
): { imgs: Record<string, string>; texts: Record<string, string> } {
  const nodes = getFormationNodes(formation, side)
  const pool = [...squad]
  const used = new Set<string>()
  const imgs: Record<string, string> = {}
  const texts: Record<string, string> = {}

  // Prefer players marked starter first, then anyone
  const pickBest = (targetPos: Position): SquadPlayer | undefined => {
    const candidates = pool.filter((p) => !used.has(p.id))
    if (candidates.length === 0) return undefined

    const score = (p: SquadPlayer) => {
      let s = p.starter !== false ? 100 : 0
      if (p.position === targetPos) s += 50
      else if (POS_GROUP[p.position] === POS_GROUP[targetPos]) s += 20
      return s
    }

    candidates.sort((a, b) => score(b) - score(a))
    const chosen = candidates[0]
    used.add(chosen.id)
    return chosen
  }

  for (const node of nodes) {
    const p = pickBest(node.pos)
    if (p) {
      texts[node.id] = p.name
      if (p.photo) imgs[node.id] = p.photo
    }
  }

  const subPrefix = side === 'home' ? 'h' : 'a'
  const remaining = pool.filter((p) => !used.has(p.id)).slice(0, 9)
  remaining.forEach((p, idx) => {
    const id = `${subPrefix}${idx}`
    texts[id] = p.name
    if (p.photo) imgs[id] = p.photo
  })

  return { imgs, texts }
}
