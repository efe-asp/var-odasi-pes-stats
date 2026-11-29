import type { Match, Player, Team } from '../types'

export type Result = 'G' | 'B' | 'M'

export interface Row {
  player: Player
  o: number
  g: number
  b: number
  m: number
  ag: number
  yg: number
  av: number
  p: number
  form: Result[]
}

export const sortChrono = (matches: Match[]) =>
  [...matches].sort((a, b) => a.week - b.week || a.createdAt - b.createdAt)

export function resultFor(m: Match, playerId: string): Result | null {
  if (m.homeId !== playerId && m.awayId !== playerId) return null
  const diff = m.homeId === playerId ? m.homeScore - m.awayScore : m.awayScore - m.homeScore
  return diff > 0 ? 'G' : diff < 0 ? 'M' : 'B'
}

export function computeStandings(players: Player[], matches: Match[]): Row[] {
  const chrono = sortChrono(matches)
  const rows: Row[] = players.map((player) => {
    const row: Row = { player, o: 0, g: 0, b: 0, m: 0, ag: 0, yg: 0, av: 0, p: 0, form: [] }
    for (const m of chrono) {
      const r = resultFor(m, player.id)
      if (!r) continue
      const isHome = m.homeId === player.id
      row.o++
      row.ag += isHome ? m.homeScore : m.awayScore
      row.yg += isHome ? m.awayScore : m.homeScore
      if (r === 'G') row.g++
      else if (r === 'B') row.b++
      else row.m++
      row.form.push(r)
    }
    row.av = row.ag - row.yg
    row.p = row.g * 3 + row.b
    row.form = row.form.slice(-5)
    return row
  })
  return rows.sort((a, b) => b.p - a.p || b.av - a.av || b.ag - a.ag || a.player.name.localeCompare(b.player.name, 'tr'))
}

export function longestWinStreak(playerId: string, matches: Match[]): number {
  let best = 0
  let cur = 0
  for (const m of sortChrono(matches)) {
    const r = resultFor(m, playerId)
    if (!r) continue
    cur = r === 'G' ? cur + 1 : 0
    best = Math.max(best, cur)
  }
  return best
}

export function biggestWin(matches: Match[]): Match | null {
  let best: Match | null = null
  let bestDiff = 0
  for (const m of matches) {
    const d = Math.abs(m.homeScore - m.awayScore)
    if (d > bestDiff) {
      bestDiff = d
      best = m
    }
  }
  return best
}

export interface TeamWins {
  team: Team
  played: number
  wins: number
}

export function teamWins(teams: Team[], matches: Match[]): TeamWins[] {
  return teams
    .map((team) => {
      let played = 0
      let wins = 0
      for (const m of matches) {
        if (m.homeTeamId === team.id) {
          played++
          if (m.homeScore > m.awayScore) wins++
        }
        if (m.awayTeamId === team.id) {
          played++
          if (m.awayScore > m.homeScore) wins++
        }
      }
      return { team, played, wins }
    })
    .filter((t) => t.played > 0)
    .sort((a, b) => b.wins - a.wins || a.played - b.played)
}

export function headToHead(aId: string, bId: string, matches: Match[]) {
  const list = matches.filter((m) => (m.homeId === aId && m.awayId === bId) || (m.homeId === bId && m.awayId === aId))
  let aWins = 0
  let bWins = 0
  let draws = 0
  let aGoals = 0
  let bGoals = 0
  for (const m of list) {
    const aHome = m.homeId === aId
    const ag = aHome ? m.homeScore : m.awayScore
    const bg = aHome ? m.awayScore : m.homeScore
    aGoals += ag
    bGoals += bg
    if (ag > bg) aWins++
    else if (bg > ag) bWins++
    else draws++
  }
  return { total: list.length, aWins, bWins, draws, aGoals, bGoals }
}
