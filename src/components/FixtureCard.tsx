import { Pencil, Play, Trash2 } from 'lucide-react'
import { useStore } from '../store'
import type { Match } from '../types'
import { TeamLogo } from './ui'

interface Props {
  match: Match
  onOpen: (m: Match) => void
  onEdit: (m: Match) => void
  onDelete: (m: Match) => void
}

export default function FixtureCard({ match, onOpen, onEdit, onDelete }: Props) {
  const { players, teams } = useStore()
  const custom = match.mode === 'custom'

  const renderTeam = (side: 'home' | 'away') => {
    const player = players.find((p) => p.id === (side === 'home' ? match.homeId : match.awayId))
    const team = teams.find((t) => t.id === (side === 'home' ? match.homeTeamId : match.awayTeamId))
    const title = custom ? (team?.name ?? 'Silinmiş takım') : (player?.name ?? '?')
    const sub = custom ? player?.name : player?.dreamTeam
    const score = side === 'home' ? match.homeScore : match.awayScore
    const otherScore = side === 'home' ? match.awayScore : match.homeScore
    const isWinner = score > otherScore
    const red = (match.events ?? []).some((e) => e.side === side && e.type === 'red')

    return (
      <div className="flex items-center gap-2.5">
        {custom ? (
          <TeamLogo src={team?.logo} name={team?.name} size={26} teamId={team?.id} />
        ) : (
          <span className="flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-xs font-bold text-slate-700">
            {title.slice(0, 2).toUpperCase()}
          </span>
        )}

        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <span
            className={`truncate text-sm sm:text-[15px] ${
              isWinner ? 'font-bold text-slate-950' : 'font-semibold text-slate-800'
            }`}
          >
            {title}
          </span>
          {red && (
            <span
              role="img"
              aria-label="Kırmızı kart"
              title="Kırmızı kart"
              className="inline-block h-3.5 w-2.5 shrink-0 rounded-[2px] bg-[#e5484d] shadow-sm"
            />
          )}
        </div>

        <span
          className={`w-6 pr-1 text-right font-display text-xl sm:text-2xl tabular-nums ${
            isWinner ? 'font-black text-slate-950' : 'font-bold text-slate-800'
          }`}
        >
          {score}
        </span>
      </div>
    )
  }

  return (
    <article className="group relative rounded-2xl border border-slate-200/90 bg-white shadow-sm transition-all duration-150 hover:border-[#0033cc] hover:shadow-md">
      <button
        onClick={() => onOpen(match)}
        aria-label="Maç detayını aç"
        className="flex w-full items-center gap-3 rounded-2xl p-3.5 sm:p-4 text-left"
      >
        {/* Left Side: Teams & Scores */}
        <div className="min-w-0 flex-1 space-y-2.5">
          {renderTeam('home')}
          {renderTeam('away')}
        </div>

        {/* Right Side: UEFA Highlight Thumbnail */}
        <div className="relative flex h-[52px] w-[80px] shrink-0 items-center justify-center overflow-hidden rounded-xl text-white shadow-inner transition-transform group-hover:scale-[1.02] theme-card-gradient" style={{ background: 'linear-gradient(to bottom right, var(--card-from), var(--card-via), var(--card-to))' }}>
          {/* Subtle starball watermark */}
          <svg viewBox="0 0 100 65" className="pointer-events-none absolute inset-0 h-full w-full opacity-25">
            <circle cx="50" cy="32" r="26" fill="none" stroke="#19e3ff" strokeWidth="1.2" />
            <path
              d="M 50,6 L 56,22 L 73,22 L 59,33 L 64,50 L 50,40 L 36,50 L 41,33 L 27,22 L 44,22 Z"
              fill="#ffffff"
              opacity="0.18"
            />
          </svg>

          {/* Top right: Week badge */}
          <span className="absolute right-1.5 top-1 text-[9px] font-extrabold uppercase tracking-wider text-cyan/90">
            {match.week}.H
          </span>

          {/* Bottom left: Play badge matching UEFA screenshot */}
          <div className="absolute bottom-1 left-1.5 flex items-center gap-1 rounded bg-black/60 px-1 py-0.5 backdrop-blur-sm">
            <div className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-white text-slate-900 shadow-sm">
              <Play size={8} fill="currentColor" className="ml-0.5" />
            </div>
            <span className="text-[10px] font-bold leading-none text-white">Detay</span>
          </div>
        </div>
      </button>

      {/* Floating Action Buttons */}
      <div className="absolute -top-2 right-2 flex gap-1 rounded-lg border border-slate-200 bg-white p-1 opacity-0 shadow-md transition-opacity focus-within:opacity-100 group-hover:opacity-100">
        <button
          className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          onClick={() => onEdit(match)}
          aria-label="Maçı düzenle"
        >
          <Pencil size={13} />
        </button>
        <button
          className="rounded p-1 text-red-500 hover:bg-red-50 hover:text-red-700"
          onClick={() => onDelete(match)}
          aria-label="Maçı sil"
        >
          <Trash2 size={13} />
        </button>
      </div>
    </article>
  )
}
