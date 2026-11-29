import { ArrowLeft, Pencil, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { computeStandings, headToHead, resultFor, sortChrono } from '../lib/stats'
import { useStore } from '../store'
import type { Match, MatchEvent } from '../types'
import { FormBadges, TeamLogo } from './ui'
import PitchLineups from './PitchLineups'

interface Props {
  match: Match
  onBack: () => void
  onEdit: (m: Match) => void
  onDelete: (m: Match) => void
}

type DetailTab = 'stats' | 'lineups' | 'h2h' | 'info'

function StatRow({ label, home, away, signed = false }: { label: string; home: number; away: number; signed?: boolean }) {
  const a = Math.abs(home)
  const b = Math.abs(away)
  const total = a + b
  const hp = total === 0 ? 50 : (a / total) * 100
  const fmt = (n: number) => (signed && n > 0 ? `+${n}` : `${n}`)
  return (
    <div className="py-4">
      <div className="mb-2 grid grid-cols-3 items-end">
        <span className="font-display text-3xl font-bold">{fmt(home)}</span>
        <span className="pb-1 text-center text-sm text-white/70">{label}</span>
        <span className="text-right font-display text-3xl font-bold">{fmt(away)}</span>
      </div>
      <div className="flex gap-1">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
          <div className="ml-auto h-full rounded-full bg-[#2f5bff]" style={{ width: `${hp}%`, minWidth: hp > 0 ? 4 : 0 }} />
        </div>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-cyan" style={{ width: `${100 - hp}%`, minWidth: hp < 100 ? 4 : 0 }} />
        </div>
      </div>
    </div>
  )
}

function Ring({ value, label }: { value: number; label: string }) {
  const r = 26
  const c = 2 * Math.PI * r
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative h-16 w-16">
        <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90">
          <circle cx="32" cy="32" r={r} fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="5" />
          <circle
            cx="32"
            cy="32"
            r={r}
            fill="none"
            stroke="#2f5bff"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - value / 100)}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center font-display text-xl font-bold">{value}</span>
      </div>
      <span className="text-xs text-white/70">{label}</span>
    </div>
  )
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-white/10 theme-card-solid p-5 text-white sm:p-8" style={{ background: 'var(--card-solid)' }}>
      <h2 className="mb-2 font-display text-3xl font-bold">{title}</h2>
      {children}
    </section>
  )
}

function BallIcon() {
  return (
    <svg role="img" aria-label="Gol" viewBox="0 0 24 24" className="h-[18px] w-[18px] text-white" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 7.5l3.8 2.8-1.4 4.5H9.6l-1.4-4.5z" fill="currentColor" />
      <path d="M12 7.5V2.3M15.8 10.3l5-1.6M14.4 14.8l3.1 4.2M9.6 14.8L6.5 19M8.2 10.3l-5-1.6" />
    </svg>
  )
}

function formatMinute(raw: string): string {
  const clean = raw.replace(/'/g, '').trim()
  if (!clean) return ''
  if (/^\d+\+\d+$/.test(clean)) return clean.replace(/^(\d+)(\+\d+)$/, "$1'$2")
  if (/^\d+$/.test(clean)) return `${clean}'`
  return raw.trim()
}

interface EventGroup {
  key: string
  type: MatchEvent['type']
  side: MatchEvent['side']
  name: string
  minutes: string[]
}

function groupEvents(events: MatchEvent[]): EventGroup[] {
  const order = (m: string) => parseInt(m) || 0
  const groups = new Map<string, EventGroup>()
  for (const e of [...events].sort((a, b) => order(a.minute) - order(b.minute))) {
    const key = `${e.side}|${e.type}|${e.name.trim().toLowerCase()}`
    const g = groups.get(key) ?? { key, type: e.type, side: e.side, name: e.name.trim(), minutes: [] }
    const fmt = formatMinute(e.minute)
    if (fmt) g.minutes.push(fmt)
    groups.set(key, g)
  }
  return [...groups.values()].sort((a, b) => order(a.minutes[0] ?? '') - order(b.minutes[0] ?? ''))
}

function Events({ events }: { events: MatchEvent[] }) {
  const grouped = groupEvents(events)
  const homeGoals = grouped.filter((g) => g.type === 'goal' && g.side === 'home')
  const awayGoals = grouped.filter((g) => g.type === 'goal' && g.side === 'away')
  const homeReds = grouped.filter((g) => g.type === 'red' && g.side === 'home')
  const awayReds = grouped.filter((g) => g.type === 'red' && g.side === 'away')

  const maxGoals = Math.max(homeGoals.length, awayGoals.length)
  const maxReds = Math.max(homeReds.length, awayReds.length)

  return (
    <div className="mx-auto max-w-xl pb-4 pt-1 text-[13px] sm:text-sm">
      {(homeGoals.length > 0 || awayGoals.length > 0) && (
        <div className="space-y-[3px]">
          {Array.from({ length: maxGoals }).map((_, i) => {
            const h = homeGoals[i]
            const a = awayGoals[i]
            return (
              <div key={i} className="grid grid-cols-[1fr_20px_1fr] items-center gap-2">
                {/* home side */}
                <div className="text-right leading-snug">
                  {h ? (
                    <>
                      <span className="font-semibold text-white">{h.name}</span>
                      {h.minutes.length > 0 && <span className="text-white/55"> {h.minutes.join(', ')}</span>}
                    </>
                  ) : null}
                </div>
                {/* icon — show only on first row */}
                <div className="flex justify-center">
                  {i === 0 ? <BallIcon /> : <span className="h-[18px] w-[18px]" />}
                </div>
                {/* away side */}
                <div className="text-left leading-snug">
                  {a ? (
                    <>
                      <span className="font-semibold text-white">{a.name}</span>
                      {a.minutes.length > 0 && <span className="text-white/55"> {a.minutes.join(', ')}</span>}
                    </>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      )}
      {(homeReds.length > 0 || awayReds.length > 0) && (
        <div className="mt-2 space-y-[3px]">
          {Array.from({ length: maxReds }).map((_, i) => {
            const h = homeReds[i]
            const a = awayReds[i]
            return (
              <div key={i} className="grid grid-cols-[1fr_20px_1fr] items-center gap-2">
                <div className="text-right leading-snug">
                  {h ? (
                    <>
                      <span className="font-semibold text-white">{h.name}</span>
                      {h.minutes.length > 0 && <span className="text-white/55"> {h.minutes.join(', ')}</span>}
                    </>
                  ) : null}
                </div>
                <div className="flex justify-center">
                  {i === 0 ? <span role="img" aria-label="Kırmızı kart" className="h-4 w-3 rounded-[2px] bg-[#e5484d]" /> : <span className="h-4 w-3" />}
                </div>
                <div className="text-left leading-snug">
                  {a ? (
                    <>
                      <span className="font-semibold text-white">{a.name}</span>
                      {a.minutes.length > 0 && <span className="text-white/55"> {a.minutes.join(', ')}</span>}
                    </>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function MatchDetail({ match, onBack, onEdit, onDelete }: Props) {
  const { players, teams, matches } = useStore()
  const [tab, setTab] = useState<DetailTab>('stats')
  const scoreRef = useRef<HTMLDivElement>(null)
  const [scoreHidden, setScoreHidden] = useState(false)

  useEffect(() => {
    const el = scoreRef.current
    if (!el) return
    const io = new IntersectionObserver(([entry]) => setScoreHidden(!entry.isIntersecting), { rootMargin: '-72px 0px 0px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const custom = match.mode === 'custom'
  const home = players.find((p) => p.id === match.homeId)
  const away = players.find((p) => p.id === match.awayId)
  const homeTeam = teams.find((t) => t.id === match.homeTeamId)
  const awayTeam = teams.find((t) => t.id === match.awayTeamId)

  const hs = match.homeScore
  const as = match.awayScore
  const diff = hs - as
  const homeName = home?.name ?? '?'
  const awayName = away?.name ?? '?'
  const homeTitle = custom ? (homeTeam?.name ?? 'Silinmiş takım') : homeName
  const awayTitle = custom ? (awayTeam?.name ?? 'Silinmiş takım') : awayName
  const homeSub = custom ? homeName : home?.dreamTeam
  const awaySub = custom ? awayName : away?.dreamTeam

  const rows = computeStandings(players, matches)
  const hr = rows.find((r) => r.player.id === match.homeId)
  const ar = rows.find((r) => r.player.id === match.awayId)

  const h2h = headToHead(match.homeId, match.awayId, matches)
  const h2hList = sortChrono(matches)
    .filter((m) => (m.homeId === match.homeId && m.awayId === match.awayId) || (m.homeId === match.awayId && m.awayId === match.homeId))
    .reverse()

  const goalShare = hs + as === 0 ? 50 : Math.round((hs / (hs + as)) * 100)
  const headline = diff === 0 ? 'Beraberlik' : `${diff > 0 ? homeName : awayName} kazandı`

  const logo = (team: typeof homeTeam, title: string) =>
    custom ? (
      <TeamLogo src={team?.logo} name={title} size={68} teamId={team?.id} />
    ) : (
      <div className="flex h-[68px] w-[68px] items-center justify-center rounded-full border border-white/20 bg-white/10 font-display text-4xl font-bold">
        {title.slice(0, 1)}
      </div>
    )

  const tabs: { id: DetailTab; label: string }[] = [
    { id: 'stats', label: 'İstatistikler' },
    { id: 'lineups', label: 'Kadrolar' },
    { id: 'h2h', label: 'İkili Geçmişi' },
    { id: 'info', label: 'Maç Bilgisi' },
  ]

  const miniLogo = (team: typeof homeTeam, title: string) =>
    custom ? <TeamLogo src={team?.logo} name={title} size={36} teamId={team?.id} /> : null

  return (
    <div>
      <div
        aria-hidden={!scoreHidden}
        className={`fixed inset-x-0 top-16 z-30 border-t-2 border-[#2f5bff] bg-white text-[#0b1230] shadow-md transition-all duration-200 ${
          scoreHidden ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-2 opacity-0'
        }`}
      >
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-center gap-3 px-4 sm:px-6 text-base font-bold sm:gap-5">
          <span className="min-w-0 flex-1 truncate text-right">{homeTitle}</span>
          {miniLogo(homeTeam, homeTitle)}
          <span className="font-display text-xl tabular-nums">
            {hs} - {as}
          </span>
          {miniLogo(awayTeam, awayTitle)}
          <span className="min-w-0 flex-1 truncate">{awayTitle}</span>
        </div>
      </div>
      <section className="relative overflow-hidden rounded-3xl theme-card-gradient text-white shadow-2xl" style={{ background: 'linear-gradient(to right, var(--card-from), var(--card-via), var(--card-to))' }}>
        <div className="relative px-4 pt-4 sm:px-8">
          <div className="flex items-center justify-between gap-3">
            <button onClick={onBack} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold text-white hover:bg-white/20">
              <ArrowLeft size={15} /> Maçlar
            </button>
            <div className="flex gap-2">
              <button className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold text-white hover:bg-white/20" onClick={() => onEdit(match)}>
                <Pencil size={14} /> Düzenle
              </button>
              <button className="flex items-center gap-1.5 rounded-full border border-red-400/40 bg-red-500/20 px-3 py-1.5 text-sm font-semibold text-red-200 hover:bg-red-500/30" onClick={() => onDelete(match)}>
                <Trash2 size={14} /> Sil
              </button>
            </div>
          </div>

          <p className="mt-3 border-b border-white/15 pb-2 text-center text-xs text-white/70">
            {match.date && (
              <>
                {new Date(`${match.date}T00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}
                <span className="mx-1">•</span>
              </>
            )}
            {custom ? 'Özgün Takım' : 'Rüya Takım'} <span className="mx-1">•</span> {match.week}. Hafta
          </p>
          {match.venue && <p className="mt-2 text-center text-xs text-white/60">{match.venue}</p>}

          <div ref={scoreRef} className="flex items-center justify-center gap-3 py-4 sm:gap-6">
            <div className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center sm:flex-row sm:justify-end sm:text-right">
              <div className="min-w-0 sm:order-1">
                <div className="truncate font-display text-2xl font-bold leading-none sm:text-4xl">{homeTitle}</div>
                {homeSub && <div className="mt-1 truncate text-xs text-white/60">{homeSub}</div>}
              </div>
              <div className="sm:order-2">{logo(homeTeam, homeTitle)}</div>
            </div>

            <div className="shrink-0 font-display text-4xl font-bold tabular-nums sm:text-5xl">
              {hs}-{as}
            </div>

            <div className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center sm:flex-row sm:justify-start sm:text-left">
              <div>{logo(awayTeam, awayTitle)}</div>
              <div className="min-w-0">
                <div className="truncate font-display text-2xl font-bold leading-none sm:text-4xl">{awayTitle}</div>
                {awaySub && <div className="mt-1 truncate text-xs text-white/60">{awaySub}</div>}
              </div>
            </div>
          </div>

          {match.events && match.events.length > 0 && <Events events={match.events} />}

          <p className="pb-4 text-center text-xs font-semibold text-cyan">
            {headline}
            
          </p>

          <div className="flex gap-1 border-t border-white/10" role="tablist">
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`border-b-[3px] px-4 py-3 text-base font-semibold transition-colors ${
                  tab === t.id ? 'border-cyan text-cyan' : 'border-transparent text-white hover:text-cyan'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="mt-6 space-y-6">
        {tab === 'stats' && (
          <>
            <Card title="Maç İstatistikleri">
              <div className="flex justify-between pb-2 pt-2">
                <Ring value={goalShare} label="Gol Payı (%)" />
                <Ring value={100 - goalShare} label="Gol Payı (%)" />
              </div>
              <div className="divide-y divide-white/10">
                <StatRow label="Atılan Gol" home={hs} away={as} />
                <StatRow label="Toplam Gol Farkı" home={Math.max(diff, 0)} away={Math.max(-diff, 0)} />
                <StatRow label="Bu Maçtan Alınan Puan" home={diff > 0 ? 3 : diff === 0 ? 1 : 0} away={diff < 0 ? 3 : diff === 0 ? 1 : 0} />
              </div>
            </Card>

            {hr && ar && (
              <Card title="Sezon Karşılaştırması">
                <div className="divide-y divide-white/10">
                  <StatRow label="Puan" home={hr.p} away={ar.p} />
                  <StatRow label="Galibiyet" home={hr.g} away={ar.g} />
                  <StatRow label="Atılan Gol" home={hr.ag} away={ar.ag} />
                  <StatRow label="Yenilen Gol" home={hr.yg} away={ar.yg} />
                  <StatRow label="Averaj" home={hr.av} away={ar.av} signed />
                </div>
                <div className="mt-4 grid grid-cols-3 items-center">
                  <FormBadges form={hr.form} />
                  <span className="text-center text-sm text-white/70">Son 5 Maç</span>
                  <div className="flex justify-end">
                    <FormBadges form={ar.form} />
                  </div>
                </div>
              </Card>
            )}
          </>
        )}

        {tab === 'lineups' && (
          <PitchLineups
            key={match.id}
            match={match}
            homeTitle={homeTitle}
            awayTitle={awayTitle}
            homeTeam={custom ? homeTeam : undefined}
            awayTeam={custom ? awayTeam : undefined}
          />
        )}

        {tab === 'h2h' && (
          <Card title="İkili Geçmişi">
            <div className="divide-y divide-white/10">
              <StatRow label="Galibiyet" home={h2h.aWins} away={h2h.bWins} />
              <StatRow label="Atılan Gol" home={h2h.aGoals} away={h2h.bGoals} />
            </div>
            <p className="mt-2 text-center text-sm text-white/70">Beraberlik: {h2h.draws}</p>
            <ul className="mt-5 divide-y divide-white/10 rounded-2xl border border-white/10">
              {h2hList.map((m) => {
                const mh = players.find((p) => p.id === m.homeId)?.name ?? '?'
                const ma = players.find((p) => p.id === m.awayId)?.name ?? '?'
                const r = resultFor(m, match.homeId)
                return (
                  <li key={m.id} className={`flex items-center gap-3 px-4 py-3 ${m.id === match.id ? 'bg-white/10' : ''}`}>
                    <span className="w-20 shrink-0 text-xs text-white/60">{m.week}. Hafta</span>
                    <span className="flex-1 truncate text-right font-semibold">{mh}</span>
                    <span className="font-display text-xl font-bold">
                      {m.homeScore}-{m.awayScore}
                    </span>
                    <span className="flex-1 truncate font-semibold">{ma}</span>
                    <span className="hidden w-6 text-center text-xs font-bold text-white/60 sm:block">{r}</span>
                  </li>
                )
              })}
            </ul>
          </Card>
        )}

        {tab === 'info' && (
          <Card title="Maç Bilgisi">
            <dl className="divide-y divide-white/10 text-sm">
              {[
                ['Mod', custom ? 'Özgün Takım' : 'Rüya Takım'],
                ['Hafta', `${match.week}. Hafta`],
                ['Tarih', match.date ? new Date(`${match.date}T00:00`).toLocaleDateString('tr-TR') : '-'],
                ['Stadyum', match.venue || '-'],
                ['Ev sahibi', `${homeName}${custom ? ` (${homeTitle})` : ''}`],
                ['Deplasman', `${awayName}${custom ? ` (${awayTitle})` : ''}`],
                ['Skor', `${hs} - ${as}`],
                ['Sonuç', headline],
                ['Not', match.note || '-'],
                ['Kayıt tarihi', new Date(match.createdAt).toLocaleString('tr-TR')],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-3">
                  <dt className="text-white/60">{k}</dt>
                  <dd className="text-right font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
        )}
      </div>
    </div>
  )
}
