import { Crown } from 'lucide-react'
import { useStore } from '../store'
import { computeStandings } from '../lib/stats'
import { FormBadges, PageHeader } from '../components/ui'

export default function Standings() {
  const { players, matches, mode } = useStore()
  const rows = computeStandings(players, matches)
  const hasMatches = matches.length > 0

  return (
    <>
      <PageHeader
        title="Puan Durumu"
        subtitle={`${mode === 'dream' ? 'Rüya Takım' : 'Özgün Takım'} ligi · galibiyet 3, beraberlik 1 puan`}
      />
      <div className="glass overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wider text-slate-500">
              <th className="px-3 py-3 text-center">#</th>
              <th className="px-3 py-3">Oyuncu</th>
              {['O', 'G', 'B', 'M', 'AG', 'YG', 'AV', 'P'].map((h) => (
                <th key={h} className="px-2 py-3 text-center">{h}</th>
              ))}
              <th className="px-3 py-3">Son 5 Maç</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const leader = i === 0 && hasMatches
              return (
                <tr key={r.player.id} className={`border-b border-slate-100 last:border-0 ${leader ? 'bg-amber-50' : ''}`}>
                  <td className="px-3 py-3 text-center font-display text-lg font-bold">{i + 1}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2 font-bold">
                      {leader && <Crown size={16} className="text-gold" aria-label="Lider" />}
                      {r.player.name}
                    </div>
                    {mode === 'dream' && r.player.dreamTeam && <div className="text-xs text-slate-400">{r.player.dreamTeam}</div>}
                  </td>
                  <td className="px-2 py-3 text-center font-display text-lg">{r.o}</td>
                  <td className="px-2 py-3 text-center font-display text-lg text-emerald">{r.g}</td>
                  <td className="px-2 py-3 text-center font-display text-lg text-gold">{r.b}</td>
                  <td className="px-2 py-3 text-center font-display text-lg text-red-600">{r.m}</td>
                  <td className="px-2 py-3 text-center font-display text-lg">{r.ag}</td>
                  <td className="px-2 py-3 text-center font-display text-lg">{r.yg}</td>
                  <td className="px-2 py-3 text-center font-display text-lg">{r.av > 0 ? `+${r.av}` : r.av}</td>
                  <td className="px-2 py-3 text-center font-display text-2xl font-bold text-emerald">{r.p}</td>
                  <td className="px-3 py-3"><FormBadges form={r.form} /></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
