import { Check, Download, Loader2, MapPin, Pencil, Plus, Shirt, Star, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { PageHeader, TeamLogo } from '../components/ui'
import { buildDefaultSquadForTeam, POSITIONS, posShort, sortByPosition } from '../lib/lineups'
import { getSquad } from '../data/squads'
import { uid, useStore } from '../store'
import type { Position, SquadPlayer, Team } from '../types'
import PhotoCropModal from '../components/PhotoCropModal'

// ── Squad Player Editor Modal ──────────────────────────────────────────────
function SquadModal({
  team,
  onClose,
}: {
  team: Team
  onClose: () => void
}) {
  const { updateTeamSquad } = useStore()
  const [squad, setSquad] = useState<SquadPlayer[]>(() => team.squad ?? [])

  // Add/edit form
  const [editingId, setEditingId] = useState<string | null>(null)
  const [pName, setPName] = useState('')
  const [pNumber, setPNumber] = useState('')
  const [pPos, setPPos] = useState<Position>('CM')
  const [pPhoto, setPPhoto] = useState('')
  const [pStarter, setPStarter] = useState(true)
  const [msg, setMsg] = useState('')

  // Photo crop modal
  const [cropSrc, setCropSrc] = useState<string | null>(null)
  const [cropTarget, setCropTarget] = useState<'form' | string>('form') // 'form' or player id

  const [loadingPreset, setLoadingPreset] = useState(false)
  const hasPreset = getSquad(team.name).length > 0
  const startersCount = squad.filter((p) => p.starter ?? false).length

  function resetForm() {
    setEditingId(null)
    setPName('')
    setPNumber('')
    setPPos('CM')
    setPPhoto('')
    setPStarter(startersCount < 11)
    setMsg('')
  }

  function startEdit(p: SquadPlayer) {
    setEditingId(p.id)
    setPName(p.name)
    setPNumber(String(p.number))
    setPPos(p.position)
    setPPhoto(p.photo ?? '')
    setPStarter(p.starter ?? true)
  }

  function savePlayer(e: React.FormEvent) {
    e.preventDefault()
    if (!pName.trim()) return setMsg('İsim gerekli')
    const num = parseInt(pNumber, 10)
    if (isNaN(num) || num < 1 || num > 99) return setMsg('1-99 arası bir numara girin')

    if (editingId) {
      setSquad((s) =>
        s.map((p) =>
          p.id === editingId
            ? { id: editingId, name: pName.trim(), number: num, position: pPos, photo: pPhoto.trim() || undefined, starter: pStarter }
            : p
        )
      )
    } else {
      const newP: SquadPlayer = {
        id: uid(),
        name: pName.trim(),
        number: num,
        position: pPos,
        photo: pPhoto.trim() || undefined,
        starter: pStarter,
      }
      setSquad((s) => [...s, newP])
    }
    resetForm()
  }

  function toggleStarter(id: string) {
    setSquad((s) => s.map((p) => (p.id === id ? { ...p, starter: !(p.starter ?? true) } : p)))
  }

  function changePos(id: string, pos: Position) {
    setSquad((s) => s.map((p) => (p.id === id ? { ...p, position: pos } : p)))
  }

  function changeNumber(id: string, raw: string) {
    const num = parseInt(raw, 10)
    if (isNaN(num) || num < 1 || num > 99) return
    setSquad((s) => s.map((p) => (p.id === id ? { ...p, number: num } : p)))
  }

  function removePlayer(id: string) {
    setSquad((s) => s.filter((p) => p.id !== id))
  }

  async function loadPreset() {
    if (squad.length > 0 && !window.confirm('Mevcut kadronun üzerine klasördeki / hazır kadro yüklensin mi?')) return
    setLoadingPreset(true)
    setMsg('')
    try {
      const res = await fetch(`/api/team-folder-squad?name=${encodeURIComponent(team.name)}`)
      if (res.ok) {
        const data = (await res.json()) as { found: boolean; players: { name: string; photo: string }[] }
        if (data.found && data.players.length > 0) {
          const existingByName = new Map(squad.map((p) => [p.name.toLowerCase(), p]))
          const nextSquad: SquadPlayer[] = data.players.map((fp, idx) => {
            const prev = existingByName.get(fp.name.toLowerCase())
            if (prev) {
              return { ...prev, photo: fp.photo }
            }
            return {
              id: uid(),
              name: fp.name,
              number: idx + 1,
              position: idx === 0 ? 'GK' : 'CM',
              photo: fp.photo,
              starter: idx < 11,
            }
          })
          setSquad(nextSquad)
          return
        }
      }
    } catch {
      // fallback below
    } finally {
      setLoadingPreset(false)
    }

    const fallback = buildDefaultSquadForTeam(team.name, uid)
    if (fallback.length > 0) {
      setSquad(fallback)
    } else {
      setMsg(`takımlar/${team.name} klasöründe veya hazır listede oyuncu bulunamadı.`)
    }
  }

  function save() {
    updateTeamSquad(team.id, squad)
    onClose()
  }

  function openCrop(src: string, target: 'form' | string) {
    if (!src.trim()) return
    setCropSrc(src.trim())
    setCropTarget(target)
  }

  function handleCropConfirm(dataUrl: string) {
    if (cropTarget === 'form') {
      setPPhoto(dataUrl)
    } else {
      setSquad((s) => s.map((p) => (p.id === cropTarget ? { ...p, photo: dataUrl } : p)))
    }
    setCropSrc(null)
  }

  const ordered = sortByPosition(squad)

  return (
    <>
    {cropSrc && (
      <PhotoCropModal
        src={cropSrc}
        onConfirm={handleCropConfirm}
        onClose={() => setCropSrc(null)}
      />
    )}
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 p-4" onClick={onClose}>
      <div
        className="mx-auto mt-6 w-full max-w-4xl rounded-3xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <TeamLogo src={team.logo} name={team.name} size={40} />
          <div className="flex-1">
            <h2 className="font-display text-2xl font-bold">{team.name} — Kadro</h2>
            <p className="text-xs text-slate-500">
              İlk 11: <strong className={startersCount === 11 ? 'text-emerald' : 'text-amber-600'}>{startersCount}</strong> • Toplam: {squad.length} oyuncu
            </p>
          </div>
          <button type="button" onClick={loadPreset} disabled={loadingPreset} className="btn btn-ghost text-xs">
            {loadingPreset ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            Hazır Kadroyu Yükle
          </button>
          <button onClick={onClose} className="rounded-full p-1.5 hover:bg-slate-100"><X size={18} /></button>
        </div>

        {/* Add / Edit player form */}
        <form onSubmit={savePlayer} className="mb-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {editingId ? '✏️ Oyuncu Düzenle' : '➕ Yeni Oyuncu Ekle'}
            </p>
            <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={pStarter}
                onChange={(e) => setPStarter(e.target.checked)}
                className="h-4 w-4 accent-emerald"
              />
              İlk 11 (Sahada)
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[80px_1.2fr_140px_1.4fr]">
            {/* Number */}
            <div>
              <label className="label">Numara</label>
              <input
                className="field"
                type="number"
                min={1} max={99}
                placeholder="10"
                value={pNumber}
                onChange={(e) => setPNumber(e.target.value)}
              />
            </div>
            {/* Name */}
            <div>
              <label className="label">İsim</label>
              <input
                className="field"
                placeholder="Erling Haaland"
                value={pName}
                onChange={(e) => setPName(e.target.value)}
              />
            </div>
            {/* Position */}
            <div>
              <label className="label">Mevki</label>
              <select
                className="field"
                value={pPos}
                onChange={(e) => setPPos(e.target.value as Position)}
              >
                {POSITIONS.map((p) => (
                  <option key={p.value} value={p.value}>{p.label} — {p.tr}</option>
                ))}
              </select>
            </div>
            {/* Photo URL + preview */}
            <div>
              <label className="label">Fotoğraf URL</label>
              <div className="flex items-center gap-2">
                {pPhoto.trim() ? (
                  <button
                    type="button"
                    title="Kırp / Yüzü ayarla"
                    onClick={() => openCrop(pPhoto, 'form')}
                    className="shrink-0"
                  >
                    <img
                      src={pPhoto.trim()}
                      alt=""
                      className="h-9 w-9 rounded-full border-2 border-cyan object-cover object-top bg-white hover:opacity-80 transition-opacity cursor-pointer"
                      onError={(e) => { (e.target as HTMLImageElement).style.opacity = '0.2' }}
                    />
                  </button>
                ) : null}
                <input
                  className="field"
                  placeholder="https://..."
                  value={pPhoto}
                  onChange={(e) => setPPhoto(e.target.value)}
                />
              </div>
              {pPhoto.trim() && (
                <p className="mt-1 text-[11px] text-slate-400">↑ Resme tıklayarak yüzü daire içine ayarlayabilirsin</p>
              )}
            </div>
          </div>
          {msg && <p className="mt-2 text-xs text-rose-500">{msg}</p>}
          <div className="mt-3 flex gap-2">
            <button type="submit" className="btn btn-primary">
              <Check size={15} /> {editingId ? 'Güncelle' : 'Ekle'}
            </button>
            {editingId && (
              <button type="button" className="btn btn-ghost" onClick={resetForm}>
                Vazgeç
              </button>
            )}
          </div>
        </form>

        {/* Player list */}
        <div className="max-h-80 overflow-y-auto rounded-2xl border border-slate-200">
          {ordered.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-400">
              Henüz oyuncu eklenmedi. Yukarıdan oyuncu ekleyin{hasPreset ? ' veya "Hazır Kadroyu Yükle" butonunu kullanın' : ''}.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-3 py-2 text-center w-12">11</th>
                  <th className="px-3 py-2 text-center w-10">#</th>
                  <th className="px-3 py-2 text-left">Oyuncu</th>
                  <th className="px-3 py-2 text-center">Mevki</th>
                  <th className="px-3 py-2 text-left">Fotoğraf URL</th>
                  <th className="px-3 py-2 w-20"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ordered.map((p) => {
                  const isStarter = p.starter ?? true
                  return (
                    <tr key={p.id} className={`hover:bg-slate-50 ${!isStarter ? 'opacity-70' : ''}`}>
                      <td className="px-3 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => toggleStarter(p.id)}
                          title={isStarter ? 'İlk 11 (Yedeğe al)' : 'Yedek (İlk 11e al)'}
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
                            isStarter ? 'border-emerald bg-emerald text-white' : 'border-slate-300 bg-white text-slate-300 hover:border-slate-400'
                          }`}
                        >
                          <Star size={13} fill={isStarter ? 'currentColor' : 'none'} />
                        </button>
                      </td>
                      <td className="px-2 py-2 text-center">
                        <input
                          type="number"
                          min={1}
                          max={99}
                          aria-label={`${p.name} forma numarası`}
                          value={p.number}
                          onChange={(e) => changeNumber(p.id, e.target.value)}
                          className="w-12 rounded-lg border border-slate-200 bg-white py-1 text-center font-display text-base font-bold text-slate-700 focus:border-emerald focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-2 font-semibold">
                        <div className="flex items-center gap-2">
                          {p.photo ? (
                            <button
                              type="button"
                              title="Kırp / Yüzü ayarla"
                              onClick={() => openCrop(p.photo!, p.id)}
                              className="shrink-0"
                            >
                              <img
                                src={p.photo}
                                alt={p.name}
                                className="h-8 w-8 rounded-full border-2 border-cyan object-cover object-top bg-slate-100 hover:opacity-80 transition-opacity cursor-pointer"
                                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                              />
                            </button>
                          ) : (
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-500">
                              {p.number}
                            </span>
                          )}
                          <span>{p.name}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-center">
                        <select
                          aria-label={`${p.name} mevkisi`}
                          value={p.position}
                          onChange={(e) => changePos(p.id, e.target.value as Position)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold text-slate-700"
                        >
                          {POSITIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>{posShort(opt.value)} ({opt.value})</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="url"
                          placeholder="Fotoğraf URL yapıştır..."
                          value={p.photo ?? ''}
                          onChange={(e) => {
                            const val = e.target.value
                            setSquad((s) => s.map((x) => (x.id === p.id ? { ...x, photo: val || undefined } : x)))
                          }}
                          className="w-full min-w-[140px] rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600 focus:border-emerald focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex justify-end gap-1">
                          <button type="button" onClick={() => startEdit(p)} className="rounded p-1 hover:bg-slate-100" title="Düzenle"><Pencil size={13} /></button>
                          <button type="button" onClick={() => removePlayer(p.id)} className="rounded p-1 text-rose-400 hover:bg-rose-50" title="Sil"><Trash2 size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="btn btn-ghost">Vazgeç</button>
          <button type="button" onClick={save} className="btn btn-primary">
            <Check size={15} /> Kaydet ({squad.length} oyuncu)
          </button>
        </div>
      </div>
    </div>
    </>
  )
}

// ── Main Page ──────────────────────────────────────────────────────────────
export default function Teams() {
  const { teams, addTeam, updateTeam, deleteTeam, mode } = useStore()
  const [editing, setEditing] = useState<Team | null>(null)
  const [name, setName] = useState('')
  const [logo, setLogo] = useState('')
  const [stadium, setStadium] = useState('')
  const [loadingStadium, setLoadingStadium] = useState(false)
  const [msg, setMsg] = useState('')
  const [squadTeam, setSquadTeam] = useState<Team | null>(null)
  const searchTimeout = useRef<number | null>(null)

  // Takım adı değiştikçe stadyum ara
  useEffect(() => {
    if (searchTimeout.current) window.clearTimeout(searchTimeout.current)
    const trimmed = name.trim()
    if (!trimmed || trimmed.length < 3) {
      if (!editing) setStadium('')
      setLoadingStadium(false)
      return
    }
    if (editing && editing.name.toLowerCase() === trimmed.toLowerCase()) {
      setStadium(editing.stadium ?? '')
      return
    }
    setLoadingStadium(true)
    searchTimeout.current = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/stadium?name=${encodeURIComponent(trimmed)}`)
        if (res.ok) {
          const data = await res.json()
          if (data.stadium) setStadium(data.stadium)
        }
      } catch { /* yoksay */ }
      finally { setLoadingStadium(false) }
    }, 500)
    return () => { if (searchTimeout.current) window.clearTimeout(searchTimeout.current) }
  }, [name, editing])

  const reset = () => { setEditing(null); setName(''); setLogo(''); setStadium(''); setLoadingStadium(false) }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setMsg('Takım adı gerekli.')
    let finalStadium = stadium.trim()
    if (!finalStadium) {
      try {
        const res = await fetch(`/api/stadium?name=${encodeURIComponent(name.trim())}`)
        if (res.ok) { const d = await res.json(); if (d.stadium) finalStadium = d.stadium }
      } catch { /* yoksay */ }
    }
    if (editing) {
      updateTeam({ ...editing, name: name.trim(), logo: logo.trim(), stadium: finalStadium || undefined })
    } else {
      addTeam(name, logo, finalStadium || undefined)
    }
    setMsg(''); reset()
  }

  const startEdit = (t: Team) => {
    setEditing(t); setName(t.name); setLogo(t.logo); setStadium(t.stadium ?? '')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const remove = (t: Team) => {
    if (!window.confirm(`${t.name} silinsin mi?`)) return
    if (!deleteTeam(t.id)) setMsg(`${t.name} maçlarda kullanıldığı için silinemez.`)
    else setMsg('')
  }

  return (
    <>
      <PageHeader
        title="Takımlar"
        subtitle={
          mode === 'custom'
            ? 'Özgün Takım modunda maçlarda seçilebilen kulüp havuzu ve kadroları'
            : 'Kulüp havuzu ve kadrolar (Özgün Takım modunda kullanılır)'
        }
      />

      {/* Add / Edit Team Form */}
      <form onSubmit={submit} className="glass mb-6 grid gap-4 p-5 md:grid-cols-[1.2fr_1.5fr_auto]">
        <div>
          <label className="label" htmlFor="tn">Takım Adı</label>
          <input id="tn" className="field" placeholder="Trabzonspor, Arsenal, Real Madrid..." value={name} onChange={(e) => setName(e.target.value)} />
          {loadingStadium ? (
            <div className="mt-1.5 flex items-center gap-1.5 text-xs text-sky-600 font-medium">
              <Loader2 size={13} className="animate-spin" /> Stadyum aranıyor...
            </div>
          ) : stadium ? (
            <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-600">
              <MapPin size={13} className="text-emerald shrink-0" />
              <span>Stadyum:</span>
              <span className="font-semibold text-slate-900">{stadium}</span>
            </div>
          ) : null}
        </div>

        <div>
          <label className="label" htmlFor="tl">Logo URL (PNG / SVG)</label>
          <div className="flex items-center gap-3">
            <TeamLogo src={logo.trim()} name={name} size={48} />
            <input id="tl" className="field" placeholder="https://..." value={logo} onChange={(e) => setLogo(e.target.value)} />
          </div>
        </div>

        <div className="flex items-start md:items-end gap-2 pb-1">
          <button type="submit" className="btn btn-primary whitespace-nowrap">
            <Plus size={16} /> {editing ? 'Güncelle' : 'Ekle'}
          </button>
          {editing && <button type="button" className="btn btn-ghost" onClick={reset}>Vazgeç</button>}
        </div>

        {msg && <p role="alert" className="text-sm text-rose-500 md:col-span-3">{msg}</p>}
      </form>

      {/* Team Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {teams.map((t) => (
          <div key={t.id} className="glass flex items-center gap-3 p-4">
            <TeamLogo src={t.logo} name={t.name} size={64} teamId={t.id} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-display text-xl font-bold">{t.name}</div>
              {t.stadium ? (
                <div className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
                  <MapPin size={12} className="text-emerald shrink-0" />
                  <span className="truncate">{t.stadium}</span>
                </div>
              ) : (
                <div className="text-xs text-slate-400">Stadyum belirtilmemiş</div>
              )}
              <button
                type="button"
                onClick={() => setSquadTeam(t)}
                className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald hover:underline"
              >
                <Shirt size={12} /> {t.squad?.length ?? 0} oyuncu • Kadroyu Yönet
              </button>
            </div>
            {/* Kadro Düzenle */}
            <button
              className="btn btn-ghost !p-2 text-xs"
              onClick={() => setSquadTeam(t)}
              title="Kadro düzenle"
            >
              <Shirt size={16} />
            </button>
            <button className="btn btn-ghost !p-2" onClick={() => startEdit(t)} aria-label={`${t.name} düzenle`}>
              <Pencil size={14} />
            </button>
            <button className="btn btn-danger !p-2" onClick={() => remove(t)} aria-label={`${t.name} sil`}>
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>

      {/* Squad Editor Modal */}
      {squadTeam && (
        <SquadModal
          team={teams.find((t) => t.id === squadTeam.id) ?? squadTeam}
          onClose={() => setSquadTeam(null)}
        />
      )}
    </>
  )
}
