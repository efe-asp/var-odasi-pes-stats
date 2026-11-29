import { useState } from 'react'
import { Check, Download, Pencil, Plus, Star, Trash2, X } from 'lucide-react'
import {
  buildDefaultSquadForTeam,
  detectFormation,
  POSITIONS,
  posShort,
  shortPlayerName,
  sortByPosition,
  splitStartersAndSubs,
} from '../lib/lineups'
import { getSquad } from '../data/squads'
import { uid, useStore } from '../store'
import type { Match, MatchEvent, Position, SquadPlayer, Team } from '../types'
import { TeamLogo } from './ui'

// ── Team colour palette ────────────────────────────────────────────────────
function getTeamColors(name: string): { primary: string; dark: string } {
  const n = (name ?? '').toLowerCase()
  if (n.includes('liverpool') || n.includes('arsenal') || n.includes('benfica') || n.includes('ajax'))
    return { primary: '#C8102E', dark: '#3d0309' }
  if (n.includes('manchester city'))
    return { primary: '#6CABDD', dark: '#0d2235' }
  if (n.includes('manchester united') || n.includes('atletico') || n.includes('atlético'))
    return { primary: '#DA291C', dark: '#3d0808' }
  if (n.includes('chelsea') || n.includes('fenerbahçe') || n.includes('fenerbahce') || n.includes('porto'))
    return { primary: '#034694', dark: '#010f28' }
  if (n.includes('barcelona') || n.includes('psg') || n.includes('paris'))
    return { primary: '#A50044', dark: '#2d0012' }
  if (n.includes('real madrid') || n.includes('juventus') || n.includes('tottenham'))
    return { primary: '#00529F', dark: '#001628' }
  if (n.includes('dortmund'))
    return { primary: '#FDE100', dark: '#2d2500' }
  if (n.includes('galatasaray'))
    return { primary: '#E4000F', dark: '#3a0005' }
  if (n.includes('trabzon'))
    return { primary: '#862633', dark: '#250009' }
  if (n.includes('beşiktaş') || n.includes('besiktas'))
    return { primary: '#a0a0a0', dark: '#0a0a0a' }
  if (n.includes('fiorentina') || n.includes('toulouse'))
    return { primary: '#4B2D83', dark: '#160a28' }
  if (n.includes('inter'))
    return { primary: '#010E80', dark: '#000330' }
  if (n.includes('milan') || n.includes('roma') || n.includes('genoa'))
    return { primary: '#E4000F', dark: '#3a0005' }
  if (n.includes('leipzig') || n.includes('leverkusen') || n.includes('bayer '))
    return { primary: '#E32221', dark: '#380808' }
  if (n.includes('villarreal') || n.includes('norwich'))
    return { primary: '#FDE100', dark: '#2d2500' }
  if (n.includes('celtic') || n.includes('sporting'))
    return { primary: '#16a34a', dark: '#052010' }
  if (n.includes('nantes') || n.includes('borussia') || n.includes('udinese'))
    return { primary: '#FDE100', dark: '#2d2500' }
  if (n.includes('orange') || n.includes('netherlands') || n.includes('hollan'))
    return { primary: '#FF6300', dark: '#3a1800' }
  if (n.includes('bayern') || n.includes('münchen') || n.includes('munich'))
    return { primary: '#dc052d', dark: '#3d0009' }
  return { primary: '#2563eb', dark: '#0a1535' }
}

// ── Vertical pitch coordinate calculation ─────────────────────────────────
interface VerticalNode {
  player: SquadPlayer
  x: number // 0–100 %
  y: number // 0–100 %, 0=top (attack), 100=bottom (GK)
}

function computeVerticalCoords(starters: SquadPlayer[]): VerticalNode[] {
  const gk  = starters.filter(p => p.position === 'GK')
  const def = starters.filter(p => ['CB','LB','RB','LWB','RWB'].includes(p.position))
  const dm  = starters.filter(p => p.position === 'CDM')
  const mid = starters.filter(p => ['CM','LM','RM'].includes(p.position))
  const cam = starters.filter(p => p.position === 'CAM')
  const fwd = starters.filter(p => ['LW','RW','CF','ST','SS'].includes(p.position))

  // GK at TOP (y=10), attackers at BOTTOM (y=88) — matches BeIN Sports orientation
  const rows: { players: SquadPlayer[]; y: number }[] = []

  if (gk.length)  rows.push({ players: gk,  y: 10 })
  if (def.length) rows.push({ players: def, y: 28 })

  const midAll = [...dm, ...mid]
  if (midAll.length > 0 && cam.length > 0) {
    rows.push({ players: midAll, y: 47 })
    rows.push({ players: cam,   y: 62 })
  } else if (midAll.length > 0) {
    rows.push({ players: midAll, y: 50 })
    if (cam.length) rows.push({ players: cam, y: 65 })
  } else if (cam.length) {
    rows.push({ players: cam, y: 55 })
  }

  if (fwd.length) rows.push({ players: fwd, y: 72 })

  // If a striker group is separate from wingers, push it lower
  const st = starters.filter(p => p.position === 'ST')
  const wng = starters.filter(p => ['LW','RW'].includes(p.position))
  if (st.length > 0 && wng.length > 0 && fwd.length > st.length) {
    // Already handled above — override fwd row y so wingers are at 68 and striker at 84
    const fwdRow = rows.find(r => r.players.some(p => ['LW','RW','CF','ST','SS'].includes(p.position)))
    if (fwdRow) {
      const wingPlayers = fwdRow.players.filter(p => ['LW','RW'].includes(p.position))
      const stPlayers   = fwdRow.players.filter(p => ['ST','CF','SS'].includes(p.position))
      if (wingPlayers.length && stPlayers.length) {
        fwdRow.players = wingPlayers
        fwdRow.y = 69
        rows.push({ players: stPlayers, y: 85 })
      }
    }
  }

  // Fallback
  if (rows.length === 0 && starters.length > 0) {
    const perRow = Math.ceil(starters.length / 4)
    const ySteps = [10, 32, 55, 78]
    for (let i = 0; i < starters.length; i += perRow) {
      const rowIdx = Math.floor(i / perRow)
      rows.push({ players: starters.slice(i, i + perRow), y: ySteps[rowIdx] ?? 85 })
    }
  }

  const result: VerticalNode[] = []
  for (const row of rows) {
    const count = row.players.length
    for (let i = 0; i < count; i++) {
      const x = count === 1 ? 50 : 8 + (i / (count - 1)) * 84
      result.push({ player: row.players[i], x, y: row.y })
    }
  }
  return result
}

// ── Player Card rendered on the pitch ─────────────────────────────────────
function PitchPlayerCard({
  node, events, side, editing, selected, onSelect,
}: {
  node: VerticalNode
  events?: MatchEvent[]
  side: 'home' | 'away'
  editing: boolean
  selected: boolean
  onSelect?: () => void
}) {
  const { player } = node
  const [imgErr, setImgErr] = useState(false)

  const nameLower  = player.name.trim().toLowerCase()
  const shortLower = shortPlayerName(player.name).toLowerCase()
  const evs = (events ?? []).filter(e => {
    if (e.side !== side) return false
    const ev = e.name.trim().toLowerCase()
    return ev === nameLower || ev === shortLower || nameLower.includes(ev)
  })
  const goals = evs.filter(e => e.type === 'goal').length
  const red   = evs.some(e => e.type === 'red')

  return (
    <button
      type="button"
      onClick={editing ? onSelect : undefined}
      style={{ left: `${node.x}%`, top: `${node.y}%` }}
      className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-[4px] transition-all duration-200
        ${editing ? 'cursor-pointer hover:scale-110 z-20' : 'cursor-default z-10'}
        ${selected ? 'scale-110 z-30' : ''}`}
    >
      {/* Card body — matches BeIN Sports rounded rect card */}
      <div
        className={`relative w-[68px] h-[80px] rounded-xl overflow-hidden shadow-xl border-2 transition-all
          ${selected ? 'border-yellow-300 shadow-yellow-300/50' : 'border-white/50'}`}
        style={{ background: '#1e293b' }}
      >
        {player.photo && !imgErr ? (
          <img
            src={player.photo}
            alt={player.name}
            className="w-full h-full object-cover object-top"
            onError={() => setImgErr(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-b from-slate-700 to-slate-800">
            <span className="font-display text-3xl font-black text-white/80 leading-none">{player.number}</span>
          </div>
        )}

        {/* Number badge — top-left circle, white bg dark text like reference */}
        <span className="absolute top-[4px] left-[4px] min-w-[20px] h-[20px] flex items-center justify-center rounded-full bg-white text-slate-900 text-[10px] font-black px-[3px] shadow-md">
          {player.number}
        </span>

        {/* Goal badge */}
        {goals > 0 && (
          <span className="absolute top-[4px] right-[4px] text-[12px] drop-shadow leading-none">
            ⚽{goals > 1 ? goals : ''}
          </span>
        )}
        {/* Red card */}
        {red && (
          <span className="absolute bottom-[4px] right-[4px] h-[14px] w-[10px] rounded-[2px] bg-red-500 border border-white shadow" />
        )}
        {/* Position badge in edit mode */}
        {editing && (
          <span className="absolute bottom-[4px] left-[4px] rounded bg-yellow-400 px-[3px] text-[8px] font-extrabold text-black shadow">
            {posShort(player.position)}
          </span>
        )}
      </div>

      {/* Name below card — white bold like reference */}
      <span className="max-w-[80px] truncate text-center text-[11px] font-bold text-white leading-tight drop-shadow-md">
        {shortPlayerName(player.name)}
      </span>
    </button>
  )
}

// ── Main Component ────────────────────────────────────────────────────────
interface Props {
  match: Match
  homeTitle: string
  awayTitle: string
  homeTeam?: Team
  awayTeam?: Team
}

export default function PitchLineups({ match, homeTitle, awayTitle, homeTeam, awayTeam }: Props) {
  const { saveMatch, updateTeamSquad } = useStore()

  const initialHome = match.homeLineup ?? homeTeam?.squad ?? []
  const initialAway = match.awayLineup ?? awayTeam?.squad ?? []

  const [viewSide, setViewSide]   = useState<'home' | 'away'>('home')
  const [editing,  setEditing]    = useState(false)
  const [homeDraft, setHomeDraft] = useState<SquadPlayer[]>(initialHome)
  const [awayDraft, setAwayDraft] = useState<SquadPlayer[]>(initialAway)
  const [syncTeams, setSyncTeams] = useState(true)
  const [selected,  setSelected]  = useState<string | null>(null)

  // Add-player form
  const [newNum,     setNewNum]     = useState('')
  const [newName,    setNewName]    = useState('')
  const [newPos,     setNewPos]     = useState<Position>('CM')
  const [newPhoto,   setNewPhoto]   = useState('')
  const [newStarter, setNewStarter] = useState(true)

  // Current view data
  const isAway   = viewSide === 'away'
  const draft    = isAway ? awayDraft    : homeDraft
  const setDraft = isAway ? setAwayDraft : setHomeDraft
  const squad    = editing ? draft : (isAway ? initialAway : initialHome)
  const team     = isAway ? awayTeam  : homeTeam
  const title    = isAway ? awayTitle : homeTitle

  const { starters, subs } = splitStartersAndSubs(squad)
  const nodes    = computeVerticalCoords(starters)
  const formation = detectFormation(starters)
  const colors   = getTeamColors(team?.name ?? title)

  const selectedPlayer = squad.find(p => p.id === selected)

  function startEdit() {
    setHomeDraft(initialHome.length ? initialHome : match.homeLineup ?? [])
    setAwayDraft(initialAway.length ? initialAway : match.awayLineup ?? [])
    setSelected(null)
    setEditing(true)
  }

  function cancelEdit() { setEditing(false); setSelected(null) }

  function patch(id: string, diff: Partial<SquadPlayer>) {
    setDraft(list => list.map(p => p.id === id ? { ...p, ...diff } : p))
  }

  function remove(id: string) {
    setDraft(list => list.filter(p => p.id !== id))
    if (selected === id) setSelected(null)
  }

  function addPlayer(e: React.FormEvent) {
    e.preventDefault()
    if (!newName.trim()) return
    const num = parseInt(newNum, 10)
    const starterCount = squad.filter(p => p.starter ?? true).length
    setDraft(list => [
      ...list,
      {
        id: uid(),
        name: newName.trim(),
        number: isNaN(num) || num < 1 || num > 99 ? list.length + 1 : num,
        position: newPos,
        photo: newPhoto.trim() || undefined,
        starter: newStarter && starterCount < 11,
      },
    ])
    setNewNum(''); setNewName(''); setNewPhoto('')
  }

  function importPreset() {
    const built = buildDefaultSquadForTeam(team?.name ?? title, uid)
    if (built.length) setDraft(() => built)
  }

  function saveAll() {
    saveMatch({ ...match, homeLineup: homeDraft, awayLineup: awayDraft })
    if (syncTeams) {
      if (homeTeam) updateTeamSquad(homeTeam.id, homeDraft)
      if (awayTeam) updateTeamSquad(awayTeam.id, awayDraft)
    }
    setEditing(false); setSelected(null)
  }

  const hasPreset = getSquad(team?.name ?? title).length > 0

  return (
    <section
      className="rounded-3xl overflow-hidden text-white shadow-2xl border border-white/10"
      style={{ background: 'var(--card-solid)' }}
    >
      {/* ── Top Header ───────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-white/10">
        <h2 className="font-display text-2xl sm:text-3xl font-bold">Kadrolar</h2>

        {/* Team toggle buttons */}
        <div className="flex items-center gap-2">
          {/* Home button */}
          <button
            onClick={() => { setViewSide('home'); setSelected(null) }}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all duration-150 ${
              !isAway ? 'bg-white text-slate-900 shadow-lg' : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            {homeTeam && <TeamLogo src={homeTeam.logo} name={homeTitle} size={20} teamId={homeTeam.id} />}
            <span className="max-w-[120px] truncate">{homeTitle}</span>
          </button>
          {/* Away button */}
          <button
            onClick={() => { setViewSide('away'); setSelected(null) }}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all duration-150 ${
              isAway ? 'bg-white text-slate-900 shadow-lg' : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            {awayTeam && <TeamLogo src={awayTeam.logo} name={awayTitle} size={20} teamId={awayTeam.id} />}
            <span className="max-w-[120px] truncate">{awayTitle}</span>
          </button>
        </div>

        {/* Edit actions */}
        <div className="flex items-center gap-2">
          {editing ? (
            <>
              {(homeTeam || awayTeam) && (
                <label className="flex cursor-pointer items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white/80">
                  <input type="checkbox" checked={syncTeams} onChange={e => setSyncTeams(e.target.checked)} className="accent-cyan" />
                  Takım kadrosuna da kaydet
                </label>
              )}
              <button onClick={cancelEdit} className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20">
                <X size={14} /> Vazgeç
              </button>
              <button onClick={saveAll} className="flex items-center gap-1 rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-bold hover:bg-emerald-400">
                <Check size={14} /> Kaydet
              </button>
            </>
          ) : (
            <button onClick={startEdit} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold hover:bg-white/20">
              <Pencil size={13} /> Kadroyu / Mevkileri Düzenle
            </button>
          )}
        </div>
      </div>

      {/* ── Selected player bar ──────────────────────────────────────── */}
      {editing && selected && selectedPlayer && (
        <div className="flex flex-wrap items-center gap-3 border-b border-yellow-400/30 bg-yellow-400/10 px-5 py-3 text-xs">
          <span className="font-bold text-yellow-200">Seçili: #{selectedPlayer.number} {selectedPlayer.name}</span>
          <div className="flex items-center gap-1.5">
            <span className="text-white/60">Mevki:</span>
            <select
              value={selectedPlayer.position}
              onChange={e => patch(selected, { position: e.target.value as Position })}
              className="rounded-lg border border-white/20 bg-[#0b174a] px-2 py-1 font-bold text-cyan"
            >
              {POSITIONS.map(o => <option key={o.value} value={o.value}>{o.label} — {o.tr}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-white/60">No:</span>
            <input
              type="number" min={1} max={99} value={selectedPlayer.number}
              onChange={e => patch(selected, { number: Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 1)) })}
              className="w-12 rounded-lg border border-white/20 bg-black/40 px-2 py-1 text-center font-bold"
            />
          </div>
          <input
            type="url" placeholder="Fotoğraf URL..." value={selectedPlayer.photo ?? ''}
            onChange={e => patch(selected, { photo: e.target.value || undefined })}
            className="min-w-[160px] flex-1 rounded-lg border border-white/20 bg-black/40 px-2.5 py-1"
          />
          <button onClick={() => patch(selected, { starter: false })} className="rounded-lg bg-white/10 px-2.5 py-1 font-semibold hover:bg-white/20">Yedeğe Al</button>
          <button onClick={() => setSelected(null)} className="ml-auto text-white/40 hover:text-white"><X size={15} /></button>
        </div>
      )}

      {/* ── Main split layout: Subs panel LEFT + Pitch RIGHT ─────────── */}
      {/* For away team, layout is mirrored: Pitch LEFT + Subs panel RIGHT */}
      <div className={`flex ${isAway ? 'flex-row-reverse' : 'flex-row'}`} style={{ minHeight: '580px', height: '580px' }}>

        {/* ── SUBS PANEL ──────────────────────────────────────────────── */}
        <div
          className="relative flex shrink-0 flex-col overflow-hidden"
          style={{ background: colors.dark, height: '580px', width: '280px' }}
        >
          {/* Top colour bar */}
          <div className="h-[4px] w-full shrink-0" style={{ background: colors.primary }} />

          {/* Lightning-bolt SVG pattern (no stadium, just geometric) */}
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.10]"
            viewBox="0 0 280 580"
            preserveAspectRatio="xMidYMid slice"
          >
            <defs>
              <pattern id={`bolt-${viewSide}`} x="0" y="0" width="60" height="100" patternUnits="userSpaceOnUse">
                <polygon
                  points="38,0 22,50 32,50 16,100 48,40 34,40 50,0"
                  fill={colors.primary}
                  opacity="0.9"
                />
              </pattern>
            </defs>
            <rect width="280" height="580" fill={`url(#bolt-${viewSide})`} />
          </svg>

          {/* "Substitutes" big title — matches reference */}
          <div className="relative px-5 pt-6 pb-2">
            <h3 className="font-display text-[32px] font-black leading-none text-white tracking-tight">Yedekler</h3>
            {formation ? (
              <span className="mt-1 block text-sm font-semibold" style={{ color: colors.primary }}>
                {formation} • {starters.length} ilk 11
              </span>
            ) : (
              <span className="mt-1 block text-sm text-white/40">{starters.length} ilk 11 • {subs.length} yedek</span>
            )}
          </div>

          {/* Sub list */}
          <div className="relative flex-1 overflow-y-auto px-5 py-2 space-y-[10px]">
            {subs.length === 0 ? (
              <p className="pt-4 text-sm text-white/25">Yedek yok</p>
            ) : (
              subs.map(p => {
                const parts = p.name.trim().split(' ')
                return (
                  <div key={p.id} className="group flex items-center gap-3 text-sm text-white">
                    {/* Number — left aligned, greyed */}
                    <span className="w-7 shrink-0 text-left font-display text-base font-bold text-white/40">{p.number}</span>
                    {/* Name: firstName lighter, lastName bold — exact BeIN Sports style */}
                    <span className="flex-1 min-w-0 leading-tight">
                      {parts.length > 1 ? (
                        <>
                          <span className="text-white/70 font-normal">{parts.slice(0, -1).join(' ')} </span>
                          <strong className="font-black text-white">{parts[parts.length - 1]}</strong>
                        </>
                      ) : (
                        <strong className="font-black text-white">{p.name}</strong>
                      )}
                      {p.position === 'GK' && (
                        <span className="ml-1 text-xs text-white/40 font-normal">(KL)</span>
                      )}
                    </span>
                    {/* Edit actions on hover */}
                    {editing && (
                      <div className="hidden group-hover:flex shrink-0 items-center gap-0.5 ml-1">
                        <button onClick={() => patch(p.id, { starter: true })} title="İlk 11e al" className="rounded p-0.5 hover:bg-white/20 text-white/60">
                          <Star size={12} />
                        </button>
                        <button onClick={() => remove(p.id)} title="Sil" className="rounded p-0.5 text-red-300 hover:bg-red-500/20">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>

          {/* Team logo — centered lower area, big watermark like reference */}
          <div className="relative flex justify-center items-center pb-6 pt-2">
            <div style={{ opacity: 0.45 }}>
              <TeamLogo src={team?.logo} name={title} size={90} teamId={team?.id} />
            </div>
          </div>

          {/* Bottom colour bar */}
          <div className="h-[4px] w-full shrink-0" style={{ background: colors.primary }} />
        </div>

        {/* ── VERTICAL PITCH ──────────────────────────────────────────── */}
        <div className="relative flex-1 overflow-hidden" style={{ minHeight: '580px' }}>
          {/* Grass stripes — brighter like reference */}
          <div
            className="absolute inset-0"
            style={{
              background: 'repeating-linear-gradient(180deg, #2d8f4e 0px, #2d8f4e 46px, #33a558 46px, #33a558 92px)',
            }}
          />

          {/* Pitch SVG markings — GK goal at TOP, attack direction downward */}
          <svg
            viewBox="0 0 400 580"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <g fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="2.4">
              {/* Outer boundary */}
              <rect x="22" y="14" width="356" height="552" />
              {/* Halfway line */}
              <line x1="22" y1="290" x2="378" y2="290" />
              {/* Centre circle + spot */}
              <circle cx="200" cy="290" r="56" />
              <circle cx="200" cy="290" r="3.5" fill="rgba(255,255,255,0.75)" />

              {/* TOP penalty area — GK defends here (top of screen) */}
              <rect x="96" y="14" width="208" height="102" />
              {/* Top 6-yard */}
              <rect x="142" y="14" width="116" height="38" />
              {/* Top pen spot */}
              <circle cx="200" cy="82" r="2.8" fill="rgba(255,255,255,0.75)" />
              {/* Top pen arc (opens downward) */}
              <path d="M 158 116 A 56 56 0 0 0 242 116" />
              {/* Top goal (above boundary) */}
              <rect x="148" y="4" width="104" height="12" stroke="rgba(255,255,255,0.7)" />

              {/* BOTTOM penalty area — attack end */}
              <rect x="96" y="464" width="208" height="102" />
              {/* Bottom 6-yard */}
              <rect x="142" y="528" width="116" height="38" />
              {/* Bottom pen spot */}
              <circle cx="200" cy="498" r="2.8" fill="rgba(255,255,255,0.75)" />
              {/* Bottom pen arc (opens upward) */}
              <path d="M 158 464 A 56 56 0 0 1 242 464" />
              {/* Bottom goal */}
              <rect x="148" y="566" width="104" height="12" stroke="rgba(255,255,255,0.7)" />

              {/* Corner arcs */}
              <path d="M 22 24 A 10 10 0 0 0 32 14" />
              <path d="M 368 14 A 10 10 0 0 0 378 24" />
              <path d="M 22 556 A 10 10 0 0 1 32 566" />
              <path d="M 368 566 A 10 10 0 0 1 378 556" />
            </g>
          </svg>

          {/* Empty state overlay */}
          {starters.length === 0 && !editing && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/35 text-center p-6 z-20">
              <p className="text-sm font-semibold text-white/80 mb-3">Kadro henüz girilmemiş.</p>
              <button
                type="button"
                onClick={startEdit}
                className="rounded-full bg-white/15 px-5 py-2 text-xs font-bold text-white hover:bg-white/25"
              >
                + Kadro Ekle
              </button>
            </div>
          )}

          {/* Player cards on pitch */}
          {nodes.map(n => (
            <PitchPlayerCard
              key={n.player.id}
              node={n}
              events={match.events}
              side={viewSide}
              editing={editing}
              selected={selected === n.player.id}
              onSelect={() => setSelected(n.player.id === selected ? null : n.player.id)}
            />
          ))}
        </div>
      </div>

      {/* ── Edit-mode: add player + roster ───────────────────────────── */}
      {editing && (
        <div className="border-t border-white/10 p-4 space-y-4">

          {/* Add player form */}
          <form onSubmit={addPlayer} className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-white/60">
                ➕ {title} — Oyuncu Ekle
              </span>
              {hasPreset && (
                <button
                  type="button"
                  onClick={importPreset}
                  className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-cyan hover:bg-white/20"
                >
                  <Download size={11} /> Hazır Kadro
                </button>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-[60px_1fr_120px_1fr_auto_auto]">
              <input
                type="number" min={1} max={99} placeholder="No"
                value={newNum} onChange={e => setNewNum(e.target.value)}
                className="rounded-xl border border-white/20 bg-black/30 px-2.5 py-2 text-xs text-white"
              />
              <input
                type="text" placeholder="Oyuncu Adı" required
                value={newName} onChange={e => setNewName(e.target.value)}
                className="rounded-xl border border-white/20 bg-black/30 px-2.5 py-2 text-xs text-white"
              />
              <select
                value={newPos} onChange={e => setNewPos(e.target.value as Position)}
                className="rounded-xl border border-white/20 bg-[#0b174a] px-2.5 py-2 text-xs font-bold text-white"
              >
                {POSITIONS.map(o => <option key={o.value} value={o.value}>{o.label} ({o.value})</option>)}
              </select>
              <input
                type="url" placeholder="Fotoğraf URL (isteğe bağlı)"
                value={newPhoto} onChange={e => setNewPhoto(e.target.value)}
                className="rounded-xl border border-white/20 bg-black/30 px-2.5 py-2 text-xs text-white"
              />
              <label className="flex cursor-pointer items-center gap-1.5 text-xs text-white/70 whitespace-nowrap">
                <input type="checkbox" checked={newStarter} onChange={e => setNewStarter(e.target.checked)} className="accent-cyan" />
                İlk 11
              </label>
              <button
                type="submit"
                className="flex items-center justify-center gap-1 rounded-xl bg-cyan px-3.5 py-2 text-xs font-bold text-black hover:opacity-90"
              >
                <Plus size={14} /> Ekle
              </button>
            </div>
          </form>

          {/* Full roster list */}
          {squad.length > 0 && (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-white/60">
                {title} — Tüm Kadro ({squad.length})
              </h3>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {sortByPosition(draft).map(p => (
                  <div key={p.id} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => patch(p.id, { starter: !(p.starter ?? true) })}
                      title={p.starter ? 'İlk 11 (Yedeğe al)' : 'Yedek (İlk 11e al)'}
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        (p.starter ?? true)
                          ? 'border-emerald-400 bg-emerald-500 text-white'
                          : 'border-white/25 text-white/30 hover:border-white/50'
                      }`}
                    >
                      <Star size={10} fill={(p.starter ?? true) ? 'currentColor' : 'none'} />
                    </button>
                    {p.photo ? (
                      <img src={p.photo} alt={p.name} className="h-6 w-6 shrink-0 rounded-full object-cover border border-white/20"
                        onError={e => { (e.target as HTMLImageElement).style.display = 'none' }} />
                    ) : (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 font-display text-xs font-bold text-white/70">{p.number}</span>
                    )}
                    <span className="w-5 shrink-0 text-center font-display font-bold text-white/40 text-sm">{p.number}</span>
                    <span className="flex-1 min-w-0 truncate font-semibold text-white">{p.name}</span>
                    <select
                      value={p.position}
                      onChange={e => patch(p.id, { position: e.target.value as Position })}
                      className="rounded border border-white/20 bg-[#0b174a] px-1.5 py-0.5 text-[10px] font-bold text-cyan"
                    >
                      {POSITIONS.map(o => <option key={o.value} value={o.value}>{o.value}</option>)}
                    </select>
                    <input
                      type="url"
                      placeholder="Foto URL..."
                      value={p.photo ?? ''}
                      onChange={e => patch(p.id, { photo: e.target.value || undefined })}
                      className="hidden sm:block w-28 rounded border border-white/20 bg-black/30 px-1.5 py-0.5 text-[10px] text-white/70"
                    />
                    <button onClick={() => remove(p.id)} className="shrink-0 rounded p-1 text-red-300 hover:bg-red-500/20">
                      <Trash2 size={11} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
