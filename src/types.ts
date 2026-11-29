export type Mode = 'dream' | 'custom'

export interface Player {
  id: string
  name: string
  dreamTeam: string
}

export type Position = 'GK' | 'CB' | 'LB' | 'RB' | 'CDM' | 'CM' | 'CAM' | 'LM' | 'RM' | 'LW' | 'RW' | 'ST' | 'CF'

export interface SquadPlayer {
  id: string
  name: string
  number: number
  position: Position
  photo?: string   // URL
  starter?: boolean
}

export interface Team {
  id: string
  name: string
  logo: string
  stadium?: string
  squad?: SquadPlayer[]
}

export interface MatchEvent {
  id: string
  type: 'goal' | 'red'
  side: 'home' | 'away'
  name: string
  minute: string
}

export interface Match {
  date?: string
  venue?: string
  events?: MatchEvent[]
  id: string
  mode: Mode
  week: number
  homeId: string
  awayId: string
  homeTeamId?: string
  awayTeamId?: string
  homeScore: number
  awayScore: number
  homeLineup?: SquadPlayer[]
  awayLineup?: SquadPlayer[]
  note: string
  createdAt: number
}

export interface AppData {
  players: Player[]
  teams: Team[]
  matches: Match[]
}

export type Tab = 'dashboard' | 'standings' | 'fixtures' | 'teams' | 'stats' | 'settings' | 'live'

export const MAX_WEEK = 20
