import { Crown, Plus } from 'lucide-react'
import MatchCard from '../components/MatchCard'
import { Empty, PageHeader } from '../components/ui'
import { computeStandings, sortChrono } from '../lib/stats'
import { useStore } from '../store'
import { MAX_WEEK, type Tab } from '../types'

export default function Dashboard({ onAdd, onTab }: { onAdd: () => void; onTab: (t: Tab) => void }) {
  const { players, matches, mode } = useStore()
  const rows = computeStandings(players, matches)
  const week = matches.reduce((mx, m) => Math.max(mx, m.week), 0)
  const recent = sortChrono(matches).slice(-3).reverse()
  const pct = Math.min(100, (week / MAX_WEEK) * 100)

  return (
    <>
      <PageHeader
        title="Genel Bakış"
        subtitle={mode === 'dream' ? 'Rüya Takım sezonu' : 'Özgün Takım sezonu'}
        action={
          <button className="btn btn-primary" onClick={onAdd}>
            <Plus size={16} /> Maç Gir
          </button>
        }
      />

      <section className="glass mb-6 p-5">
        <div className="mb-3 flex items-end justify-between">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Sezon İlerlemesi</div>
          <div className="font-display text-3xl font-bold">
            Hafta {week} <span className="text-slate-500">/ {MAX_WEEK}</span>
          </div>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={week} aria-valuemin={0} aria-valuemax={MAX_WEEK}>
          <div className="h-full rounded-full bg-emerald transition-all" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-2 text-xs text-slate-400">{matches.length} maç oynandı</div>
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="lg:col-span-3">
          <h2 className="mb-3 font-display text-2xl font-bold">Son Maçlar</h2>
          {recent.length === 0 ? (
            <Empty>Henüz maç yok. İlk maçı gir!</Empty>
          ) : (
            <div className="space-y-3">
              {recent.map((m) => (
                <MatchCard key={m.id} match={m} />
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold">Liderlik</h2>
            <button className="text-xs font-semibold text-emerald hover:underline" onClick={() => onTab('standings')}>
              Tüm tablo
            </button>
          </div>
          <div className="glass divide-y divide-slate-200">
            {rows.slice(0, 5).map((r, i) => (
              <div key={r.player.id} className={`flex items-center gap-3 px-4 py-3 ${i === 0 && matches.length > 0 ? 'bg-gold/10' : ''}`}>
                <span className="w-6 text-center font-display text-xl font-bold text-slate-400">{i + 1}</span>
                <span className="flex flex-1 items-center gap-2 font-bold">
                  {i === 0 && matches.length > 0 && <Crown size={15} className="text-gold" />}
                  {r.player.name}
                </span>
                <span className="text-xs text-slate-400">{r.o} maç · AV {r.av > 0 ? `+${r.av}` : r.av}</span>
                <span className="w-10 text-right font-display text-2xl font-bold text-emerald">{r.p}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  )
}
