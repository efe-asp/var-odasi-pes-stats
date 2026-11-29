import { useState } from 'react'
import { CheckCircle, ChevronLeft, ChevronRight, Radio, RotateCcw, Trash2, X } from 'lucide-react'
import { useStore, uid } from '../store'
import { getCoach, getSquad } from '../data/squads'
import { TeamLogo } from '../components/ui'
import type { Mode } from '../types'

// â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
type LivePhase = 'setup' | 'playing'

interface LiveEvent {
  id: string
  minute: string
  order: number
  type: 'goal' | 'yellow' | 'red'
  side: 'home' | 'away'
  player: string
  assist?: string
}

interface AssistPick {
  side: 'home' | 'away'
  player: string
  squadList: string[]
}

// â”€â”€ Minute Options (1' .. 45+5', 46' .. 90+8') â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
interface MinuteOpt {
  value: string
  label: string
  order: number
}

const MINUTE_OPTIONS: MinuteOpt[] = (() => {
  const list: MinuteOpt[] = []
  for (let m = 1; m <= 45; m++) list.push({ value: String(m), label: `${m}'`, order: m })
  for (let e = 1; e <= 5; e++) list.push({ value: `45+${e}`, label: `45+${e}'`, order: 45 + e * 0.1 })
  for (let m = 46; m <= 90; m++) list.push({ value: String(m), label: `${m}'`, order: m })
  for (let e = 1; e <= 8; e++) list.push({ value: `90+${e}`, label: `90+${e}'`, order: 90 + e * 0.1 })
  return list
})()

// â”€â”€ Helper â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function fmtMin(m: string): string {
  if (/^\d+\+\d+$/.test(m)) return m.replace(/^(\d+)(\+\d+)$/, "$1'$2")
  return `${m}'`
}

function typeIcon(type: LiveEvent['type']) {
  if (type === 'goal') return '⚽'
  if (type === 'yellow') return '🟨'
  return '🟥'
}

// â”€â”€ Sub-components â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function SelectBox({
  label, value, onChange, options, placeholder,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: { id: string; label: string }[]
  placeholder?: string
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-semibold uppercase tracking-wider text-white/60">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-xl border border-white/20 px-3 py-2.5 text-sm text-white focus:border-cyan/60 focus:outline-none"
        style={{ background: 'var(--card-solid)' }}
      >
        {placeholder && <option value="" className="bg-[#0a1650]">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.id} value={o.id} className="bg-[#0a1650]">{o.label}</option>
        ))}
      </select>
    </div>
  )
}

// â”€â”€ Main Component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export default function LiveMatch({ onDone }: { onDone: () => void }) {
  const { players, teams, saveMatch, mode: storeMode } = useStore()

  // â”€â”€ Setup state â”€â”€
  const [phase, setPhase] = useState<LivePhase>('setup')
  const [setupMode, setSetupMode] = useState<Mode>(storeMode)
  const [week, setWeek] = useState(1)
  const [homeId, setHomeId] = useState(players[0]?.id ?? '')
  const [awayId, setAwayId] = useState(players[1]?.id ?? players[0]?.id ?? '')
  const [homeTeamId, setHomeTeamId] = useState(teams[0]?.id ?? '')
  const [awayTeamId, setAwayTeamId] = useState(teams[1]?.id ?? teams[0]?.id ?? '')

  // â”€â”€ Playing state â”€â”€
  const [minuteIdx, setMinuteIdx] = useState(0)
  const [events, setEvents] = useState<LiveEvent[]>([])
  const [undoStack, setUndoStack] = useState<LiveEvent[][]>([])
  const [saved, setSaved] = useState(false)

  // â”€â”€ Assist picker â”€â”€
  const [assistPick, setAssistPick] = useState<AssistPick | null>(null)
  const [pendingGoal, setPendingGoal] = useState<Omit<LiveEvent, 'assist'> | null>(null)

  // â”€â”€ Action menu â”€â”€
  const [actionMenu, setActionMenu] = useState<{ player: string; side: 'home' | 'away' } | null>(null)

  // â”€â”€ Derived â”€â”€
  const currentMin = MINUTE_OPTIONS[minuteIdx] ?? MINUTE_OPTIONS[0]
  const homePlayer = players.find((p) => p.id === homeId)
  const awayPlayer = players.find((p) => p.id === awayId)
  const homeTeam = teams.find((t) => t.id === homeTeamId)
  const awayTeam = teams.find((t) => t.id === awayTeamId)

  const homeTitle = setupMode === 'custom' ? (homeTeam?.name ?? '—') : (homePlayer?.name ?? '—')
  const awayTitle = setupMode === 'custom' ? (awayTeam?.name ?? '—') : (awayPlayer?.name ?? '—')

  const homeSquad = homeTeam?.squad && homeTeam.squad.length > 0 ? homeTeam.squad.map((p) => p.name) : getSquad(homeTeam?.name ?? '')
  const awaySquad = awayTeam?.squad && awayTeam.squad.length > 0 ? awayTeam.squad.map((p) => p.name) : getSquad(awayTeam?.name ?? '')
  const homeSquadFinal = homeSquad.length > 0 ? homeSquad : ['Oyuncu 1', 'Oyuncu 2', 'Oyuncu 3']
  const awaySquadFinal = awaySquad.length > 0 ? awaySquad : ['Oyuncu 1', 'Oyuncu 2', 'Oyuncu 3']
  const homeCoach = getCoach(homeTeam?.name ?? homeTitle)
  const awayCoach = getCoach(awayTeam?.name ?? awayTitle)

  const homeScore = events.filter((e) => e.type === 'goal' && e.side === 'home').length
  const awayScore = events.filter((e) => e.type === 'goal' && e.side === 'away').length

  const sortedEvents = [...events].sort((a, b) => a.order - b.order)

  // â”€â”€ Functions â”€â”€
  function pushEvents(next: LiveEvent[]) {
    setUndoStack((s) => [...s, events])
    setEvents(next)
  }

  function undoLast() {
    if (undoStack.length === 0) return
    const prev = undoStack[undoStack.length - 1]
    setUndoStack((s) => s.slice(0, -1))
    setEvents(prev)
  }

  function startMatch() {
    if (!homeId || !awayId) return
    if (setupMode === 'custom' && (!homeTeamId || !awayTeamId)) return
    setEvents([])
    setUndoStack([])
    setMinuteIdx(0)
    setSaved(false)
    setPhase('playing')
  }

  function addGoal(side: 'home' | 'away', player: string) {
    const ev: Omit<LiveEvent, 'assist'> = {
      id: uid(),
      minute: currentMin.value,
      order: currentMin.order,
      type: 'goal',
      side,
      player,
    }
    setPendingGoal(ev)
    setAssistPick({ side, player, squadList: side === 'home' ? homeSquadFinal : awaySquadFinal })
    setActionMenu(null)
  }

  function confirmGoal(assist?: string) {
    if (!pendingGoal) return
    const ev: LiveEvent = { ...pendingGoal, assist: assist || undefined }
    pushEvents([...events, ev])
    setPendingGoal(null)
    setAssistPick(null)
  }

  function addCard(side: 'home' | 'away', player: string, type: 'yellow' | 'red') {
    setActionMenu(null)
    if (type === 'yellow') {
      const existingYellows = events.filter((e) => e.type === 'yellow' && e.side === side && e.player === player).length
      if (existingYellows + 1 >= 2) {
        pushEvents([
          ...events,
          { id: uid(), minute: currentMin.value, order: currentMin.order, type: 'yellow', side, player },
          { id: uid(), minute: currentMin.value, order: currentMin.order, type: 'red', side, player },
        ])
      } else {
        pushEvents([
          ...events,
          { id: uid(), minute: currentMin.value, order: currentMin.order, type: 'yellow', side, player },
        ])
      }
    } else {
      pushEvents([
        ...events,
        { id: uid(), minute: currentMin.value, order: currentMin.order, type: 'red', side, player },
      ])
    }
  }

  function deleteEvent(id: string) {
    pushEvents(events.filter((e) => e.id !== id))
  }

  function finishMatch() {
    const matchEvents = events
      .filter((e) => e.type === 'goal' || e.type === 'red')
      .map((e) => ({
        id: e.id,
        type: e.type === 'goal' ? ('goal' as const) : ('red' as const),
        side: e.side,
        name: e.player,
        minute: e.minute,
      }))

    saveMatch({
      mode: setupMode,
      week,
      homeId,
      awayId,
      homeTeamId: setupMode === 'custom' ? homeTeamId : undefined,
      awayTeamId: setupMode === 'custom' ? awayTeamId : undefined,
      homeScore,
      awayScore,
      homeLineup: setupMode === 'custom' && homeTeam?.squad?.length ? homeTeam.squad : undefined,
      awayLineup: setupMode === 'custom' && awayTeam?.squad?.length ? awayTeam.squad : undefined,
      note: '',
      events: matchEvents,
      date: new Date().toISOString().slice(0, 10),
    })
    setSaved(true)
  }

  function getPlayerCards(side: 'home' | 'away', player: string) {
    const yellows = events.filter((e) => e.type === 'yellow' && e.side === side && e.player === player).length
    const reds = events.filter((e) => e.type === 'red' && e.side === side && e.player === player).length
    return { yellows, reds }
  }

  // â”€â”€ SETUP SCREEN â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (phase === 'setup') {
    const weekOptions = Array.from({ length: 20 }, (_, i) => ({ id: String(i + 1), label: `${i + 1}. Hafta` }))
    const playerOptions = players.map((p) => ({ id: p.id, label: p.name }))
    const teamOptions = teams.map((t) => ({ id: t.id, label: t.name }))

    return (
      <div className="min-h-screen bg-gradient-to-b from-[#060d3a] to-[#0b1650]">
        <div className="mx-auto max-w-xl space-y-6 px-4 py-8">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-red-500/20">
              <Radio size={20} className="text-red-400" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-bold text-white">Canlı Maç</h1>
              <p className="text-sm text-white/60">Maçı başlatın, olayları kaydedin</p>
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 p-6 shadow-xl space-y-5 theme-card-solid" style={{ background: 'var(--card-solid)' }}>
            {/* Mod */}
            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold uppercase tracking-wider text-white/60">Mod</label>
              <div className="flex gap-2">
                {(['dream', 'custom'] as Mode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => setSetupMode(m)}
                    className={`flex-1 rounded-xl border py-2.5 text-sm font-semibold transition-colors ${
                      setupMode === m
                        ? 'border-cyan bg-cyan/10 text-cyan'
                        : 'border-white/15 text-white/60 hover:border-white/30'
                    }`}
                  >
                    {m === 'dream' ? '⭐ Rüya Takım' : '🏟️ Özgün Takım'}
                  </button>
                ))}
              </div>
            </div>

            {/* Hafta */}
            <SelectBox label="Hafta" value={String(week)} onChange={(v) => setWeek(Number(v))} options={weekOptions} />

            {/* Ev Sahibi */}
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-white/50">🏠 Ev Sahibi</p>
              <SelectBox label="Oyuncu" value={homeId} onChange={setHomeId} options={playerOptions} placeholder="Oyuncu seç…" />
              {setupMode === 'custom' && (
                <SelectBox label="Takım" value={homeTeamId} onChange={setHomeTeamId} options={teamOptions} placeholder="Takım seç…" />
              )}
            </div>

            {/* Deplasman */}
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-white/50">✈️ Deplasman</p>
              <SelectBox label="Oyuncu" value={awayId} onChange={setAwayId} options={playerOptions} placeholder="Oyuncu seç…" />
              {setupMode === 'custom' && (
                <SelectBox label="Takım" value={awayTeamId} onChange={setAwayTeamId} options={teamOptions} placeholder="Takım seç…" />
              )}
            </div>

            <button
              onClick={startMatch}
              disabled={!homeId || !awayId || (setupMode === 'custom' && (!homeTeamId || !awayTeamId))}
              className="btn btn-primary w-full py-3 text-base font-bold disabled:opacity-40"
            >
              🔴 Maçı Başlat
            </button>
          </div>
        </div>
      </div>
    )
  }

  // â”€â”€ PLAYING SCREEN â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#060d3a] to-[#0b1650]">
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">

      {/* â”€â”€ Scoreboard â”€â”€ */}
      <div className="relative overflow-hidden rounded-3xl theme-card-gradient p-5 text-white shadow-2xl" style={{ background: 'linear-gradient(to right, var(--card-from), var(--card-via), var(--card-to))' }}>
        <div className="flex items-center justify-between gap-4">
          {/* Home */}
          <div className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center sm:flex-row sm:justify-end sm:text-right">
            {setupMode === 'custom' && homeTeam && <div className="sm:order-2"><TeamLogo src={homeTeam.logo} name={homeTeam.name} size={52} teamId={homeTeam.id} /></div>}
            <div className="min-w-0 sm:order-1">
              <div className="truncate font-display text-xl font-bold sm:text-2xl">{homeTitle}</div>
              {setupMode === 'custom' && <div className="text-xs text-white/50">{homePlayer?.name}</div>}
            </div>
          </div>

          {/* Score */}
          <div className="shrink-0 text-center">
            <div className="font-display text-5xl font-bold tabular-nums sm:text-6xl">
              {homeScore} <span className="text-white/40">-</span> {awayScore}
            </div>
            <div className="mt-1 flex items-center justify-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-red-400 animate-pulse" />
              <span className="text-sm font-semibold text-red-300">{currentMin.label}</span>
            </div>
          </div>

          {/* Away */}
          <div className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center sm:flex-row sm:justify-start sm:text-left">
            {setupMode === 'custom' && awayTeam && <div><TeamLogo src={awayTeam.logo} name={awayTeam.name} size={52} teamId={awayTeam.id} /></div>}
            <div className="min-w-0">
              <div className="truncate font-display text-xl font-bold sm:text-2xl">{awayTitle}</div>
              {setupMode === 'custom' && <div className="text-xs text-white/50">{awayPlayer?.name}</div>}
            </div>
          </div>
        </div>

        {/* Minute Controls & Undo */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <span className="text-xs text-white/60">Dakika:</span>
          <button
            onClick={() => setMinuteIdx((i) => Math.max(0, i - 1))}
            disabled={minuteIdx === 0}
            className="rounded-full border border-white/20 bg-white/10 p-1.5 text-white hover:bg-white/20 disabled:opacity-30"
            title="Önceki dakika"
          >
            <ChevronLeft size={14} />
          </button>
          <select
            aria-label="Dakika seç"
            value={currentMin.value}
            onChange={(e) => {
              const idx = MINUTE_OPTIONS.findIndex((o) => o.value === e.target.value)
              if (idx >= 0) setMinuteIdx(idx)
            }}
            className="rounded-full border border-cyan/50 px-4 py-1 text-sm font-bold text-cyan focus:outline-none"
            style={{ background: 'var(--card-solid)' }}
          >
            {MINUTE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value} className="bg-[#0a1650] text-white">
                {o.label}
              </option>
            ))}
          </select>
          <button
            onClick={() => setMinuteIdx((i) => Math.min(MINUTE_OPTIONS.length - 1, i + 1))}
            disabled={minuteIdx === MINUTE_OPTIONS.length - 1}
            className="rounded-full border border-white/20 bg-white/10 p-1.5 text-white hover:bg-white/20 disabled:opacity-30"
            title="Sonraki dakika"
          >
            <ChevronRight size={14} />
          </button>

          <div className="mx-1 h-4 w-px bg-white/15" />

          {[
            { label: "45'", val: '45' },
            { label: "45+5'", val: '45+5' },
            { label: "90'", val: '90' },
            { label: "90+8'", val: '90+8' },
          ].map((q) => (
            <button
              key={q.val}
              onClick={() => {
                const idx = MINUTE_OPTIONS.findIndex((o) => o.value === q.val)
                if (idx >= 0) setMinuteIdx(idx)
              }}
              className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${
                currentMin.value === q.val
                  ? 'border-cyan bg-cyan/20 text-cyan'
                  : 'border-white/20 bg-white/10 hover:bg-white/20'
              }`}
            >
              {q.label}
            </button>
          ))}

          <div className="mx-1 h-4 w-px bg-white/15" />

          <button
            onClick={undoLast}
            disabled={undoStack.length === 0}
            className="flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-30"
            title="Son eklenen gol veya kartı geri al"
          >
            <RotateCcw size={12} /> Geri Al
          </button>
        </div>
      </div>

      {/* â”€â”€ Squads â”€â”€ */}
      <div className="grid grid-cols-2 gap-4">
        {/* Home Squad */}
        <SquadPanel
          title={homeTitle}
          coach={homeCoach}
          squad={homeSquadFinal}
          side="home"
          actionMenu={actionMenu}
          onOpenMenu={(p) => setActionMenu(actionMenu?.player === p && actionMenu.side === 'home' ? null : { player: p, side: 'home' })}
          onGoal={(p) => addGoal('home', p)}
          onYellow={(p) => addCard('home', p, 'yellow')}
          onRed={(p) => addCard('home', p, 'red')}
          getCards={getPlayerCards}
        />
        {/* Away Squad */}
        <SquadPanel
          title={awayTitle}
          coach={awayCoach}
          squad={awaySquadFinal}
          side="away"
          actionMenu={actionMenu}
          onOpenMenu={(p) => setActionMenu(actionMenu?.player === p && actionMenu.side === 'away' ? null : { player: p, side: 'away' })}
          onGoal={(p) => addGoal('away', p)}
          onYellow={(p) => addCard('away', p, 'yellow')}
          onRed={(p) => addCard('away', p, 'red')}
          getCards={getPlayerCards}
        />
      </div>

      {/* â”€â”€ Timeline â”€â”€ */}
      {sortedEvents.length > 0 && (
        <div className="rounded-3xl border border-white/10 theme-card-solid p-5 shadow-xl" style={{ background: 'var(--card-solid)' }}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-white">📋 Maç Akışı</h2>
            <button
              onClick={undoLast}
              disabled={undoStack.length === 0}
              className="flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-30"
            >
              <RotateCcw size={12} /> Geri Al
            </button>
          </div>
          <ul className="space-y-1.5">
            {sortedEvents.map((e) => (
              <li key={e.id} className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2 text-sm">
                <span className="w-10 shrink-0 text-xs font-bold text-white/50">{fmtMin(e.minute)}</span>
                <span className="text-base">{typeIcon(e.type)}</span>
                <span className="flex-1 font-semibold text-white">
                  {e.player}
                  {e.type === 'goal' && e.assist && <span className="ml-1 font-normal text-white/50">(Asist: {e.assist})</span>}
                </span>
                <span className="text-xs text-white/40">{e.side === 'home' ? homeTitle : awayTitle}</span>
                <button
                  onClick={() => deleteEvent(e.id)}
                  className="ml-1 rounded-full p-1 text-white/30 hover:bg-red-500/20 hover:text-red-300"
                  title="Sil"
                >
                  <Trash2 size={13} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* â”€â”€ Save / Done â”€â”€ */}
      {saved ? (
        <div className="rounded-3xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
          <CheckCircle className="mx-auto mb-2 text-emerald-400" size={40} />
          <p className="mb-4 font-display text-xl font-bold text-white">Maç kaydedildi! 🎉</p>
          <div className="flex justify-center gap-3">
            <button onClick={onDone} className="btn btn-primary px-6 py-2.5">📊 Maçlara Git</button>
            <button
              onClick={() => { setPhase('setup'); setSaved(false) }}
              className="btn btn-ghost px-6 py-2.5"
            >
              â• Yeni Maç
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={finishMatch}
          className="w-full rounded-3xl bg-emerald-500 py-4 font-display text-lg font-bold text-white shadow-lg shadow-emerald-500/30 transition-transform hover:scale-[1.02] hover:bg-emerald-400 active:scale-100"
        >
          ✅ Maçı Bitir ve Lige Kaydet
        </button>
      )}

        {assistPick && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => confirmGoal()}>
            <div
              className="w-full max-w-sm rounded-3xl border border-white/10 theme-card-solid p-5 shadow-2xl"
                style={{ background: 'var(--card-solid)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-white">⚽ Asist? ({assistPick.player})</h3>
                <button onClick={() => confirmGoal()} className="rounded-full p-1 text-white/50 hover:text-white">
                  <X size={18} />
                </button>
              </div>
              <div className="max-h-64 overflow-y-auto space-y-1">
                {assistPick.squadList
                  .filter((p) => p !== assistPick.player)
                  .map((p) => (
                    <button
                      key={p}
                      onClick={() => confirmGoal(p)}
                      className="w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-white hover:bg-white/10"
                    >
                      {p}
                    </button>
                  ))}
              </div>
              <button
                onClick={() => confirmGoal()}
                className="mt-3 w-full rounded-xl border border-white/15 py-2.5 text-sm font-semibold text-white/60 hover:bg-white/5"
              >
                Asistsiz Kaydet
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// â”€â”€ Squad Panel â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function SquadPanel({
  title, coach, squad, side, actionMenu,
  onOpenMenu, onGoal, onYellow, onRed, getCards,
}: {
  title: string
  coach?: { name: string; photo?: string }
  squad: string[]
  side: 'home' | 'away'
  actionMenu: { player: string; side: 'home' | 'away' } | null
  onOpenMenu: (player: string) => void
  onGoal: (player: string) => void
  onYellow: (player: string) => void
  onRed: (player: string) => void
  getCards: (side: 'home' | 'away', player: string) => { yellows: number; reds: number }
}) {
  const coachCards = coach ? getCards(side, coach.name) : { yellows: 0, reds: 0 }
  const isCoachOpen = Boolean(coach && actionMenu?.player === coach.name && actionMenu?.side === side)

  return (
    <div className="rounded-3xl border border-white/10 theme-card-solid p-3 shadow-xl sm:p-4" style={{ background: 'var(--card-solid)' }}>
      <h3 className="mb-2 truncate text-center text-xs font-bold uppercase tracking-wider text-white/60">{title}</h3>
      {coach && (
        <div className="mb-1.5 border-b border-white/10 pb-1.5">
          <button
            onClick={() => onOpenMenu(coach.name)}
            className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-sm transition-colors ${
              isCoachOpen ? 'bg-white/15' : 'hover:bg-white/10'
            }`}
          >
            {coach.photo && (
              <img
                src={coach.photo}
                alt={coach.name}
                className="h-6 w-6 shrink-0 rounded-full border border-cyan/60 object-cover object-top bg-white/10"
              />
            )}
            <span className="rounded bg-cyan/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan">TD</span>
            <span className="flex-1 truncate font-semibold text-white leading-tight">{coach.name}</span>
            {coachCards.yellows > 0 && <span className="text-[10px]">🟨{coachCards.yellows > 1 ? coachCards.yellows : ''}</span>}
            {coachCards.reds > 0 && <span className="text-[10px]">🟥</span>}
          </button>
          {isCoachOpen && (
            <div className="mx-1 mt-1 flex gap-1 rounded-xl bg-white/5 p-1.5">
              <button onClick={() => onYellow(coach.name)} className="flex-1 rounded-lg bg-white/10 py-1.5 text-center text-sm hover:bg-yellow-500/20" title="Sarı Kart">🟨</button>
              <button onClick={() => onRed(coach.name)} className="flex-1 rounded-lg bg-white/10 py-1.5 text-center text-sm hover:bg-red-500/20" title="Kırmızı Kart">🟥</button>
            </div>
          )}
        </div>
      )}
      <ul className="space-y-0.5">
        {squad.map((player) => {
          const { yellows, reds } = getCards(side, player)
          const isOpen = actionMenu?.player === player && actionMenu?.side === side
          return (
            <li key={player}>
              <button
                onClick={() => onOpenMenu(player)}
                className={`flex w-full items-center gap-1.5 rounded-xl px-2 py-1.5 text-left text-sm transition-colors ${
                  isOpen ? 'bg-white/15' : 'hover:bg-white/10'
                }`}
              >
                <span className="flex-1 truncate font-medium text-white leading-tight">{player}</span>
                {yellows > 0 && <span className="text-[10px]">🟨{yellows > 1 ? yellows : ''}</span>}
                {reds > 0 && <span className="text-[10px]">🟥</span>}
              </button>
              {isOpen && (
                <div className="mx-1 mb-1 flex gap-1 rounded-xl bg-white/5 p-1.5">
                  <button onClick={() => onGoal(player)} className="flex-1 rounded-lg bg-white/10 py-1.5 text-center text-sm hover:bg-white/20" title="Gol">⚽</button>
                  <button onClick={() => onYellow(player)} className="flex-1 rounded-lg bg-white/10 py-1.5 text-center text-sm hover:bg-yellow-500/20" title="Sarı Kart">🟨</button>
                  <button onClick={() => onRed(player)} className="flex-1 rounded-lg bg-white/10 py-1.5 text-center text-sm hover:bg-red-500/20" title="Kırmızı Kart">🟥</button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
