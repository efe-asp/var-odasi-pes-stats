import { ArrowLeft } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { FormBadges, TeamLogo } from '../components/ui'
import { teamSummary, type TeamMatch } from '../lib/teamStats'
import { useNav } from '../nav'
import { useStore } from '../store'

type TeamTab = 'overview' | 'matches' | 'stats'

const resultLabel = { G: 'Galibiyet', B: 'Beraberlik', M: 'Mağlubiyet' } as const

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-white/10 theme-card-gradient p-5 text-white shadow-xl sm:p-8" style={{ background: 'linear-gradient(to right, var(--card-from), var(--card-via), var(--card-to))' }}>
      <h2 className="mb-5 font-display text-3xl font-bold">{title}</h2>
      {children}
    </section>
  )
}

function Tile({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
      <div className="text-xs font-semibold uppercase tracking-wider text-white/60">{label}</div>
      <div className="mt-1 font-display text-4xl font-bold">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-white/50">{hint}</div>}
    </div>
  )
}

function Split({ label, a, b, aLabel, bLabel }: { label: string; a: number; b: number; aLabel: string; bLabel: string }) {
  const total = a + b
  const pct = total === 0 ? 50 : (a / total) * 100
  return (
    <div className="py-3">
      <div className="mb-2 flex items-end justify-between">
        <span className="font-display text-2xl font-bold">{a}</span>
        <span className="text-sm text-white/70">{label}</span>
        <span className="font-display text-2xl font-bold">{b}</span>
      </div>
      <div className="flex h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="bg-[#2f5bff]" style={{ width: `${pct}%` }} />
        <div className="bg-cyan" style={{ width: `${100 - pct}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-xs text-white/50">
        <span>{aLabel}</span>
        <span>{bLabel}</span>
      </div>
    </div>
  )
}

export default function TeamDetail({ teamId, onBack }: { teamId: string; onBack: () => void }) {
  const { teams, players, matches } = useStore()
  const nav = useNav()
  const [tab, setTab] = useState<TeamTab>('overview')
  const team = teams.find((t) => t.id === teamId)
  const s = teamSummary(teamId, matches, players)

  if (!team) {
    return (
      <div className="glass p-8 text-center">
        <p className="mb-4 text-sm text-slate-400">Bu takım silinmiş.</p>
        <button className="btn btn-primary" onClick={onBack}>Geri dön</button>
      </div>
    )
  }

  const teamName = (id?: string) => teams.find((t) => t.id === id)?.name ?? 'Silinmiş takım'

  const matchCard = ({ match, home, gf, ga, opponentTeamId, result }: TeamMatch) => {
    const opp = teams.find((t) => t.id === opponentTeamId)
    const rows = [
      { team, score: gf, me: true },
      { team: opp, score: ga, me: false },
    ]
    const ordered = home ? rows : [...rows].reverse()
    const tone = result === 'G' ? 'bg-emerald-500' : result === 'M' ? 'bg-[#e5484d]' : 'bg-gold'
    return (
      <button
        key={match.id}
        onClick={() => nav?.openMatch(match.id)}
        className="w-full rounded-2xl border border-white/10 bg-white/5 p-4 text-left transition-colors hover:border-cyan/60 hover:bg-white/10"
      >
        <div className="mb-3 flex items-center justify-between text-xs text-white/60">
          <span>
            {match.date ? new Date(`${match.date}T00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) + ' • ' : ''}
            {match.week}. Hafta
          </span>
          <span className="flex items-center gap-1.5">
            {resultLabel[result]}
            <span className={`h-2.5 w-2.5 rounded-full ${tone}`} />
          </span>
        </div>
        <div className="space-y-2">
          {ordered.map((r, i) => (
            <div key={i} className="flex items-center gap-3">
              <TeamLogo src={r.team?.logo} name={r.team?.name} size={32} />
              <span className={`flex-1 truncate ${r.me ? 'font-bold' : ''}`}>{r.team?.name ?? 'Silinmiş takım'}</span>
              <span className="font-display text-xl font-bold">{r.score}</span>
            </div>
          ))}
        </div>
      </button>
    )
  }

  const tabs: { id: TeamTab; label: string }[] = [
    { id: 'overview', label: 'Genel Bakış' },
    { id: 'matches', label: 'Maçlar' },
    { id: 'stats', label: 'İstatistikler' },
  ]

  const latest = [...s.list].reverse()

  return (
    <div>
      <section className="relative overflow-hidden rounded-3xl theme-card-gradient text-white shadow-2xl" style={{ background: 'linear-gradient(to right, var(--card-from), var(--card-via), var(--card-to))' }}>
        {/* UEFA Champions League Official Header Background */}
        <img
          src="https://img.uefa.com/imgml/uefacom/ucl/2024/team-header-mobile.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 h-[200%] w-[620px] max-w-[65%] object-cover object-right-top sm:w-[760px] [mask-image:linear-gradient(to_right,transparent_0%,black_30%)]"
        />

        <div className="relative px-4 pt-5 sm:px-8">
          <button onClick={onBack} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold text-white hover:bg-white/20">
            <ArrowLeft size={15} /> Geri
          </button>
          <div className="flex flex-wrap items-center gap-6 py-8">
            <TeamLogo src={team.logo} name={team.name} size={112} />
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-4xl font-bold leading-none text-white sm:text-6xl">{team.name}</h1>
              <p className="mt-2 text-sm text-white/70">
                {s.played} maç • {s.points} puan • {s.wins}G {s.draws}B {s.losses}M
                {team.stadium && (
                  <>
                    <span className="mx-2 opacity-50">•</span>
                    <span>🏟️ {team.stadium}</span>
                  </>
                )}
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-[#000d4d]/60 px-4 py-3 text-white backdrop-blur-md">
              <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-white/70">Form Rehberi</div>
              <FormBadges form={s.form} />
            </div>
          </div>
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
        {tab === 'overview' && (
          <>
            <Card title="Maçlar">
              {latest.length === 0 ? (
                <p className="text-sm text-white/60">Bu takımla henüz maç oynanmadı.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{latest.slice(0, 6).map(matchCard)}</div>
              )}
            </Card>
            <Card title="Öne Çıkanlar">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Tile label="Galibiyet Oranı" value={`%${s.winRate}`} />
                <Tile label="Atılan Gol" value={s.gf} hint={`Maç başı ${s.avgGoals}`} />
                <Tile label="Averaj" value={s.gd > 0 ? `+${s.gd}` : s.gd} />
                <Tile label="Gol Yemeden" value={s.cleanSheets} hint="maç" />
              </div>
            </Card>
          </>
        )}

        {tab === 'matches' && (
          <Card title="Tüm Maçlar">
            {latest.length === 0 ? (
              <p className="text-sm text-white/60">Bu takımla henüz maç oynanmadı.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{latest.map(matchCard)}</div>
            )}
          </Card>
        )}

        {tab === 'stats' && (
          <>
            <Card title="Sezon Özeti">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Tile label="Oynanan" value={s.played} />
                <Tile label="Puan" value={s.points} />
                <Tile label="Galibiyet Oranı" value={`%${s.winRate}`} />
                <Tile label="En Uzun Galibiyet Serisi" value={s.bestStreak} />
                <Tile label="Atılan Gol" value={s.gf} />
                <Tile label="Yenilen Gol" value={s.ga} />
                <Tile label="Gol Yemeden" value={s.cleanSheets} />
                <Tile label="Kırmızı Kart" value={s.reds} />
              </div>
              {s.biggest && (
                <p className="mt-4 text-sm text-white/70">
                  En büyük galibiyet: <span className="font-bold text-white">{s.biggest.gf}-{s.biggest.ga}</span> ({teamName(s.biggest.opponentTeamId)}, {s.biggest.match.week}. Hafta)
                </p>
              )}
            </Card>

            <Card title="Ev / Deplasman">
              <div className="divide-y divide-white/10">
                <Split label="Oynanan Maç" a={s.home.played} b={s.away.played} aLabel="Ev" bLabel="Deplasman" />
                <Split label="Galibiyet" a={s.home.wins} b={s.away.wins} aLabel="Ev" bLabel="Deplasman" />
                <Split label="Atılan Gol" a={s.home.gf} b={s.away.gf} aLabel="Ev" bLabel="Deplasman" />
                <Split label="Yenilen Gol" a={s.home.ga} b={s.away.ga} aLabel="Ev" bLabel="Deplasman" />
              </div>
            </Card>

            <div className="grid gap-6 md:grid-cols-2">
              <Card title="Gol Krallığı">
                {s.topScorers.length === 0 ? (
                  <p className="text-sm text-white/60">Maçlara gol atan girilmemiş.</p>
                ) : (
                  <ul className="divide-y divide-white/10">
                    {s.topScorers.map((t, i) => (
                      <li key={t.name} className="flex items-center gap-3 py-2.5">
                        <span className="w-5 font-display text-lg text-white/50">{i + 1}</span>
                        <span className="flex-1 font-semibold">{t.name}</span>
                        <span className="font-display text-2xl font-bold text-cyan">{t.count}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
              <Card title="Takımı Kullananlar">
                {s.managers.length === 0 ? (
                  <p className="text-sm text-white/60">Henüz maç yok.</p>
                ) : (
                  <ul className="divide-y divide-white/10">
                    {s.managers.map((t) => (
                      <li key={t.name} className="flex items-center gap-3 py-2.5">
                        <span className="flex-1 font-semibold">{t.name}</span>
                        <span className="text-sm text-white/60">{t.count} maç</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
