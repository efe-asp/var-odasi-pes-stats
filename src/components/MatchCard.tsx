import { Pencil, Trash2 } from 'lucide-react'
import { useStore } from '../store'
import type { Match } from '../types'
import { TeamLogo } from './ui'

interface Props {
  match: Match
  onEdit?: (m: Match) => void
  onDelete?: (m: Match) => void
  onOpen?: (m: Match) => void
}

export default function MatchCard({ match, onEdit, onDelete, onOpen }: Props) {
  const { players, teams } = useStore()
  const home = players.find((p) => p.id === match.homeId)
  const away = players.find((p) => p.id === match.awayId)
  const homeTeam = teams.find((t) => t.id === match.homeTeamId)
  const awayTeam = teams.find((t) => t.id === match.awayTeamId)
  const custom = match.mode === 'custom'

  const side = (
    player: typeof home,
    team: typeof homeTeam,
    align: 'left' | 'right',
  ) => {
    const title = custom ? (team?.name ?? 'Silinmiş takım') : (player?.name ?? '?')
    const sub = custom ? (player?.name ?? '?') : player?.dreamTeam
    return (
      <div className={`flex min-w-0 flex-1 items-center gap-3 ${align === 'right' ? 'flex-row-reverse text-right' : ''}`}>
        {custom && <TeamLogo src={team?.logo} name={team?.name} size={64} teamId={team?.id} />}
        <div className="min-w-0">
          <div className="truncate font-display text-xl font-bold leading-tight sm:text-2xl">{title}</div>
          {sub && <div className="truncate text-xs text-slate-400">{sub}</div>}
        </div>
      </div>
    )
  }

  const hs = match.homeScore
  const as = match.awayScore

  return (
    <article className="glass p-4">
      <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
        <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-600">{match.week}. Hafta</span>
        {(onEdit || onDelete) && (
          <div className="flex gap-1">
            {onEdit && (
              <button className="btn btn-ghost !p-1.5" onClick={() => onEdit(match)} aria-label="Maçı düzenle">
                <Pencil size={14} />
              </button>
            )}
            {onDelete && (
              <button className="btn btn-danger !p-1.5" onClick={() => onDelete(match)} aria-label="Maçı sil">
                <Trash2 size={14} />
              </button>
            )}
          </div>
        )}
      </div>
      <div className="flex items-center gap-3">
        {side(home, homeTeam, 'left')}
        {onOpen ? (
          <button
            onClick={() => onOpen(match)}
            aria-label="Maç detayını aç"
            title="Maç detayı"
            className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-3 py-1 font-display text-3xl font-bold transition-all hover:border-emerald hover:bg-sky-50"
          >
            <span className={hs > as ? 'text-emerald' : ''}>{hs}</span>
            <span className="text-slate-400">-</span>
            <span className={as > hs ? 'text-emerald' : ''}>{as}</span>
          </button>
        ) : (
          <div className="flex shrink-0 items-center gap-2 rounded-xl bg-slate-100 px-3 py-1 font-display text-3xl font-bold">
            <span className={hs > as ? 'text-emerald' : ''}>{hs}</span>
            <span className="text-slate-400">-</span>
            <span className={as > hs ? 'text-emerald' : ''}>{as}</span>
          </div>
        )}
        {side(away, awayTeam, 'right')}
      </div>
      {match.note && <p className="mt-3 border-t border-slate-200 pt-2 text-xs italic text-slate-500">“{match.note}”</p>}
    </article>
  )
}
