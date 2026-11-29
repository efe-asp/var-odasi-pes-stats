import type { Position, SquadPlayer } from '../types'
import { getSquad } from '../data/squads'

export const POSITIONS: { value: Position; label: string; tr: string; group: 'GK' | 'DEF' | 'MID' | 'FWD' }[] = [
  { value: 'GK',  label: 'KL',   tr: 'Kaleci',          group: 'GK' },
  { value: 'LB',  label: 'SLB',  tr: 'Sol Bek',         group: 'DEF' },
  { value: 'CB',  label: 'STP',  tr: 'Stoper',          group: 'DEF' },
  { value: 'RB',  label: 'SĞB',  tr: 'Sağ Bek',         group: 'DEF' },
  { value: 'CDM', label: 'DOS',  tr: 'Defansif Orta',   group: 'MID' },
  { value: 'LM',  label: 'SLO',  tr: 'Sol Orta Saha',   group: 'MID' },
  { value: 'CM',  label: 'OS',   tr: 'Orta Saha',       group: 'MID' },
  { value: 'RM',  label: 'SĞO',  tr: 'Sağ Orta Saha',   group: 'MID' },
  { value: 'CAM', label: 'OOS',  tr: 'Ofansif Orta',    group: 'MID' },
  { value: 'LW',  label: 'SLK',  tr: 'Sol Kanat',       group: 'FWD' },
  { value: 'RW',  label: 'SĞK',  tr: 'Sağ Kanat',       group: 'FWD' },
  { value: 'CF',  label: 'OF',   tr: 'Forvet Arkası',   group: 'FWD' },
  { value: 'ST',  label: 'SNT',  tr: 'Santrfor',        group: 'FWD' },
]

export function posShort(pos: Position): string {
  return POSITIONS.find((p) => p.value === pos)?.label ?? pos
}

export function posName(pos: Position): string {
  return POSITIONS.find((p) => p.value === pos)?.tr ?? pos
}

const POS_RANK: Record<Position, number> = {
  GK: 0,
  LB: 1, CB: 2, RB: 3,
  CDM: 4, LM: 5, CM: 6, RM: 7, CAM: 8,
  LW: 9, CF: 10, RW: 11, ST: 12,
}

export function sortByPosition(list: SquadPlayer[]): SquadPlayer[] {
  return [...list].sort((a, b) => (POS_RANK[a.position] ?? 99) - (POS_RANK[b.position] ?? 99) || a.number - b.number)
}

export function splitStartersAndSubs(squad: SquadPlayer[]): { starters: SquadPlayer[]; subs: SquadPlayer[] } {
  const hasExplicit = squad.some((p) => p.starter !== undefined)
  if (hasExplicit) {
    return {
      starters: sortByPosition(squad.filter((p) => p.starter)),
      subs: sortByPosition(squad.filter((p) => !p.starter)),
    }
  }
  const starters = sortByPosition(squad.slice(0, 11))
  const subs = sortByPosition(squad.slice(11))
  return { starters, subs }
}

export function detectFormation(starters: SquadPlayer[]): string {
  const outfield = starters.filter((p) => p.position !== 'GK')
  if (outfield.length === 0) return ''
  const def = outfield.filter((p) => ['LB', 'CB', 'RB'].includes(p.position)).length
  const dm = outfield.filter((p) => p.position === 'CDM').length
  const mid = outfield.filter((p) => ['CM', 'LM', 'RM'].includes(p.position)).length
  const am = outfield.filter((p) => ['CAM', 'LW', 'RW', 'CF'].includes(p.position)).length
  const st = outfield.filter((p) => p.position === 'ST').length

  // Standard 4-band or 3-band display
  if (dm > 0 && am > 0 && st > 0) return `${def}-${dm}-${am}-${st}`
  if (am > 0 && mid > 0 && st > 0) return `${def}-${mid}-${am}-${st}`
  const mTotal = dm + mid + (am > 0 && st > 0 ? 0 : 0)
  const parts = [def, dm + mid, am, st].filter((n) => n > 0)
  if (parts.length <= 1 && mTotal === 0) return `${outfield.length}`
  return parts.join('-')
}

export interface PitchNode {
  player: SquadPlayer
  x: number // percentage 0..100 (left to right)
  y: number // percentage 0..100 (top to bottom)
}

function spreadY(count: number, idx: number, minY: number, maxY: number): number {
  if (count <= 1) return (minY + maxY) / 2
  const step = (maxY - minY) / (count - 1)
  return minY + idx * step
}

/**
 * Computes (x, y) percentages on a horizontal pitch:
 * - side === 'home': left half (x: 6..46), attacking right (LB at top, RB at bottom)
 * - side === 'away': right half (x: 54..94), attacking left (mirrored around center)
 */
export function computePitchCoords(starters: SquadPlayer[], side: 'home' | 'away'): PitchNode[] {
  const byPos = new Map<Position, SquadPlayer[]>()
  for (const p of starters) {
    const arr = byPos.get(p.position) ?? []
    arr.push(p)
    byPos.set(p.position, arr)
  }

  const nodes: PitchNode[] = []

  const placeGroup = (pos: Position, x: number, minY: number, maxY: number) => {
    const list = byPos.get(pos) ?? []
    list.forEach((player, idx) => {
      const y = spreadY(list.length, idx, minY, maxY)
      nodes.push({
        player,
        x: side === 'home' ? x : 100 - x,
        y: side === 'home' ? y : 100 - y,
      })
    })
  }

  // Goalkeeper
  placeGroup('GK', 6, 50, 50)

  // Defense
  const cbs = byPos.get('CB') ?? []
  const hasFullbacks = (byPos.get('LB')?.length ?? 0) > 0 || (byPos.get('RB')?.length ?? 0) > 0
  placeGroup('LB', 17.5, 16, 16)
  placeGroup('CB', 15.5, hasFullbacks ? 36 : 24, hasFullbacks ? 64 : 76)
  placeGroup('RB', 17.5, 84, 84)

  // Defensive Midfield
  const cdms = byPos.get('CDM') ?? []
  placeGroup('CDM', 24.5, cdms.length >= 2 ? 35 : 50, cdms.length >= 2 ? 65 : 50)

  // Central / Wide Midfield
  const cms = byPos.get('CM') ?? []
  const hasDms = cdms.length > 0
  const hasAms = (byPos.get('CAM')?.length ?? 0) > 0
  const cmX = hasDms && !hasAms ? 32 : !hasDms && hasAms ? 27.5 : 30
  placeGroup('LM', 31.5, 14, 14)
  placeGroup('CM', cmX, cms.length >= 3 ? 28 : 36, cms.length >= 3 ? 72 : 64)
  placeGroup('RM', 31.5, 86, 86)

  // Attacking Midfield
  const cams = byPos.get('CAM') ?? []
  placeGroup('CAM', 37.5, cams.length >= 2 ? 34 : 50, cams.length >= 2 ? 66 : 50)

  // Wingers & Forwards
  const cfs = byPos.get('CF') ?? []
  const sts = byPos.get('ST') ?? []
  placeGroup('LW', 41.5, 16, 16)
  placeGroup('CF', 40.5, cfs.length >= 2 ? 36 : 50, cfs.length >= 2 ? 64 : 50)
  placeGroup('RW', 41.5, 84, 84)
  placeGroup('ST', 45.5, sts.length >= 2 ? 37 : 50, sts.length >= 2 ? 63 : 50)

  // Guard against overlap when CB has 3+ and no fullbacks vs fullbacks
  void cbs

  return nodes
}

const DEFAULT_11_TEMPLATE: { position: Position; number: number }[] = [
  { position: 'GK',  number: 1 },
  { position: 'RB',  number: 2 },
  { position: 'CB',  number: 4 },
  { position: 'CB',  number: 5 },
  { position: 'LB',  number: 3 },
  { position: 'CDM', number: 6 },
  { position: 'CM',  number: 8 },
  { position: 'CAM', number: 10 },
  { position: 'RW',  number: 7 },
  { position: 'LW',  number: 11 },
  { position: 'ST',  number: 9 },
]

/**
 * Generates initial SquadPlayer[] from the legacy string list in src/data/squads.ts
 */
export function buildDefaultSquadForTeam(teamName: string, idGen: () => string): SquadPlayer[] {
  const names = getSquad(teamName)
  if (names.length === 0) return []
  return names.map((name, idx) => {
    const tpl = DEFAULT_11_TEMPLATE[idx]
    if (tpl) {
      return {
        id: idGen(),
        name,
        number: tpl.number,
        position: tpl.position,
        starter: true,
      }
    }
    return {
      id: idGen(),
      name,
      number: idx + 12,
      position: idx % 3 === 0 ? 'CB' : idx % 3 === 1 ? 'CM' : 'ST',
      starter: false,
    }
  })
}

export function shortPlayerName(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length <= 1) return name
  return parts[parts.length - 1]
}
