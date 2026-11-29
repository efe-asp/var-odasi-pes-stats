import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AppData, Match, Mode, Player, SquadPlayer, Team } from './types'

const KEY = 'var-odasi-v1'
const MIGRATED_KEY = 'var-odasi-migrated-v1'

const emptyData = (): AppData => ({
  players: [],
  teams: [],
  matches: [],
})

interface Persisted {
  mode: Mode
  data: AppData
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

async function api(path: string, method = 'GET', body?: unknown) {
  const res = await fetch(path, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) throw new Error(`API ${method} ${path} failed (${res.status})`)
  return res.json()
}

interface Store {
  mode: Mode
  setMode: (m: Mode) => void
  players: Player[]
  teams: Team[]
  allMatches: Match[]
  matches: Match[]
  addPlayer: (name: string, dreamTeam: string) => void
  updatePlayer: (p: Player) => void
  deletePlayer: (id: string) => void
  addTeam: (name: string, logo: string, stadium?: string) => void
  updateTeam: (t: Team) => void
  updateTeamSquad: (teamId: string, squad: SquadPlayer[]) => void
  deleteTeam: (id: string) => boolean
  saveMatch: (m: Omit<Match, 'id' | 'createdAt'> & { id?: string }) => void
  deleteMatch: (id: string) => void
  exportJson: () => string
  importJson: (json: string) => boolean
  resetSeason: (keepPlayers: boolean) => void
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>({ mode: 'dream', data: emptyData() })
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const dbData = (await api('/api/data')) as Persisted
        // Tek seferlik: Eğer tarayıcıda eski localStorage verisi varsa ve SQLite'da henüz maç yoksa aktar
        if (dbData.data.matches.length === 0 && !localStorage.getItem(MIGRATED_KEY)) {
          const raw = localStorage.getItem(KEY)
          if (raw) {
            try {
              const parsed = JSON.parse(raw) as Persisted
              if (parsed?.data && Array.isArray(parsed.data.matches) && parsed.data.matches.length > 0) {
                await api('/api/import', 'POST', parsed)
                localStorage.setItem(MIGRATED_KEY, '1')
                if (active) {
                  setState(parsed)
                  setReady(true)
                }
                return
              }
            } catch {
              // bozuk localStorage verisi yoksayılır
            }
          }
          localStorage.setItem(MIGRATED_KEY, '1')
        }
        if (active) {
          setState(dbData)
          setReady(true)
        }
      } catch (err) {
        console.error('Veritabanı yüklenemedi:', err)
        if (active) setReady(true)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  const patch = useCallback((fn: (d: AppData) => AppData) => setState((s) => ({ ...s, data: fn(s.data) })), [])

  const value = useMemo<Store>(
    () => ({
      mode: state.mode,
      setMode: (mode) => {
        setState((s) => ({ ...s, mode }))
        void api('/api/mode', 'POST', { mode })
      },
      players: state.data.players,
      teams: state.data.teams,
      allMatches: state.data.matches,
      matches: state.data.matches.filter((m) => m.mode === state.mode),
      addPlayer: (name, dreamTeam) => {
        const player: Player = { id: uid(), name: name.trim(), dreamTeam: dreamTeam.trim() }
        patch((d) => ({ ...d, players: [...d.players, player] }))
        void api('/api/players', 'POST', player)
      },
      updatePlayer: (p) => {
        patch((d) => ({ ...d, players: d.players.map((x) => (x.id === p.id ? p : x)) }))
        void api('/api/players', 'PUT', p)
      },
      deletePlayer: (id) => {
        patch((d) => ({
          ...d,
          players: d.players.filter((p) => p.id !== id),
          matches: d.matches.filter((m) => m.homeId !== id && m.awayId !== id),
        }))
        void api(`/api/players/${encodeURIComponent(id)}`, 'DELETE')
      },
      addTeam: (name, logo, stadium) => {
        const team: Team = { id: uid(), name: name.trim(), logo: logo.trim(), stadium: stadium?.trim() || undefined }
        patch((d) => ({ ...d, teams: [...d.teams, team] }))
        void api('/api/teams', 'POST', team)
      },
      updateTeam: (t) => {
        patch((d) => ({ ...d, teams: d.teams.map((x) => (x.id === t.id ? t : x)) }))
        void api('/api/teams', 'PUT', t)
      },
      updateTeamSquad: (teamId, squad) => {
        patch((d) => ({
          ...d,
          teams: d.teams.map((x) => (x.id === teamId ? { ...x, squad } : x)),
        }))
        const team = state.data.teams.find((t) => t.id === teamId)
        if (team) void api('/api/teams', 'PUT', { ...team, squad })
      },
      deleteTeam: (id) => {
        const used = state.data.matches.some((m) => m.homeTeamId === id || m.awayTeamId === id)
        if (used) return false
        patch((d) => ({ ...d, teams: d.teams.filter((t) => t.id !== id) }))
        void api(`/api/teams/${encodeURIComponent(id)}`, 'DELETE')
        return true
      },
      saveMatch: (m) => {
        const existing = m.id ? state.data.matches.find((x) => x.id === m.id) : undefined
        const saved: Match = existing
          ? { ...existing, ...m, id: existing.id }
          : { ...m, id: uid(), createdAt: Date.now() }

        patch((d) => {
          if (existing) {
            return { ...d, matches: d.matches.map((x) => (x.id === saved.id ? saved : x)) }
          }
          return { ...d, matches: [...d.matches, saved] }
        })
        void api('/api/matches', 'POST', saved)
      },
      deleteMatch: (id) => {
        patch((d) => ({ ...d, matches: d.matches.filter((m) => m.id !== id) }))
        void api(`/api/matches/${encodeURIComponent(id)}`, 'DELETE')
      },
      exportJson: () => JSON.stringify(state, null, 2),
      importJson: (json) => {
        try {
          const p = JSON.parse(json) as Persisted
          if (!p?.data || !Array.isArray(p.data.players) || !Array.isArray(p.data.matches)) return false
          const nextState: Persisted = {
            mode: p.mode === 'custom' ? 'custom' : 'dream',
            data: {
              players: p.data.players,
              matches: p.data.matches,
              teams: Array.isArray(p.data.teams) ? p.data.teams : state.data.teams,
            },
          }
          setState(nextState)
          void api('/api/import', 'POST', nextState)
          return true
        } catch {
          return false
        }
      },
      resetSeason: (keepPlayers) => {
        void api('/api/reset-season', 'POST', { keepPlayers }).then((fresh: Persisted) => {
          setState(fresh)
        })
      },
    }),
    [state, patch],
  )

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">
        Veritabanı yükleniyor...
      </div>
    )
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore(): Store {
  const v = useContext(Ctx)
  if (!v) throw new Error('StoreProvider eksik')
  return v
}
