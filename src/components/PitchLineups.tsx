import { Check, Download, Pencil, Sparkles, Trash2, Upload, X } from 'lucide-react'
import { toPng } from 'html-to-image'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  autoFillFormation,
  FORMATION_KEYS,
  getFormationNodes,
  PITCH_H,
  PITCH_W,
  type FormationKey,
} from '../lib/formations'
import { loadLineupImages, saveLineupImages } from '../lib/imageStore'
import { posShort } from '../lib/lineups'
import type { Match, SquadPlayer, Team } from '../types'

interface Props {
  match?: Match
  homeTitle?: string
  awayTitle?: string
  homeTeam?: Team
  awayTeam?: Team
}

const HOME_SUB_IDS = Array.from({ length: 9 }, (_, i) => `h${i}`)
const AWAY_SUB_IDS = Array.from({ length: 9 }, (_, i) => `a${i}`)

function useShowcaseStorage(storageKey: string, initialImgs: Record<string, string>, initialTexts: Record<string, string>) {
  const [imgs, setImgs] = useState<Record<string, string>>(initialImgs)

  const [texts, setTexts] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem(`${storageKey}_texts`)
      if (saved) return { ...initialTexts, ...JSON.parse(saved) }
    } catch {
      // ignore
    }
    return initialTexts
  })

  useEffect(() => {
    let cancelled = false
    loadLineupImages(storageKey).then((saved) => {
      if (cancelled) return
      let data = saved
      if (!data) {
        try {
          const ls = localStorage.getItem(`${storageKey}_imgs`)
          if (ls) {
            data = JSON.parse(ls) as Record<string, string>
            void saveLineupImages(storageKey, data)
          }
        } catch {
          // ignore
        }
      }
      if (data) {
        const cleaned = { ...data }
        if (cleaned.logoHome && !cleaned.logoHome.startsWith('data:')) delete cleaned.logoHome
        if (cleaned.logoAway && !cleaned.logoAway.startsWith('data:')) delete cleaned.logoAway
        setImgs((prev) => ({ ...prev, ...cleaned }))
      }
    })
    return () => {
      cancelled = true
    }
  }, [storageKey])

  useEffect(() => {
    try {
      localStorage.setItem(`${storageKey}_texts`, JSON.stringify(texts))
    } catch {
      // ignore quota error
    }
  }, [texts, storageKey])

  const updateImgs = (updater: (prev: Record<string, string>) => Record<string, string>) => {
    setImgs((prev) => {
      const next = updater(prev)
      void saveLineupImages(storageKey, next)
      return next
    })
  }

  const setFromFile = (id: string, file: File) => {
    if (!id.startsWith('logo')) {
      const nameFromFile = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim()
      setTexts((p) => ({ ...p, [id]: nameFromFile }))
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result
        updateImgs((p) => ({ ...p, [id]: dataUrl }))
      }
    }
    reader.readAsDataURL(file)
  }

  const onTextChange = (id: string, value: string) => {
    setTexts((p) => ({ ...p, [id]: value }))
  }

  const swapSlots = (idA: string, idB: string) => {
    if (idA === idB) return
    updateImgs((prev) => {
      const next = { ...prev }
      const valA = prev[idA]
      const valB = prev[idB]
      if (valB !== undefined) next[idA] = valB
      else delete next[idA]
      if (valA !== undefined) next[idB] = valA
      else delete next[idB]
      return next
    })
    setTexts((prev) => {
      const next = { ...prev }
      const valA = prev[idA]
      const valB = prev[idB]
      if (valB !== undefined) next[idA] = valB
      else delete next[idA]
      if (valA !== undefined) next[idB] = valA
      else delete next[idB]
      return next
    })
  }

  const assignSquadPlayer = (slotId: string, player: SquadPlayer) => {
    setTexts((prev) => ({ ...prev, [slotId]: player.name }))
    updateImgs((prev) => {
      const next = { ...prev }
      if (player.photo) next[slotId] = player.photo
      else delete next[slotId]
      return next
    })
  }

  const clearSlot = (slotId: string) => {
    setTexts((prev) => {
      const next = { ...prev }
      delete next[slotId]
      return next
    })
    updateImgs((prev) => {
      const next = { ...prev }
      delete next[slotId]
      return next
    })
  }

  const applyBatch = (newImgs: Record<string, string>, newTexts: Record<string, string>, clearIds: string[]) => {
    setTexts((prev) => {
      const next = { ...prev }
      for (const id of clearIds) delete next[id]
      return { ...next, ...newTexts }
    })
    updateImgs((prev) => {
      const next = { ...prev }
      for (const id of clearIds) delete next[id]
      return { ...next, ...newImgs }
    })
  }

  return { imgs, texts, setFromFile, onTextChange, swapSlots, assignSquadPlayer, clearSlot, applyBatch }
}

function Slot({
  img,
  className,
  label,
  uploadedName,
  contain = false,
  editMode = false,
  isDragTarget = false,
  isDragging = false,
  onClick,
}: {
  img: string | undefined
  className: string
  label: string
  uploadedName?: string
  contain?: boolean
  editMode?: boolean
  isDragTarget?: boolean
  isDragging?: boolean
  onClick?: () => void
}) {
  return (
    <div
      role={editMode ? 'button' : undefined}
      tabIndex={editMode ? 0 : undefined}
      onClick={editMode ? onClick : undefined}
      onKeyDown={
        editMode
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onClick?.()
              }
            }
          : undefined
      }
      className={`group relative block overflow-hidden select-none ${
        editMode
          ? `cursor-grab active:cursor-grabbing rounded-lg transition ${
              isDragTarget
                ? 'scale-110 ring-2 ring-cyan bg-cyan/20'
                : isDragging
                  ? 'opacity-40 ring-1 ring-white/40'
                  : 'ring-1 ring-white/30 hover:ring-2 hover:ring-cyan'
            }`
          : ''
      } ${className}`}
      title={uploadedName || undefined}
    >
      {img ? (
        <img
          src={img}
          alt={uploadedName || label}
          draggable={false}
          className={`pointer-events-none h-full w-full ${contain ? 'object-contain' : 'object-cover object-top'}`}
        />
      ) : (
        <span className="pointer-events-none flex h-full w-full items-center justify-center text-[1.6cqw] font-bold text-muted-foreground/70">
          +
        </span>
      )}
    </div>
  )
}

function Editable({
  className,
  label,
  value,
  onChange,
  editMode,
}: {
  className: string
  label: string
  value?: string
  onChange?: (val: string) => void
  editMode: boolean
}) {
  if (!editMode) {
    return <span className={`inline-block min-w-[3cqw] ${className}`}>{value ?? ''}</span>
  }
  return (
    <span
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={label}
      onBlur={(e) => onChange?.(e.currentTarget.textContent ?? '')}
      className={`inline-block min-w-[3cqw] outline-hidden ring-1 ring-white/30 focus:ring-formation ${className}`}
    >
      {value ?? ''}
    </span>
  )
}

export default function PitchLineups({ match, homeTitle, awayTitle, homeTeam, awayTeam }: Props) {
  const storageKey = `fieldside_lineup_${match?.id ?? 'default'}`
  const pitchRef = useRef<HTMLDivElement>(null)
  const logoInputRef = useRef<HTMLInputElement>(null)
  const playerFileInputRef = useRef<HTMLInputElement>(null)
  const [logoTarget, setLogoTarget] = useState<'logoHome' | 'logoAway' | null>(null)
  const [editMode, setEditMode] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [activeSlot, setActiveSlot] = useState<{ id: string; side: 'home' | 'away'; posLabel: string } | null>(null)
  const [dragSource, setDragSource] = useState<{ id: string; side: 'home' | 'away' } | null>(null)
  const [dragTargetId, setDragTargetId] = useState<string | null>(null)

  const dragProps = (id: string, side: 'home' | 'away') =>
    editMode
      ? {
          draggable: true,
          onDragStart: (e: React.DragEvent) => {
            setDragSource({ id, side })
            e.dataTransfer.effectAllowed = 'move'
            e.dataTransfer.setData('text/plain', id)
          },
          onDragOver: (e: React.DragEvent) => {
            if (dragSource && dragSource.side === side && dragSource.id !== id) {
              e.preventDefault()
              e.dataTransfer.dropEffect = 'move'
              if (dragTargetId !== id) setDragTargetId(id)
            }
          },
          onDragLeave: () => {
            if (dragTargetId === id) setDragTargetId(null)
          },
          onDrop: (e: React.DragEvent) => {
            e.preventDefault()
            if (dragSource && dragSource.side === side && dragSource.id !== id) {
              swapSlots(dragSource.id, id)
            }
            setDragSource(null)
            setDragTargetId(null)
          },
          onDragEnd: () => {
            setDragSource(null)
            setDragTargetId(null)
          },
        }
      : {}

  const initialImgs: Record<string, string> = {
    ...(homeTeam?.logo ? { logoHome: homeTeam.logo } : {}),
    ...(awayTeam?.logo ? { logoAway: awayTeam.logo } : {}),
  }

  const initialTexts: Record<string, string> = {
    ...(homeTitle ? { teamHome: homeTitle } : {}),
    ...(awayTitle ? { teamAway: awayTitle } : {}),
  }

  const { imgs, texts, setFromFile, onTextChange, swapSlots, assignSquadPlayer, clearSlot, applyBatch } =
    useShowcaseStorage(storageKey, initialImgs, initialTexts)

  const homeFormation = (FORMATION_KEYS.includes(texts['formHome'] as FormationKey)
    ? texts['formHome']
    : '4-3-3') as FormationKey
  const awayFormation = (FORMATION_KEYS.includes(texts['formAway'] as FormationKey)
    ? texts['formAway']
    : '4-3-3') as FormationKey

  const homeNodes = getFormationNodes(homeFormation, 'home')
  const awayNodes = getFormationNodes(awayFormation, 'away')

  const handleFormationChange = (side: 'home' | 'away', next: FormationKey) => {
    onTextChange(side === 'home' ? 'formHome' : 'formAway', next)
  }

  const handleAutoFill = (side: 'home' | 'away') => {
    const team = side === 'home' ? homeTeam : awayTeam
    const squad = team?.squad ?? []
    if (squad.length === 0) return
    const formation = side === 'home' ? homeFormation : awayFormation
    const nodes = side === 'home' ? homeNodes : awayNodes
    const subIds = side === 'home' ? HOME_SUB_IDS : AWAY_SUB_IDS
    const clearIds = [...nodes.map((n) => n.id), ...subIds]
    const { imgs: newImgs, texts: newTexts } = autoFillFormation(formation, side, squad)
    applyBatch(newImgs, newTexts, clearIds)
  }

  const handleDownload = async () => {
    if (!pitchRef.current || downloading) return
    setDownloading(true)
    const wasEditing = editMode
    if (wasEditing) setEditMode(false)
    // Wait a frame so edit outlines clear before capture
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    try {
      const dataUrl = await toPng(pitchRef.current, { pixelRatio: 2, cacheBust: true })
      const a = document.createElement('a')
      const hName = (texts['teamHome'] || 'ev-sahibi').toLowerCase().replace(/\s+/g, '-')
      const aName = (texts['teamAway'] || 'deplasman').toLowerCase().replace(/\s+/g, '-')
      a.download = `${hName}-vs-${aName}-kadro.png`
      a.href = dataUrl
      a.click()
    } catch {
      // ignore export errors
    } finally {
      if (wasEditing) setEditMode(true)
      setDownloading(false)
    }
  }

  const onLogoFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f && logoTarget) setFromFile(logoTarget, f)
    e.target.value = ''
    setLogoTarget(null)
  }

  const onPlayerFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f && activeSlot) {
      setFromFile(activeSlot.id, f)
      setActiveSlot(null)
    }
    e.target.value = ''
  }

  const activeSideNodes = activeSlot ? (activeSlot.side === 'home' ? homeNodes : awayNodes) : []
  const activeSideSubs = activeSlot ? (activeSlot.side === 'home' ? HOME_SUB_IDS : AWAY_SUB_IDS) : []
  const activeTeam = activeSlot ? (activeSlot.side === 'home' ? homeTeam : awayTeam) : undefined
  const activeTeamName = activeSlot
    ? activeSlot.side === 'home'
      ? texts['teamHome'] || 'Ev Sahibi'
      : texts['teamAway'] || 'Deplasman'
    : ''

  return (
    <div className="space-y-3">
      {/* Hidden file inputs */}
      <input ref={logoInputRef} type="file" accept="image/*" className="sr-only" onChange={onLogoFileChange} />
      <input ref={playerFileInputRef} type="file" accept="image/*" className="sr-only" onChange={onPlayerFileChange} />

      {/* Top Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 px-4 py-2.5 text-white shadow-lg"
        style={{ background: 'var(--card-solid, #091872)' }}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
              editMode
                ? 'bg-cyan text-slate-950 hover:bg-cyan/90'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            {editMode ? <Check size={14} /> : <Pencil size={14} />}
            {editMode ? 'Düzenlemeyi Bitir' : 'Düzenle'}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-white/20 disabled:opacity-50"
          >
            <Download size={14} />
            {downloading ? 'İndiriliyor...' : 'Fotoğraf İndir'}
          </button>
        </div>

        {editMode && (
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {/* Home controls */}
            <div className="flex items-center gap-1.5 rounded-xl bg-white/5 px-2.5 py-1.5">
              <span className="font-bold text-white/70">{texts['teamHome'] || 'Ev Sahibi'}:</span>
              <select
                aria-label="Ev sahibi dizilişi"
                value={homeFormation}
                onChange={(e) => handleFormationChange('home', e.target.value as FormationKey)}
                className="rounded-lg bg-slate-900 px-2 py-1 text-xs font-bold text-white outline-none ring-1 ring-white/20"
              >
                {FORMATION_KEYS.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
              <button
                type="button"
                disabled={!homeTeam?.squad?.length}
                onClick={() => handleAutoFill('home')}
                title={homeTeam?.squad?.length ? 'Kadrodaki oyuncuları mevkilere otomatik yerleştir' : 'Takım kadrosu boş'}
                className="flex items-center gap-1 rounded-lg bg-emerald/80 px-2.5 py-1 font-semibold text-white hover:bg-emerald disabled:opacity-40"
              >
                <Sparkles size={12} /> Otomatik Doldur
              </button>
            </div>

            {/* Away controls */}
            <div className="flex items-center gap-1.5 rounded-xl bg-white/5 px-2.5 py-1.5">
              <span className="font-bold text-white/70">{texts['teamAway'] || 'Deplasman'}:</span>
              <select
                aria-label="Deplasman dizilişi"
                value={awayFormation}
                onChange={(e) => handleFormationChange('away', e.target.value as FormationKey)}
                className="rounded-lg bg-slate-900 px-2 py-1 text-xs font-bold text-white outline-none ring-1 ring-white/20"
              >
                {FORMATION_KEYS.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
              <button
                type="button"
                disabled={!awayTeam?.squad?.length}
                onClick={() => handleAutoFill('away')}
                title={awayTeam?.squad?.length ? 'Kadrodaki oyuncuları mevkilere otomatik yerleştir' : 'Takım kadrosu boş'}
                className="flex items-center gap-1 rounded-lg bg-emerald/80 px-2.5 py-1 font-semibold text-white hover:bg-emerald disabled:opacity-40"
              >
                <Sparkles size={12} /> Otomatik Doldur
              </button>
            </div>
          </div>
        )}
      </div>

      {editMode && (
        <p className="text-center text-xs text-slate-500">
          Düzenleme modu açık: Oyuncuları tutup sürükleyerek yer değiştirebilir veya üzerine tıklayıp kadrodan seçebilirsin.
        </p>
      )}

      {/* Pitch Canvas */}
      <section ref={pitchRef} className="w-full overflow-hidden rounded-3xl border border-white/10 bg-stage shadow-2xl">
        <div
          className="@container relative mx-auto w-full max-w-[1406px] overflow-hidden bg-stage font-sans"
          style={{ aspectRatio: `${PITCH_W}/${PITCH_H}`, containerType: 'inline-size' }}
        >
          {/* Pitch */}
          <div
            className="absolute bg-pitch"
            style={{ left: '4.6%', right: '4.4%', top: '17.8%', bottom: '18.8%', clipPath: 'polygon(13.5% 0, 86.5% 0, 100% 100%, 0 100%)' }}
          >
            <div className="absolute inset-y-0 left-1/2 w-[0.1cqw] bg-pitch-line" />
            <div className="absolute left-1/2 top-1/2 h-[22cqw] w-[11cqw] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-[0.1cqw] border-pitch-line" />
          </div>

          {/* Header */}
          <div
            className="absolute flex items-center justify-between bg-header text-header-foreground"
            style={{ left: '9.6%', right: '9.6%', top: '9.1%', height: '7.8%' }}
          >
            <div className="flex h-full items-center gap-[1.2cqw] pl-[0.4cqw]">
              <Slot
                img={imgs['logoHome']}
                label="Ev sahibi logo"
                className="aspect-square h-[85%] bg-transparent"
                contain
                editMode={editMode}
                onClick={() => {
                  setLogoTarget('logoHome')
                  logoInputRef.current?.click()
                }}
              />
              <Editable
                label="Ev sahibi takım adı"
                value={texts['teamHome']}
                onChange={(v) => onTextChange('teamHome', v)}
                editMode={editMode}
                className="min-w-[15cqw] text-[2.1cqw] font-bold uppercase"
              />
            </div>
            <div className="flex h-full items-center gap-[1.2cqw] pr-[0.4cqw]">
              <Editable
                label="Deplasman takım adı"
                value={texts['teamAway']}
                onChange={(v) => onTextChange('teamAway', v)}
                editMode={editMode}
                className="min-w-[15cqw] text-right text-[2.1cqw] font-bold uppercase"
              />
              <Slot
                img={imgs['logoAway']}
                label="Deplasman logo"
                className="aspect-square h-[85%] bg-transparent"
                contain
                editMode={editMode}
                onClick={() => {
                  setLogoTarget('logoAway')
                  logoInputRef.current?.click()
                }}
              />
            </div>
          </div>

          {/* Formations */}
          <div
            className="absolute flex items-center justify-center bg-formation text-[1.5cqw] font-bold text-header"
            style={{ left: '9.6%', width: '7.4%', top: '16.9%', height: '4.2%' }}
          >
            <span className="text-center">{homeFormation}</span>
          </div>
          <div
            className="absolute flex items-center justify-center bg-formation text-[1.5cqw] font-bold text-header"
            style={{ right: '9.4%', width: '7.4%', top: '16.9%', height: '4.2%' }}
          >
            <span className="text-center">{awayFormation}</span>
          </div>

          {/* Home Starters */}
          {homeNodes.map((node) => (
            <div
              key={node.id}
              {...dragProps(node.id, 'home')}
              className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-all duration-300"
              style={{ left: `${node.x}%`, top: `${node.y}%` }}
            >
              <Slot
                img={imgs[node.id]}
                label={posShort(node.pos)}
                uploadedName={texts[node.id]}
                editMode={editMode}
                isDragTarget={dragTargetId === node.id}
                isDragging={dragSource?.id === node.id}
                onClick={() => setActiveSlot({ id: node.id, side: 'home', posLabel: posShort(node.pos) })}
                className="h-[5.5cqw] w-[5.5cqw] bg-transparent"
              />
              <span className="inline-block min-h-[1.7cqw] min-w-[3.8cqw] select-none rounded-br-xl bg-card px-[0.55cqw] py-[0.15cqw] text-center font-lineup text-[0.95cqw] font-bold whitespace-nowrap text-header shadow-xs">
                {texts[node.id] ?? ''}
              </span>
            </div>
          ))}

          {/* Away Starters */}
          {awayNodes.map((node) => (
            <div
              key={node.id}
              {...dragProps(node.id, 'away')}
              className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-all duration-300"
              style={{ left: `${node.x}%`, top: `${node.y}%` }}
            >
              <Slot
                img={imgs[node.id]}
                label={posShort(node.pos)}
                uploadedName={texts[node.id]}
                editMode={editMode}
                isDragTarget={dragTargetId === node.id}
                isDragging={dragSource?.id === node.id}
                onClick={() => setActiveSlot({ id: node.id, side: 'away', posLabel: posShort(node.pos) })}
                className="h-[5.5cqw] w-[5.5cqw] bg-transparent"
              />
              <span className="inline-block min-h-[1.7cqw] min-w-[3.8cqw] select-none rounded-br-xl bg-card px-[0.55cqw] py-[0.15cqw] text-center font-lineup text-[0.95cqw] font-bold whitespace-nowrap text-header shadow-xs">
                {texts[node.id] ?? ''}
              </span>
            </div>
          ))}

          {/* Substitutes */}
          <div
            className="absolute flex items-center justify-center bg-header font-lineup text-[1.55cqw] font-bold tracking-wide text-header-foreground"
            style={{ left: '44.3%', width: '11.6%', top: '77.2%', height: '4.3%' }}
          >
            YEDEKLER
          </div>
          <div
            className="absolute flex justify-between gap-[1.4cqw] bg-header px-[0.2cqw] py-[0.3cqw]"
            style={{ left: '4.6%', right: '4.3%', top: '81.5%', height: '10.5%' }}
          >
            {[
              { side: 'home' as const, ids: HOME_SUB_IDS },
              { side: 'away' as const, ids: AWAY_SUB_IDS },
            ].map((group) => (
              <div key={group.side} className="grid flex-1 grid-cols-9 gap-[0.3cqw]">
                {group.ids.map((id, i) => (
                  <div key={id} {...dragProps(id, group.side)} className="flex h-full min-w-0 flex-col overflow-hidden">
                    <div className="relative min-h-0 flex-1 bg-pitch">
                      <Slot
                        img={imgs[id]}
                        label={`Yedek ${i + 1}`}
                        uploadedName={texts[id]}
                        editMode={editMode}
                        isDragTarget={dragTargetId === id}
                        isDragging={dragSource?.id === id}
                        onClick={() => setActiveSlot({ id, side: group.side, posLabel: `Yedek ${i + 1}` })}
                        className="absolute inset-0"
                      />
                    </div>
                    <span className="flex h-[1.45cqw] shrink-0 items-center justify-center select-none rounded-br-xl bg-card px-[0.1cqw] text-center font-lineup text-[0.58cqw] font-bold tracking-tight whitespace-nowrap text-header">
                      {texts[id] ?? ''}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Player Swap / Pick Modal */}
      {activeSlot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setActiveSlot(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-white/15 p-5 text-white shadow-2xl"
            style={{ background: 'var(--card-solid, #091872)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="font-display text-xl font-bold">
                  {texts[activeSlot.id] || activeSlot.posLabel} — Oyuncu Değiştir
                </h3>
                <p className="text-xs text-white/60">
                  {activeTeamName} • Başka bir oyuncuya basarsan yer değiştirir
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSlot(null)}
                className="rounded-full bg-white/10 p-1.5 text-white hover:bg-white/20"
              >
                <X size={16} />
              </button>
            </div>

            {/* Quick actions: Upload from PC / Clear */}
            <div className="mb-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => playerFileInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-xl bg-cyan px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan/90"
              >
                <Upload size={14} /> Bilgisayardan Fotoğraf Yükle
              </button>
              {(imgs[activeSlot.id] || texts[activeSlot.id]) && (
                <button
                  type="button"
                  onClick={() => {
                    clearSlot(activeSlot.id)
                    setActiveSlot(null)
                  }}
                  className="flex items-center gap-1.5 rounded-xl border border-red-400/40 bg-red-500/20 px-3.5 py-2 text-xs font-semibold text-red-200 hover:bg-red-500/30"
                >
                  <Trash2 size={14} /> Slotu Temizle
                </button>
              )}
            </div>

            {/* Swap with pitch starters */}
            <div className="mb-4">
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-white/60">
                İlk 11 ile Yer Değiştir
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {activeSideNodes.map((n) => {
                  const isSelf = n.id === activeSlot.id
                  const name = texts[n.id]
                  return (
                    <button
                      key={n.id}
                      type="button"
                      disabled={isSelf}
                      onClick={() => {
                        swapSlots(activeSlot.id, n.id)
                        setActiveSlot(null)
                      }}
                      className={`flex items-center gap-2 rounded-xl border p-2 text-left text-xs transition-colors ${
                        isSelf
                          ? 'border-cyan bg-cyan/20 text-cyan'
                          : 'border-white/10 bg-white/5 hover:border-cyan/50 hover:bg-white/10'
                      }`}
                    >
                      {imgs[n.id] ? (
                        <img src={imgs[n.id]} alt="" className="h-7 w-7 shrink-0 rounded-full object-cover object-top bg-white/10" />
                      ) : (
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-[10px] font-bold">
                          {posShort(n.pos)}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold">{name || 'Boş'}</div>
                        <div className="text-[10px] text-white/50">{posShort(n.pos)}</div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Swap with bench */}
            <div className="mb-4">
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-white/60">
                Yedekler ile Yer Değiştir
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {activeSideSubs.map((subId, idx) => {
                  const isSelf = subId === activeSlot.id
                  const name = texts[subId]
                  return (
                    <button
                      key={subId}
                      type="button"
                      disabled={isSelf}
                      onClick={() => {
                        swapSlots(activeSlot.id, subId)
                        setActiveSlot(null)
                      }}
                      className={`flex items-center gap-2 rounded-xl border p-2 text-left text-xs transition-colors ${
                        isSelf
                          ? 'border-cyan bg-cyan/20 text-cyan'
                          : 'border-white/10 bg-white/5 hover:border-cyan/50 hover:bg-white/10'
                      }`}
                    >
                      {imgs[subId] ? (
                        <img src={imgs[subId]} alt="" className="h-7 w-7 shrink-0 rounded-full object-cover object-top bg-white/10" />
                      ) : (
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-[10px] font-bold">
                          Y{idx + 1}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold">{name || 'Boş'}</div>
                        <div className="text-[10px] text-white/50">Yedek {idx + 1}</div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Pick from Team Squad DB */}
            {activeTeam?.squad && activeTeam.squad.length > 0 && (
              <div>
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-white/60">
                  Takım Kadrosundan Seç ({activeTeam.squad.length})
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {activeTeam.squad.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        assignSquadPlayer(activeSlot.id, p)
                        setActiveSlot(null)
                      }}
                      className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-2 text-left text-xs transition-colors hover:border-emerald/60 hover:bg-white/10"
                    >
                      {p.photo ? (
                        <img src={p.photo} alt="" className="h-7 w-7 shrink-0 rounded-full object-cover object-top bg-white/10" />
                      ) : (
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-[10px] font-bold">
                          {p.number}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold">{p.name}</div>
                        <div className="text-[10px] text-white/50">{posShort(p.position)}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
