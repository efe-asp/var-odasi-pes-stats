import { useState, useRef, useCallback } from 'react'
import { useStore, uid } from '../store'
import { Plus, X, Camera, Loader2, Shirt, Star, Download } from 'lucide-react'
import { MAX_WEEK, type Match, type MatchEvent, type Position, type SquadPlayer } from '../types'
import { Modal, TeamLogo } from './ui'
import { useGeminiKey } from '../hooks/useGeminiKey'
import { geminiGenerateContent, extractText, PRIMARY_GEMINI_MODEL } from '../lib/gemini'
import { buildDefaultSquadForTeam, POSITIONS, posShort, sortByPosition } from '../lib/lineups'
import { getSquad } from '../data/squads'

interface Props {
  match?: Match | null
  defaultWeek?: number
  onClose: () => void
}

export default function MatchModal({ match, defaultWeek = 1, onClose }: Props) {
  const { mode, players, teams, saveMatch } = useStore()
  const { key: geminiKey, hasKey } = useGeminiKey()
  const custom = mode === 'custom'
  const [week, setWeek] = useState(match?.week ?? defaultWeek)
  const [homeId, setHomeId] = useState(match?.homeId ?? players[0]?.id ?? '')
  const [awayId, setAwayId] = useState(match?.awayId ?? players[1]?.id ?? '')
  const [homeTeamId, setHomeTeamId] = useState(match?.homeTeamId ?? teams[0]?.id ?? '')
  const [awayTeamId, setAwayTeamId] = useState(match?.awayTeamId ?? teams[1]?.id ?? '')
  const [homeScore, setHomeScore] = useState(String(match?.homeScore ?? 0))
  const [awayScore, setAwayScore] = useState(String(match?.awayScore ?? 0))
  const [note, setNote] = useState(match?.note ?? '')
  const [date, setDate] = useState(match?.date ?? '')
  const [venue, setVenue] = useState(
    match?.venue ?? (custom ? (teams.find((t) => t.id === (match?.homeTeamId ?? teams[0]?.id))?.stadium ?? '') : '')
  )
  const [events, setEvents] = useState<MatchEvent[]>(match?.events ?? [])
  const initHomeTeam = teams.find((t) => t.id === (match?.homeTeamId ?? teams[0]?.id))
  const initAwayTeam = teams.find((t) => t.id === (match?.awayTeamId ?? teams[1]?.id))
  const [homeLineup, setHomeLineup] = useState<SquadPlayer[]>(match?.homeLineup ?? initHomeTeam?.squad ?? [])
  const [awayLineup, setAwayLineup] = useState<SquadPlayer[]>(match?.awayLineup ?? initAwayTeam?.squad ?? [])
  const [lineupsOpen, setLineupsOpen] = useState(false)
  const [lineupTab, setLineupTab] = useState<'home' | 'away'>('home')
  const [newPNum, setNewPNum] = useState('')
  const [newPName, setNewPName] = useState('')
  const [newPPos, setNewPPos] = useState<Position>('CM')
  const [newPPhoto, setNewPPhoto] = useState('')
  const [error, setError] = useState('')

  // SS (screenshot) state
  const [ssPreview, setSsPreview] = useState<string | null>(null)
  const [ssLoading, setSsLoading] = useState(false)
  const [ssDragging, setSsDragging] = useState(false)
  const ssInputRef = useRef<HTMLInputElement>(null)

  const getTeamStadium = (teamId: string) => teams.find((t) => t.id === teamId)?.stadium ?? ''

  const handleHomeTeamChange = (newTeamId: string) => {
    const oldStadium = getTeamStadium(homeTeamId)
    setHomeTeamId(newTeamId)
    setVenue((v) => (!v || v === oldStadium ? getTeamStadium(newTeamId) : v))
    if (!match?.homeLineup) {
      setHomeLineup(teams.find((t) => t.id === newTeamId)?.squad ?? [])
    }
  }

  const handleAwayTeamChange = (newTeamId: string) => {
    setAwayTeamId(newTeamId)
    if (!match?.awayLineup) {
      setAwayLineup(teams.find((t) => t.id === newTeamId)?.squad ?? [])
    }
  }

  const formatMinute = (raw: string): string => {
    const clean = raw.replace(/'/g, '').trim()
    if (!clean) return ''
    if (/^\d+\+\d+$/.test(clean)) return clean.replace(/^(\d+)(\+\d+)$/, "$1'$2")
    if (/^\d+$/.test(clean)) return `${clean}'`
    return raw.trim()
  }

  const addEvent = () =>
    setEvents((list) => [...list, { id: uid(), type: 'goal', side: 'home', name: '', minute: '' }])
  const patchEvent = (id: string, p: Partial<MatchEvent>) =>
    setEvents((list) => list.map((e) => (e.id === id ? { ...e, ...p } : e)))

  // Fuzzy match team name from AI response to our teams list
  const fuzzyMatchTeam = useCallback(
    (aiName: string): string => {
      if (!aiName) return ''
      const lower = aiName.toLowerCase()
      // Exact match first
      const exact = teams.find((t) => t.name.toLowerCase() === lower)
      if (exact) return exact.id
      // Partial match (AI name contains team name or vice versa)
      const partial = teams.find(
        (t) => lower.includes(t.name.toLowerCase()) || t.name.toLowerCase().includes(lower)
      )
      return partial?.id ?? ''
    },
    [teams]
  )

  const analyzeScreenshot = useCallback(
    async (file: File) => {
      if (!hasKey) return
      setSsLoading(true)
      setError('')
      try {
        // Convert to base64
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => {
            const result = reader.result as string
            resolve(result.split(',')[1])
          }
          reader.onerror = reject
          reader.readAsDataURL(file)
        })

        const prompt = `Analyze this football/soccer match screenshot. Return ONLY valid JSON (no markdown, no explanation):
{"homeTeam":"string","awayTeam":"string","homeScore":number,"awayScore":number,"stats":"string"}
Stats field format: "Şut: X-Y | Topla Oynama: %A-%B | Pas: %C-%D" (only if visible in image, else empty string).`

        const resp = await geminiGenerateContent(geminiKey, PRIMARY_GEMINI_MODEL, {
          contents: [
            {
              role: 'user',
              parts: [
                { inlineData: { mimeType: file.type || 'image/jpeg', data: base64 } },
                { text: prompt },
              ],
            },
          ],
          generationConfig: { temperature: 0.1 },
        })

        const text = extractText(resp)
        // Strip markdown code fences if model still wraps it
        const clean = text.replace(/```json?\s*/gi, '').replace(/```/g, '').trim()
        const parsed = JSON.parse(clean) as {
          homeTeam?: string
          awayTeam?: string
          homeScore?: number
          awayScore?: number
          stats?: string
        }

        if (parsed.homeScore !== undefined) setHomeScore(String(parsed.homeScore))
        if (parsed.awayScore !== undefined) setAwayScore(String(parsed.awayScore))
        if (parsed.stats) setNote(parsed.stats)

        if (custom) {
          if (parsed.homeTeam) {
            const id = fuzzyMatchTeam(parsed.homeTeam)
            if (id) handleHomeTeamChange(id)
          }
          if (parsed.awayTeam) {
            const id = fuzzyMatchTeam(parsed.awayTeam)
            if (id) setAwayTeamId(id)
          }
        }
      } catch (err) {
        console.error('SS okuma Gemini API hatası:', err)
        const msg = err instanceof Error ? err.message : String(err)
        setError(msg)
      } finally {
        setSsLoading(false)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [geminiKey, hasKey, custom, fuzzyMatchTeam]
  )

  const handleSsFile = (file: File | null | undefined) => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setSsPreview(url)
    analyzeScreenshot(file)
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const hs = Number(homeScore)
    const as_ = Number(awayScore)
    if (!homeId || !awayId || homeId === awayId) return setError('Ev sahibi ve deplasman farklı oyuncular olmalı.')
    if (!Number.isInteger(hs) || !Number.isInteger(as_) || hs < 0 || as_ < 0) return setError('Skorlar 0 veya daha büyük tam sayı olmalı.')
    if (custom && (!homeTeamId || !awayTeamId)) return setError('Her iki taraf için takım seç.')
    saveMatch({
      id: match?.id,
      mode: match?.mode ?? mode,
      week,
      homeId,
      awayId,
      homeTeamId: custom ? homeTeamId : undefined,
      awayTeamId: custom ? awayTeamId : undefined,
      homeScore: hs,
      awayScore: as_,
      homeLineup: homeLineup.length > 0 ? homeLineup : undefined,
      awayLineup: awayLineup.length > 0 ? awayLineup : undefined,
      note: note.trim(),
      date: date || undefined,
      venue: venue.trim() || undefined,
      events: events.filter((e) => e.name.trim()).map((e) => ({ ...e, name: e.name.trim(), minute: formatMinute(e.minute) })),
    })
    onClose()
  }

  const homeTeam = teams.find((t) => t.id === homeTeamId)
  const awayTeam = teams.find((t) => t.id === awayTeamId)

  return (
    <Modal title={match ? 'Maçı Düzenle' : 'Maç Gir'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">

        {/* SS Upload Zone */}
        <div>
          <div
            onClick={() => hasKey && ssInputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setSsDragging(true) }}
            onDragLeave={() => setSsDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setSsDragging(false)
              handleSsFile(e.dataTransfer.files?.[0])
            }}
            className={`rounded-xl border-2 border-dashed p-4 text-center transition-colors ${
              hasKey ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
            } ${ssDragging ? 'border-emerald bg-emerald/10' : 'border-slate-300 hover:border-emerald/50'}`}
          >
            {ssPreview ? (
              <div className="relative inline-block">
                <img src={ssPreview} className="max-h-32 mx-auto rounded-lg object-contain" alt="SS önizleme" />
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setSsPreview(null) }}
                  className="absolute -top-2 -right-2 rounded-full bg-rose-500 text-white p-0.5"
                  aria-label="SS kaldır"
                >
                  <X size={12} />
                </button>
              </div>
            ) : (
              <div>
                <Camera size={24} className="mx-auto mb-2 text-slate-400" />
                <p className="text-sm font-semibold text-slate-600">Maç Sonu SS ile Otomatik Doldur</p>
                <p className="text-xs text-slate-400">Sürükle bırak veya tıkla • AI skoru & istatistikleri okur</p>
              </div>
            )}
            <input
              ref={ssInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleSsFile(e.target.files?.[0])}
            />
          </div>
          {ssLoading && (
            <div className="flex items-center gap-2 mt-2 text-sm text-emerald font-semibold">
              <Loader2 className="animate-spin" size={16} /> AI ekran görüntüsünü analiz ediyor...
            </div>
          )}
          {!hasKey && (
            <p className="mt-1.5 text-xs text-amber-600">
              SS özelliği için <strong>Ayarlar</strong>'dan Gemini API anahtarı girin.
            </p>
          )}
        </div>

        <div>
          <label className="label" htmlFor="week">Hafta</label>
          <select id="week" className="field" value={week} onChange={(e) => setWeek(Number(e.target.value))}>
            {Array.from({ length: MAX_WEEK }, (_, i) => i + 1).map((w) => (
              <option key={w} value={w}>{w}. Hafta</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="home">Ev Sahibi</label>
            <select id="home" className="field" value={homeId} onChange={(e) => setHomeId(e.target.value)}>
              {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="away">Deplasman</label>
            <select id="away" className="field" value={awayId} onChange={(e) => setAwayId(e.target.value)}>
              {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        </div>

        {custom && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="ht">Ev Takımı</label>
              <div className="flex items-center gap-2">
                <TeamLogo src={homeTeam?.logo} name={homeTeam?.name} size={44} />
                <select id="ht" className="field" value={homeTeamId} onChange={(e) => handleHomeTeamChange(e.target.value)}>
                  {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="at">Deplasman Takımı</label>
              <div className="flex items-center gap-2">
                <TeamLogo src={awayTeam?.logo} name={awayTeam?.name} size={44} />
                <select id="at" className="field" value={awayTeamId} onChange={(e) => handleAwayTeamChange(e.target.value)}>
                  {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="hs">Ev Skoru</label>
            <input id="hs" type="number" min={0} inputMode="numeric" className="field font-display text-xl" value={homeScore} onChange={(e) => setHomeScore(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="as">Deplasman Skoru</label>
            <input id="as" type="number" min={0} inputMode="numeric" className="field font-display text-xl" value={awayScore} onChange={(e) => setAwayScore(e.target.value)} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="date">Tarih</label>
            <input id="date" type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="venue">Stadyum</label>
            <input id="venue" className="field" placeholder="Şenol Güneş Spor Kompleksi" maxLength={60} value={venue} onChange={(e) => setVenue(e.target.value)} />
          </div>
        </div>

        <fieldset>
          <legend className="label">Goller ve Kartlar</legend>
          <div className="space-y-2">
            {events.map((ev) => (
              <div key={ev.id} className="flex items-center gap-1.5">
                <select aria-label="Taraf" className="field !w-24 !px-2" value={ev.side} onChange={(e) => patchEvent(ev.id, { side: e.target.value as MatchEvent['side'] })}>
                  <option value="home">Ev</option>
                  <option value="away">Dep.</option>
                </select>
                <select aria-label="Tür" className="field !w-24 !px-2" value={ev.type} onChange={(e) => patchEvent(ev.id, { type: e.target.value as MatchEvent['type'] })}>
                  <option value="goal">Gol</option>
                  <option value="red">Kırmızı</option>
                </select>
                <input aria-label="Oyuncu adı" className="field min-w-0 flex-1" placeholder="İsim" maxLength={40} value={ev.name} onChange={(e) => patchEvent(ev.id, { name: e.target.value })} />
                <input aria-label="Dakika" className="field !w-16 !px-2" placeholder="32" maxLength={8} value={ev.minute} onChange={(e) => patchEvent(ev.id, { minute: e.target.value })} />
                <button type="button" className="btn btn-ghost !p-2" aria-label="Olayı sil" onClick={() => setEvents((l) => l.filter((x) => x.id !== ev.id))}>
                  <X size={14} />
                </button>
              </div>
            ))}
            <button type="button" className="btn btn-ghost !py-1.5" onClick={addEvent}>
              <Plus size={14} /> Gol / Kart Ekle
            </button>
          </div>
        </fieldset>

        {/* Kadrolar & Mevkiler */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <button
            type="button"
            onClick={() => setLineupsOpen((o) => !o)}
            className="flex w-full items-center justify-between text-left text-xs font-bold uppercase tracking-wider text-slate-700"
          >
            <span className="flex items-center gap-1.5">
              <Shirt size={15} className="text-emerald" /> Kadrolar &amp; Mevkileri Düzenle
            </span>
            <span className="text-slate-400">
              {homeLineup.length} / {awayLineup.length} oyuncu {lineupsOpen ? '▲' : '▼'}
            </span>
          </button>

          {lineupsOpen && (() => {
            const activeList = lineupTab === 'home' ? homeLineup : awayLineup
            const setActiveList = lineupTab === 'home' ? setHomeLineup : setAwayLineup
            const activeTeamName = custom
              ? ((lineupTab === 'home' ? homeTeam?.name : awayTeam?.name) ?? (lineupTab === 'home' ? 'Ev' : 'Deplasman'))
              : ((lineupTab === 'home' ? players.find((p) => p.id === homeId)?.name : players.find((p) => p.id === awayId)?.name) ?? 'Takım')
            const hasPreset = getSquad(activeTeamName).length > 0

            return (
              <div className="mt-3 space-y-3 border-t border-slate-200 pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLineupTab('home')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                      lineupTab === 'home' ? 'bg-emerald text-white' : 'bg-white border border-slate-200 text-slate-600'
                    }`}
                  >
                    Ev ({homeLineup.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setLineupTab('away')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                      lineupTab === 'away' ? 'bg-emerald text-white' : 'bg-white border border-slate-200 text-slate-600'
                    }`}
                  >
                    Deplasman ({awayLineup.length})
                  </button>
                  {hasPreset && (
                    <button
                      type="button"
                      onClick={() => setActiveList(buildDefaultSquadForTeam(activeTeamName, uid))}
                      className="ml-auto flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Download size={12} /> Hazır Kadroyu Yükle
                    </button>
                  )}
                </div>

                {/* Add player quick row */}
                <div className="grid grid-cols-[54px_1fr_92px_1fr_auto] gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={99}
                    placeholder="No"
                    className="field !px-2 !py-1.5 text-xs"
                    value={newPNum}
                    onChange={(e) => setNewPNum(e.target.value)}
                  />
                  <input
                    placeholder="İsim"
                    className="field !px-2 !py-1.5 text-xs"
                    value={newPName}
                    onChange={(e) => setNewPName(e.target.value)}
                  />
                  <select
                    className="field !px-1.5 !py-1.5 text-xs font-bold"
                    value={newPPos}
                    onChange={(e) => setNewPPos(e.target.value as Position)}
                  >
                    {POSITIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  <input
                    placeholder="Foto URL"
                    className="field !px-2 !py-1.5 text-xs"
                    value={newPPhoto}
                    onChange={(e) => setNewPPhoto(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newPName.trim()) return
                      const n = parseInt(newPNum, 10)
                      setActiveList((l) => [
                        ...l,
                        {
                          id: uid(),
                          name: newPName.trim(),
                          number: isNaN(n) || n < 1 || n > 99 ? l.length + 1 : n,
                          position: newPPos,
                          photo: newPPhoto.trim() || undefined,
                          starter: l.filter((x) => x.starter ?? true).length < 11,
                        },
                      ])
                      setNewPNum(''); setNewPName(''); setNewPPhoto('')
                    }}
                    className="btn btn-primary !px-2.5 !py-1.5 text-xs"
                  >
                    <Plus size={13} />
                  </button>
                </div>

                {/* Editable player rows */}
                <div className="max-h-52 space-y-1 overflow-y-auto">
                  {sortByPosition(activeList).map((p) => {
                    const isStarter = p.starter ?? true
                    return (
                      <div key={p.id} className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs">
                        <button
                          type="button"
                          onClick={() => setActiveList((l) => l.map((x) => (x.id === p.id ? { ...x, starter: !isStarter } : x)))}
                          title={isStarter ? 'İlk 11' : 'Yedek'}
                          className={`rounded-full p-1 ${isStarter ? 'text-emerald' : 'text-slate-300'}`}
                        >
                          <Star size={12} fill={isStarter ? 'currentColor' : 'none'} />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={99}
                          value={p.number}
                          onChange={(e) =>
                            setActiveList((l) =>
                              l.map((x) => (x.id === p.id ? { ...x, number: parseInt(e.target.value, 10) || 1 } : x))
                            )
                          }
                          className="w-10 rounded border border-slate-200 px-1 py-0.5 text-center font-bold"
                        />
                        <span className="min-w-[90px] flex-1 truncate font-semibold">{p.name}</span>
                        <select
                          value={p.position}
                          onChange={(e) =>
                            setActiveList((l) =>
                              l.map((x) => (x.id === p.id ? { ...x, position: e.target.value as Position } : x))
                            )
                          }
                          className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-bold text-slate-700"
                        >
                          {POSITIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>{posShort(opt.value)} ({opt.value})</option>
                          ))}
                        </select>
                        <input
                          placeholder="Foto URL"
                          value={p.photo ?? ''}
                          onChange={(e) =>
                            setActiveList((l) =>
                              l.map((x) => (x.id === p.id ? { ...x, photo: e.target.value || undefined } : x))
                            )
                          }
                          className="w-24 rounded border border-slate-200 px-1.5 py-0.5 text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={() => setActiveList((l) => l.filter((x) => x.id !== p.id))}
                          className="p-0.5 text-rose-400 hover:text-rose-600"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    )
                  })}
                  {activeList.length === 0 && (
                    <p className="py-3 text-center text-xs text-slate-400">Kadro boş.</p>
                  )}
                </div>
              </div>
            )
          })()}
        </div>

        <div>
          <label className="label" htmlFor="note">Maç Notu</label>
          <input id="note" className="field" placeholder="90+3'te döndü, Penaltılar..." maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>

        {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Vazgeç</button>
          <button type="submit" className="btn btn-primary">Kaydet</button>
        </div>
      </form>
    </Modal>
  )
}
