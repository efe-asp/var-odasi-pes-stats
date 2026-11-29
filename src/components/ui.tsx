import { useState, type ReactNode } from 'react'
import { Shield, X } from 'lucide-react'
import type { Result } from '../lib/stats'
import { useNav } from '../nav'

export function TeamLogo({ src, name, size = 40, teamId }: { src?: string; name?: string; size?: number; teamId?: string }) {
  const nav = useNav()
  const logo = <LogoInner key={src ?? ''} src={src} name={name} size={size} />
  if (!teamId || !nav) return logo
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        nav.openTeam(teamId)
      }}
      aria-label={`${name ?? 'Takım'} sayfasını aç`}
      title={name}
      className="shrink-0 cursor-pointer rounded-xl transition-transform hover:scale-110"
    >
      {logo}
    </button>
  )
}

function LogoInner({ src, name, size }: { src?: string; name?: string; size: number }) {
  const [broken, setBroken] = useState(false)
  const box = { width: size, height: size }
  if (!src || broken) {
    return (
      <div
        style={box}
        className="flex shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-500"
        title={name}
      >
        <Shield size={size * 0.55} />
      </div>
    )
  }
  return (
    <img
      src={src}
      alt={name ? `${name} logosu` : 'Takım logosu'}
      style={box}
      className="shrink-0 object-contain"
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
    />
  )
}

const formStyle: Record<Result, string> = {
  G: 'bg-sky-50 text-sky-700 border-sky-200',
  B: 'bg-amber-50 text-amber-700 border-amber-200',
  M: 'bg-red-50 text-red-600 border-red-200',
}

export function FormBadges({ form }: { form: Result[] }) {
  if (form.length === 0) return <span className="text-xs text-slate-500">-</span>
  return (
    <div className="flex gap-1">
      {form.map((r, i) => (
        <span
          key={i}
          className={`flex h-6 w-6 items-center justify-center rounded-md border font-display text-sm font-bold ${formStyle[r]}`}
        >
          {r}
        </span>
      ))}
    </div>
  )
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-wide sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="glass p-8 text-center text-sm text-slate-400">{children}</div>
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold">{title}</h2>
          <button className="btn btn-ghost !p-2" onClick={onClose} aria-label="Kapat">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
