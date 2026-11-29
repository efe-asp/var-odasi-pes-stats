import { BarChart3, Bot, Check, ChevronDown, LayoutDashboard, Radio, Settings, Shield, Table2, CalendarDays } from 'lucide-react'
import { useEffect, useRef, useState, type ComponentType } from 'react'
import { useStore } from '../store'
import type { Mode, Tab } from '../types'
import ModeLogo, { modeInfo } from './ModeLogo'

const tabs: { id: Tab; label: string; icon: ComponentType<{ size?: number }> }[] = [
  { id: 'dashboard', label: 'Genel Bakış', icon: LayoutDashboard },
  { id: 'fixtures', label: 'Maçlar', icon: CalendarDays },
  { id: 'standings', label: 'Puan Durumu', icon: Table2 },
  { id: 'teams', label: 'Takımlar', icon: Shield },
  { id: 'stats', label: 'İstatistikler', icon: BarChart3 },
  { id: 'settings', label: 'Ayarlar', icon: Settings },
]

function ModeMenu() {
  const { mode, setMode } = useStore()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex items-center gap-2 text-sm font-bold tracking-tight text-white"
      >
        VAR ODASI<span className="text-cyan">.</span>
        <span className="text-xs font-semibold text-white/70">{modeInfo[mode].label}</span>
        <ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label="Lig seç"
          className="absolute left-0 top-full z-50 mt-1 w-64 overflow-hidden rounded-xl border border-white/10 bg-[#0b1650] shadow-2xl"
        >
          {(Object.keys(modeInfo) as Mode[]).map((m) => (
            <li key={m}>
              <button
                role="option"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m)
                  setOpen(false)
                }}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-white/10"
              >
                <ModeLogo mode={m} size={36} />
                <span className="flex-1">
                  <span className="block text-sm font-bold">{modeInfo[m].label}</span>
                  <span className="block text-xs text-white/60">{modeInfo[m].sub}</span>
                </span>
                {mode === m && <Check size={16} className="text-cyan" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function Navbar({ tab, onTab, onAiCoach }: { tab: Tab; onTab: (t: Tab) => void; onAiCoach: () => void }) {
  const { mode } = useStore()

  return (
    <header className="sticky top-[-32px] z-40">
      <div style={{ background: 'var(--nav-black)' }}>
        <div className="mx-auto flex h-8 max-w-7xl items-center justify-between px-4 sm:px-6">
          <ModeMenu />
          <span className="hidden text-[11px] font-semibold uppercase tracking-widest text-white/50 sm:block">PES / eFootball Arkadaş Ligi</span>
        </div>
      </div>
      <div style={{ background: 'linear-gradient(to right, var(--nav-from), var(--nav-via), var(--nav-to))' }} className="shadow-lg shadow-black/30">
        <div className="mx-auto flex max-w-7xl h-16 items-center gap-4 px-4 sm:px-6">
          <button onClick={() => onTab('dashboard')} aria-label="Genel Bakış" className="shrink-0">
            <ModeLogo mode={mode} size={48} />
          </button>
          <nav className="scrollbar-none flex flex-1 items-center gap-1 overflow-x-auto" aria-label="Sayfalar">
            {tabs.map((t) => {
              const active = tab === t.id
              return (
                <button
                  key={t.id}
                  onClick={() => onTab(t.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                    active ? 'bg-cyan text-[#06124a]' : 'text-white hover:bg-white/10'
                  }`}
                >
                  {t.label}
                </button>
              )
            })}
            {/* Canlı Maç — özel kırmızı buton */}
            <button
              onClick={() => onTab('live')}
              aria-current={tab === 'live' ? 'page' : undefined}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                tab === 'live'
                  ? 'bg-red-500 text-white'
                  : 'border border-red-400/50 text-red-300 hover:bg-red-500/10'
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-red-400 animate-pulse" />
              Canlı Maç
            </button>
          </nav>
          <button
            onClick={onAiCoach}
            className="ml-2 flex shrink-0 items-center gap-1.5 rounded-full border border-cyan/40 px-3.5 py-1.5 text-sm font-semibold text-cyan hover:bg-cyan/10 transition-colors"
            aria-label="AI Koç Paneli"
          >
            <Bot size={15} /> AI Koç
          </button>
        </div>
      </div>
    </header>
  )
}
