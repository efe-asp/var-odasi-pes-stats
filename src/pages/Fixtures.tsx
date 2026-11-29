import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import FixtureCard from '../components/FixtureCard'
import MatchDetail from '../components/MatchDetail'
import { sortChrono } from '../lib/stats'
import { useStore } from '../store'
import { MAX_WEEK, type Match } from '../types'

interface Props {
  onAdd: (week?: number) => void
  onEdit: (m: Match) => void
  detail: Match | null
  setDetail: (m: Match | null) => void
}

export default function Fixtures({ onAdd, onEdit, detail, setDetail }: Props) {
  const { matches, deleteMatch } = useStore()
  const pillsRef = useRef<HTMLDivElement>(null)
  const [filter, setFilter] = useState<number | 'all'>('all')

  const list = sortChrono(matches).filter((m) => filter === 'all' || m.week === filter)
  const weeks = [...new Set(list.map((m) => m.week))]

  const remove = (m: Match) => {
    if (window.confirm('Bu maç silinsin mi?')) deleteMatch(m.id)
  }

  if (detail) {
    return (
      <div className="min-h-screen px-4 sm:px-6 py-8" style={{ background: 'var(--card-solid)' }}>
      <div className="mx-auto max-w-7xl">
      <MatchDetail
        match={detail}
        onBack={() => setDetail(null)}
        onEdit={(m) => {
          setDetail(null)
          onEdit(m)
        }}
        onDelete={(m) => {
          if (window.confirm('Bu maç silinsin mi?')) {
            deleteMatch(m.id)
            setDetail(null)
          }
        }}
      />
      </div>
      </div>
    )
  }

  const scrollPills = (dir: number) => pillsRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' })

  return (
    <>
      <section className="theme-card-gradient px-4 sm:px-6 pb-6 pt-8 text-white" style={{ background: 'linear-gradient(to right, var(--nav-from), var(--nav-via), var(--nav-to))' }}>
        <div className="mx-auto max-w-7xl">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <h1 className="font-display text-4xl font-bold sm:text-5xl">Maçlar & Fikstür</h1>
            <button
              className="flex items-center gap-2 rounded-full border border-white/40 px-6 py-3 font-semibold text-cyan transition-colors hover:border-cyan hover:bg-cyan hover:text-black"
              onClick={() => onAdd(filter === 'all' ? undefined : filter)}
            >
              Yeni Maç <Plus size={18} />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={() => scrollPills(-1)} aria-label="Sola kaydır" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
              <ChevronLeft size={18} />
            </button>
            <div ref={pillsRef} className="scrollbar-none flex flex-1 gap-2 overflow-x-auto" role="group" aria-label="Hafta filtresi">
              {(['all', ...Array.from({ length: MAX_WEEK }, (_, i) => i + 1)] as const).map((w) => {
                const active = filter === w
                return (
                  <button
                    key={w}
                    onClick={() => setFilter(w)}
                    aria-pressed={active}
                    className={`shrink-0 rounded-full border px-6 py-2.5 text-base transition-colors ${
                      active ? 'border-cyan text-cyan' : 'border-transparent bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    {w === 'all' ? 'Tümü' : `${w}. Hafta`}
                  </button>
                )
              })}
            </div>
            <button onClick={() => scrollPills(1)} aria-label="Sağa kaydır" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </section>

      <div className="min-h-[60vh] bg-[#f4f3f1] px-4 sm:px-6 py-8 text-[#0d1b2a]">
        <div className="mx-auto max-w-7xl">
          {list.length === 0 ? (
            <p className="py-16 text-center text-[#0d1b2a]/60">Bu filtrede maç yok.</p>
          ) : (
            <div className="space-y-8">
              {weeks.map((w) => (
                <section key={w}>
                  <div className="mb-3.5">
                    <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">{w}. Hafta</h2>
                    <p className="text-xs sm:text-sm font-medium text-slate-500">
                      Lig Aşaması • {list.filter((m) => m.week === w).length} Maç
                    </p>
                  </div>
                  <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3">
                    {list
                      .filter((m) => m.week === w)
                      .map((m) => (
                        <FixtureCard key={m.id} match={m} onEdit={onEdit} onDelete={remove} onOpen={setDetail} />
                      ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
