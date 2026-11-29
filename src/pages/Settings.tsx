import { Bot, CheckCircle2, Download, Eye, EyeOff, Pencil, Plus, RotateCcw, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { PageHeader } from '../components/ui'
import { useGeminiKey } from '../hooks/useGeminiKey'
import { useStore } from '../store'
import type { Player } from '../types'
import { applyTheme, getStoredThemeId, getThemeById, saveThemeId, THEMES } from '../hooks/useTheme'

export default function Settings() {
  const { players, addPlayer, updatePlayer, deletePlayer, exportJson, importJson, resetSeason } = useStore()
  const [editing, setEditing] = useState<Player | null>(null)
  const [activeThemeId, setActiveThemeId] = useState(getStoredThemeId())

  function pickTheme(id: string) {
    const t = getThemeById(id)
    applyTheme(t)
    saveThemeId(id)
    setActiveThemeId(id)
  }
  const [name, setName] = useState('')
  const [dream, setDream] = useState('')
  const [msg, setMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  // Gemini API key state
  const { key: savedKey, setKey, hasKey } = useGeminiKey()
  const [geminiKeyInput, setGeminiKeyInput] = useState(savedKey)
  const [showKey, setShowKey] = useState(false)
  const [apiMsg, setApiMsg] = useState('')

  const reset = () => {
    setEditing(null)
    setName('')
    setDream('')
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setMsg('Oyuncu adı gerekli.')
    if (editing) updatePlayer({ ...editing, name: name.trim(), dreamTeam: dream.trim() })
    else addPlayer(name, dream)
    setMsg('')
    reset()
  }

  const startEdit = (p: Player) => {
    setEditing(p)
    setName(p.name)
    setDream(p.dreamTeam)
  }

  const remove = (p: Player) => {
    if (players.length <= 2) return setMsg('En az 2 oyuncu kalmalı.')
    if (window.confirm(`${p.name} ve oynadığı tüm maçlar silinsin mi?`)) deletePlayer(p.id)
  }

  const doExport = () => {
    const blob = new Blob([exportJson()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `var-odasi-yedek-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const doImport = async (file: File | undefined) => {
    if (!file) return
    const ok = importJson(await file.text())
    setMsg(ok ? 'Yedek başarıyla yüklendi.' : 'Geçersiz yedek dosyası.')
    if (fileRef.current) fileRef.current.value = ''
  }

  const newSeason = () => {
    if (!window.confirm('Tüm maçlar silinip yeni sezona geçilsin mi? (Her iki mod da sıfırlanır) Önce yedek almayı unutma.')) return
    const keep = window.confirm('Oyuncular korunsun mu? (Tamam: koru, İptal: varsayılana dön)')
    resetSeason(keep)
    setMsg('Yeni sezon başladı.')
  }

  return (
    <>
      <PageHeader title="Ayarlar & Oyuncular" subtitle="Oyuncuları yönet, yedek al, sezonu sıfırla" />

      {/* ── Tema Seçici ── */}
      <section className="glass mb-6 p-5">
        <h2 className="mb-4 font-display text-2xl font-bold">🎨 Tema</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {THEMES.map((t) => (
            <button
              key={t.id}
              onClick={() => pickTheme(t.id)}
              className={`flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition-all ${
                activeThemeId === t.id
                  ? 'border-emerald bg-emerald/10'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <span
                className="h-8 w-8 shrink-0 rounded-full shadow"
                style={{ background: `linear-gradient(135deg, ${t.navFrom}, ${t.navVia})` }}
              />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">
                  {t.emoji} {t.label}
                </div>
              </div>
              {activeThemeId === t.id && (
                <span className="shrink-0 text-emerald font-bold">✓</span>
              )}
            </button>
          ))}
        </div>
      </section>

      {/* Gemini AI Settings */}
      <section className="glass mb-6 p-5 border-2 border-emerald/20 bg-gradient-to-r from-emerald/5 to-transparent">
        <div className="flex items-center gap-3 mb-4">
          <Bot size={22} className="text-emerald" />
          <h2 className="font-display text-2xl font-bold">Yapay Zeka Ayarları</h2>
          {hasKey && (
            <span className="ml-auto flex items-center gap-1.5 rounded-full bg-emerald/10 border border-emerald/30 px-3 py-1 text-xs font-bold text-emerald">
              <CheckCircle2 size={13} /> Yapay Zeka Aktif
            </span>
          )}
        </div>
        <p className="mb-3 text-sm text-slate-500">
          Google AI Studio'dan alınan API anahtarı ile SS okuma ve AI Koç özelliklerini kullanabilirsiniz.{' '}
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="text-emerald hover:underline"
          >
            Anahtar al →
          </a>
        </p>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              type={showKey ? 'text' : 'password'}
              className="field pr-10"
              placeholder="AIza... veya AQ..."
              value={geminiKeyInput}
              onChange={(e) => setGeminiKeyInput(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowKey((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label={showKey ? 'Gizle' : 'Göster'}
            >
              {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setKey(geminiKeyInput.trim())
              setApiMsg('Kaydedildi!')
              setTimeout(() => setApiMsg(''), 3000)
            }}
          >
            Kaydet
          </button>
          {hasKey && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setKey('')
                setGeminiKeyInput('')
                setApiMsg('Silindi.')
                setTimeout(() => setApiMsg(''), 3000)
              }}
            >
              Sil
            </button>
          )}
        </div>
        {apiMsg && <p className="mt-2 text-xs text-emerald font-semibold">{apiMsg}</p>}
      </section>

      <section className="glass mb-6 p-5">
        <h2 className="mb-4 font-display text-2xl font-bold">Oyuncular</h2>
        <form onSubmit={submit} className="mb-4 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <div>
            <label className="label" htmlFor="pn">Oyuncu Adı</label>
            <input id="pn" className="field" placeholder="Efe" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="pd">Rüya Takım Adı</label>
            <input id="pd" className="field" placeholder="Efe FC" value={dream} onChange={(e) => setDream(e.target.value)} />
          </div>
          <div className="flex items-end gap-2">
            <button type="submit" className="btn btn-primary"><Plus size={16} /> {editing ? 'Güncelle' : 'Ekle'}</button>
            {editing && <button type="button" className="btn btn-ghost" onClick={reset}>Vazgeç</button>}
          </div>
        </form>
        <ul className="divide-y divide-slate-200">
          {players.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-3">
              <div className="flex-1">
                <div className="font-bold">{p.name}</div>
                <div className="text-xs text-slate-400">{p.dreamTeam || 'Rüya takım tanımsız'}</div>
              </div>
              <button className="btn btn-ghost !p-2" onClick={() => startEdit(p)} aria-label={`${p.name} düzenle`}><Pencil size={14} /></button>
              <button className="btn btn-danger !p-2" onClick={() => remove(p)} aria-label={`${p.name} sil`}><Trash2 size={14} /></button>
            </li>
          ))}
        </ul>
      </section>

      <section className="glass p-5">
        <h2 className="mb-4 font-display text-2xl font-bold">Veri</h2>
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-ghost" onClick={doExport}><Download size={16} /> JSON Dışa Aktar</button>
          <button className="btn btn-ghost" onClick={() => fileRef.current?.click()}><Upload size={16} /> JSON İçe Aktar</button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => doImport(e.target.files?.[0])} />
          <button className="btn btn-danger" onClick={newSeason}><RotateCcw size={16} /> Yeni Sezon</button>
        </div>
        {msg && <p className="mt-3 text-sm font-semibold text-emerald">{msg}</p>}
      </section>
    </>
  )
}
