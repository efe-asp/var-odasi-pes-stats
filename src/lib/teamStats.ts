import type { Match, Player } from '../types'
import { sortChrono, type Result } from './stats'

export interface TeamMatch {
  match: Match
  home: boolean
  gf: number
  ga: number
  opponentTeamId?: string
  playerId: string
  opponentPlayerId: string
  result: Result
}

export interface Tally {
  name: string
  count: number
}

export function teamSummary(teamId: string, matches: Match[], players: Player[]) {
  const list: TeamMatch[] = sortChrono(matches)
    .filter((m) => m.homeTeamId === teamId || m.awayTeamId === teamId)
    .map((match) => {
      const home = match.homeTeamId === teamId
      const gf = home ? match.homeScore : match.awayScore
      const ga = home ? match.awayScore : match.homeScore
      return {
        match,
        home,
        gf,
        ga,
        opponentTeamId: home ? match.awayTeamId : match.homeTeamId,
        playerId: home ? match.homeId : match.awayId,
        opponentPlayerId: home ? match.awayId : match.homeId,
        result: gf > ga ? 'G' : gf < ga ? 'M' : 'B',
      }
    })

  const count = (r: Result) => list.filter((x) => x.result === r).length
  const wins = count('G')
  const draws = count('B')
  const losses = count('M')
  const gf = list.reduce((s, x) => s + x.gf, 0)
  const ga = list.reduce((s, x) => s + x.ga, 0)
  const played = list.length

  let streak = 0
  let best = 0
  for (const x of list) {
    streak = x.result === 'G' ? streak + 1 : 0
    best = Math.max(best, streak)
  }

  const biggest = [...list].filter((x) => x.result === 'G').sort((a, b) => b.gf - b.ga - (a.gf - a.ga))[0] ?? null

  const split = (home: boolean) => {
    const part = list.filter((x) => x.home === home)
    return {
      played: part.length,
      wins: part.filter((x) => x.result === 'G').length,
      gf: part.reduce((s, x) => s + x.gf, 0),
      ga: part.reduce((s, x) => s + x.ga, 0),
    }
  }

  const scorers = new Map<string, number>()
  let reds = 0
  for (const x of list) {
    for (const e of x.match.events ?? []) {
      if ((e.side === 'home') !== x.home) continue
      if (e.type === 'red') reds++
      else {
        const key = e.name.trim()
        scorers.set(key, (scorers.get(key) ?? 0) + 1)
      }
    }
  }
  const topScorers: Tally[] = [...scorers].map(([name, c]) => ({ name, count: c })).sort((a, b) => b.count - a.count)

  const used = new Map<string, number>()
  for (const x of list) used.set(x.playerId, (used.get(x.playerId) ?? 0) + 1)
  const managers: Tally[] = [...used]
    .map(([id, c]) => ({ name: players.find((p) => p.id === id)?.name ?? '?', count: c }))
    .sort((a, b) => b.count - a.count)

  return {
    list,
    played,
    wins,
    draws,
    losses,
    gf,
    ga,
    gd: gf - ga,
    points: wins * 3 + draws,
    winRate: played ? Math.round((wins / played) * 100) : 0,
    cleanSheets: list.filter((x) => x.ga === 0).length,
    avgGoals: played ? (gf / played).toFixed(1) : '0.0',
    bestStreak: best,
    biggest,
    home: split(true),
    away: split(false),
    topScorers,
    managers,
    reds,
    form: list.slice(-5).map((x) => x.result),
  }
}
