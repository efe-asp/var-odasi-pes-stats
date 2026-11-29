import { Flame, Goal, Scale, Swords, Trophy, Zap } from 'lucide-react'
import { useState, type ComponentType, type ReactNode } from 'react'
import { PageHeader, TeamLogo } from '../components/ui'
import { biggestWin, computeStandings, headToHead, longestWinStreak, teamWins } from '../lib/stats'
import { useStore } from '../store'

function Card({ icon: Icon, title, color, children }: { icon: ComponentType<{ size?: number }>; title: string; color: string; children: ReactNode }) {
  return (
    <div className="glass p-5">
      <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
        <span className={color}><Icon size={16} /></span>
        {title}
      </div>
      {children}
    </div>
  )
}

export default function Stats() {
  const { players, teams, matches, mode } = useStore()
  const rows = computeStandings(players, matches)
  const [a, setA] = useState(players[0]?.id ?? '')
  const [b, setB] = useState(players[1]?.id ?? '')

  const empty = matches.length === 0
  const scorer = [...rows].sort((x, y) => y.ag - x.ag)[0]
  const bestAv = [...rows].sort((x, y) => y.av - x.av)[0]
  const big = biggestWin(matches)
  const streaks = players.map((p) => ({ p, n: longestWinStreak(p.id, matches) })).sort((x, y) => y.n - x.n)[0]
  const tw = teamWins(teams, matches).slice(0, 5)
  const h2h = headToHead(a, b, matches)
  const name = (id: string) => players.find((p) => p.id === id)?.name ?? '?'

  const BigNum = ({ children }: { children: ReactNode }) => <div className="font-display text-4xl font-bold">{children}</div>

  return (
    <>
      <PageHeader title="İstatistikler" subtitle={`${mode === 'dream' ? 'Rüya Takım' : 'Özgün Takım'} modu için rekabet analizi`} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card icon={Goal} title="En Çok Gol Atan" color="text-emerald">
          {empty || !scorer ? <p className="text-slate-500">Veri yok</p> : (
            <>
              <BigNum>{scorer.player.name}</BigNum>
              <p className="text-sm text-slate-400">{scorer.ag} gol · {scorer.o} maç</p>
            </>
          )}
        </Card>
        <Card icon={Scale} title="En İyi Averaj" color="text-gold">
          {empty || !bestAv ? <p className="text-slate-500">Veri yok</p> : (
            <>
              <BigNum>{bestAv.player.name}</BigNum>
              <p className="text-sm text-slate-400">{bestAv.av > 0 ? `+${bestAv.av}` : bestAv.av} averaj</p>
            </>
          )}
        </Card>
        <Card icon={Flame} title="Galibiyet Serisi" color="text-rose-400">
          {empty || !streaks || streaks.n === 0 ? <p className="text-slate-500">Veri yok</p> : (
            <>
              <BigNum>{streaks.p.name}</BigNum>
              <p className="text-sm text-slate-400">üst üste {streaks.n} galibiyet</p>
            </>
          )}
        </Card>
        <Card icon={Zap} title="En Farklı Galibiyet" color="text-emerald">
          {!big ? <p className="text-slate-500">Veri yok</p> : (
            <>
              <BigNum>{big.homeScore} - {big.awayScore}</BigNum>
              <p className="text-sm text-slate-400">
                {name(big.homeId)} vs {name(big.awayId)} · {big.week}. Hafta
              </p>
            </>
          )}
        </Card>

        {mode === 'custom' && (
          <div className="sm:col-span-2">
            <Card icon={Trophy} title="En Çok Kazandıran Takımlar" color="text-gold">
              {tw.length === 0 ? <p className="text-slate-500">Veri yok</p> : (
                <ul className="space-y-2">
                  {tw.map((t, i) => (
                    <li key={t.team.id} className="flex items-center gap-3">
                      <span className="w-5 font-display text-lg text-slate-500">{i + 1}</span>
                      <TeamLogo src={t.team.logo} name={t.team.name} size={40} teamId={t.team.id} />
                      <span className="flex-1 font-bold">{t.team.name}</span>
                      <span className="text-sm text-slate-400">{t.played} maç</span>
                      <span className="font-display text-xl font-bold text-emerald">{t.wins} G</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        )}
      </div>

      <section className="glass mt-6 p-5">
        <h2 className="mb-4 flex items-center gap-2 font-display text-2xl font-bold">
          <Swords size={20} className="text-gold" /> Kafa Kafaya
        </h2>
        <div className="mb-5 grid grid-cols-2 gap-3 sm:max-w-md">
          <select aria-label="Birinci oyuncu" className="field" value={a} onChange={(e) => setA(e.target.value)}>
            {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select aria-label="İkinci oyuncu" className="field" value={b} onChange={(e) => setB(e.target.value)}>
            {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        {a === b ? (
          <p className="text-sm text-slate-400">Karşılaştırmak için iki farklı oyuncu seç.</p>
        ) : (
          <div className="grid grid-cols-3 items-center gap-2 text-center">
            <div>
              <div className="truncate font-bold">{name(a)}</div>
              <div className="font-display text-5xl font-bold text-emerald">{h2h.aWins}</div>
              <div className="text-xs text-slate-400">{h2h.aGoals} gol</div>
            </div>
            <div>
              <div className="text-xs text-slate-400">{h2h.total} maç</div>
              <div className="font-display text-4xl font-bold text-gold">{h2h.draws}</div>
              <div className="text-xs text-slate-400">beraberlik</div>
            </div>
            <div>
              <div className="truncate font-bold">{name(b)}</div>
              <div className="font-display text-5xl font-bold text-emerald">{h2h.bWins}</div>
              <div className="text-xs text-slate-400">{h2h.bGoals} gol</div>
            </div>
          </div>
        )}
      </section>
    </>
  )
}
