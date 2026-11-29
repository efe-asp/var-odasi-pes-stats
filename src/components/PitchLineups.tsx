import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { getCoach } from '../data/squads'
import { loadLineupImages, saveLineupImages } from '../lib/imageStore'
import type { Match, Team } from '../types'

interface Props {
  match?: Match
  homeTitle?: string
  awayTitle?: string
  homeTeam?: Team
  awayTeam?: Team
}

type Kit = 'home' | 'away' | 'gkHome' | 'gkAway'
type P = { id: string; name: string; x: number; y: number; kit: Kit; c?: boolean }

const W = 1406
const H = 792

const starters: P[] = (
  [
    ['Robertson', 352, 195],
    ['Henderson', 500, 220, 'home', true],
    ['Nunez', 628, 220],
    ['Van Dijk', 338, 305],
    ['Alisson', 218, 360, 'gkHome'],
    ['Fabinho', 488, 365],
    ['Gakpo', 622, 365],
    ['Konate', 317, 425],
    ['Elliott', 475, 510],
    ['Salah', 616, 510],
    ['Alexander-Arnold', 302, 560],
    ['Antony', 780, 220, 'away'],
    ['Fernandes', 908, 220, 'away', true],
    ['Dalot', 1056, 195, 'away'],
    ['Varane', 1070, 305, 'away'],
    ['Weghorst', 786, 365, 'away'],
    ['Casemiro', 921, 365, 'away'],
    ['De Gea', 1190, 365, 'gkAway'],
    ['Martinez', 1092, 425, 'away'],
    ['Rashford', 792, 510, 'away'],
    ['Fred', 933, 510, 'away'],
    ['Shaw', 1106, 560, 'away'],
  ] as [string, number, number, Kit?, boolean?][]
).map(([name, x, y, kit, c], i) => ({
  id: `s${i}`,
  name,
  x: (x / W) * 100,
  y: (y / H) * 100,
  kit: kit ?? 'home',
  ...(c ? { c: true } : {}),
}))

const homeSubs = ['Kelleher', 'Milner', 'Firmino', 'Jones', 'Jota', 'Tsimikas', 'Carvalho', 'Matip', 'Bajcetic']
const awaySubs = ['Garnacho', 'McTominay', 'Elanga', 'Wan-Bissaka', 'Sancho', 'Sabitzer', 'Malacia', 'Maguire', 'Heaton']

function useShowcaseStorage(storageKey: string, initialImgs: Record<string, string>, initialTexts: Record<string, string>) {
  const [imgs, setImgs] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem(`${storageKey}_imgs`)
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, string>
        // Keep user-uploaded data URLs, otherwise use latest team logos & coaches
        if (parsed.logoHome && !parsed.logoHome.startsWith('data:')) delete parsed.logoHome
        if (parsed.logoAway && !parsed.logoAway.startsWith('data:')) delete parsed.logoAway
        if (parsed.coachHome && !parsed.coachHome.startsWith('data:')) delete parsed.coachHome
        if (parsed.coachAway && !parsed.coachAway.startsWith('data:')) delete parsed.coachAway
        return { ...initialImgs, ...parsed }
      }
    } catch {
      // ignore
    }
    return initialImgs
  })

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
        if (cleaned.coachHome && !cleaned.coachHome.startsWith('data:')) delete cleaned.coachHome
        if (cleaned.coachAway && !cleaned.coachAway.startsWith('data:')) delete cleaned.coachAway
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

  const onPick = (id: string) => (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    if (!id.startsWith('logo')) {
      const nameFromFile = f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim()
      setTexts((p) => ({ ...p, [id]: nameFromFile }))
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result
        setImgs((p) => {
          const next = { ...p, [id]: dataUrl }
          void saveLineupImages(storageKey, next)
          return next
        })
      }
    }
    reader.readAsDataURL(f)
    e.target.value = ''
  }

  const onTextChange = (id: string, value: string) => {
    setTexts((p) => ({ ...p, [id]: value }))
  }

  return { imgs, onPick, texts, onTextChange }
}

function Slot({
  img,
  onPick,
  className,
  label,
  uploadedName,
  contain = false,
}: {
  img: string | undefined
  onPick: (e: ChangeEvent<HTMLInputElement>) => void
  className: string
  label: string
  uploadedName?: string
  contain?: boolean
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <div
      className={`group relative block overflow-hidden select-none ${className}`}
      title={uploadedName || undefined}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={onPick}
        aria-label={`${uploadedName || label} düzenle`}
      />
      {img ? (
        <img
          src={img}
          alt={uploadedName || label}
          className={`pointer-events-none h-full w-full ${contain ? 'object-contain' : 'object-cover object-top'}`}
        />
      ) : (
        <span className="pointer-events-none flex h-full w-full items-center justify-center text-[1.6cqw] font-bold text-muted-foreground/70">
          +
        </span>
      )}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="absolute bottom-[0.15cqw] left-1/2 -translate-x-1/2 cursor-pointer rounded bg-black/75 px-[0.45cqw] py-[0.12cqw] text-[0.65cqw] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100 hover:bg-black"
      >
        Düzenle
      </button>
    </div>
  )
}

function Editable({
  className,
  label,
  value,
  onChange,
}: {
  className: string
  label: string
  value?: string
  onChange?: (val: string) => void
}) {
  return (
    <span
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={label}
      onBlur={(e) => onChange?.(e.currentTarget.textContent ?? '')}
      className={`inline-block min-w-[3cqw] outline-hidden focus:ring-1 focus:ring-formation ${className}`}
    >
      {value ?? ''}
    </span>
  )
}

export default function PitchLineups({ match, homeTitle, awayTitle, homeTeam, awayTeam }: Props) {
  const storageKey = `fieldside_lineup_${match?.id ?? 'default'}`
  const homeCoach = getCoach(homeTeam?.name ?? homeTitle ?? '')
  const awayCoach = getCoach(awayTeam?.name ?? awayTitle ?? '')

  const initialImgs: Record<string, string> = {
    ...(homeTeam?.logo ? { logoHome: homeTeam.logo } : {}),
    ...(awayTeam?.logo ? { logoAway: awayTeam.logo } : {}),
    ...(homeCoach?.photo ? { coachHome: homeCoach.photo } : {}),
    ...(awayCoach?.photo ? { coachAway: awayCoach.photo } : {}),
  }

  const initialTexts: Record<string, string> = {
    ...(homeTitle ? { teamHome: homeTitle } : {}),
    ...(awayTitle ? { teamAway: awayTitle } : {}),
    ...(homeCoach?.name ? { coachHome: homeCoach.name } : {}),
    ...(awayCoach?.name ? { coachAway: awayCoach.name } : {}),
  }

  const { imgs, onPick, texts, onTextChange } = useShowcaseStorage(storageKey, initialImgs, initialTexts)

  return (
    <section className="w-full overflow-hidden rounded-3xl border border-white/10 bg-stage shadow-2xl">
      <div
        className="@container mx-auto w-full max-w-[1406px] bg-stage font-sans"
        style={{ containerType: 'inline-size' }}
      >
        <div
          className="relative w-full overflow-hidden"
          style={{ aspectRatio: `${W}/${H}` }}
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
            <Slot img={imgs['logoHome']} onPick={onPick('logoHome')} label="Ev sahibi logo" className="aspect-square h-[85%] bg-transparent" contain />
            <Editable
              label="Ev sahibi takım adı"
              value={texts['teamHome']}
              onChange={(v) => onTextChange('teamHome', v)}
              className="min-w-[15cqw] text-[2.1cqw] font-bold uppercase"
            />
          </div>
          <div className="flex h-full items-center gap-[1.2cqw] pr-[0.4cqw]">
            <Editable
              label="Deplasman takım adı"
              value={texts['teamAway']}
              onChange={(v) => onTextChange('teamAway', v)}
              className="min-w-[15cqw] text-right text-[2.1cqw] font-bold uppercase"
            />
            <Slot img={imgs['logoAway']} onPick={onPick('logoAway')} label="Deplasman logo" className="aspect-square h-[85%] bg-transparent" contain />
          </div>
        </div>
        <div
          className="absolute flex items-center justify-center bg-formation text-[1.5cqw] font-bold text-header"
          style={{ left: '9.6%', width: '7.4%', top: '16.9%', height: '4.2%' }}
        >
          <Editable
            label="Ev sahibi diziliş"
            value={texts['formHome'] ?? '4-3-3'}
            onChange={(v) => onTextChange('formHome', v)}
            className="text-center"
          />
        </div>
        <div
          className="absolute flex items-center justify-center bg-formation text-[1.5cqw] font-bold text-header"
          style={{ right: '9.4%', width: '7.4%', top: '16.9%', height: '4.2%' }}
        >
          <Editable
            label="Deplasman diziliş"
            value={texts['formAway'] ?? '4-3-3'}
            onChange={(v) => onTextChange('formAway', v)}
            className="text-center"
          />
        </div>

        {/* Starters */}
        {starters.map((p) => (
          <div key={p.id} className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
            <div className="relative">
              <Slot
                img={imgs[p.id]}
                onPick={onPick(p.id)}
                label={p.name}
                uploadedName={texts[p.id]}
                className="h-[6.3cqw] w-[6.3cqw] bg-transparent"
              />
              {p.c && (
                <span className="absolute -right-[1.8cqw] top-[2.3cqw] flex h-[1.3cqw] w-[1.3cqw] items-center justify-center rounded-full bg-muted-foreground text-[0.85cqw] font-bold text-pitch">
                  C
                </span>
              )}
            </div>
            <span className="inline-block min-h-[2cqw] min-w-[4.5cqw] select-none rounded-br-xl bg-card px-[0.7cqw] py-[0.2cqw] text-center font-lineup text-[1.1cqw] font-bold whitespace-nowrap text-header shadow-xs">
              {texts[p.id] ?? ''}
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
            { k: 'h', list: homeSubs },
            { k: 'a', list: awaySubs },
          ].map((side) => (
            <div key={side.k} className="flex flex-1 gap-[0.3cqw]">
              {side.list.map((n, i) => {
                const id = `${side.k}${i}`
                return (
                  <div key={id} className="flex flex-1 flex-col">
                    <div className="relative flex-1 bg-pitch">
                      <Slot img={imgs[id]} onPick={onPick(id)} label={n} uploadedName={texts[id]} className="absolute inset-0" />
                    </div>
                    <span className="block min-h-[1.5cqw] select-none rounded-br-xl bg-card px-[0.2cqw] text-center font-lineup text-[0.8cqw] font-bold whitespace-nowrap text-header">
                      {texts[id] ?? ''}
                    </span>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
        </div>

        {/* Teknik Direktör */}
        <div className="px-[4.6%] pb-[2.2cqw] -mt-[1.4cqw]">
          <div className="mx-auto flex w-fit items-center justify-center bg-header px-[1.4cqw] py-[0.35cqw] font-lineup text-[1.35cqw] font-bold tracking-wide text-header-foreground">
            TEKNİK DİREKTÖR
          </div>
          <div className="flex items-center justify-between gap-[1.4cqw] bg-header px-[0.5cqw] py-[0.45cqw]">
            <div className="flex flex-1 items-center gap-[1cqw]">
              <Slot
                img={imgs['coachHome']}
                onPick={onPick('coachHome')}
                label="Ev sahibi teknik direktör"
                uploadedName={texts['coachHome']}
                className="h-[5.4cqw] w-[5.4cqw] shrink-0 bg-pitch"
              />
              <span className="inline-block min-h-[2.2cqw] min-w-[10cqw] select-none rounded-br-xl bg-card px-[0.8cqw] py-[0.3cqw] font-lineup text-[1.2cqw] font-bold whitespace-nowrap text-header shadow-xs">
                {texts['coachHome'] ?? ''}
              </span>
            </div>
            <div className="flex flex-1 items-center justify-end gap-[1cqw]">
              <span className="inline-block min-h-[2.2cqw] min-w-[10cqw] select-none rounded-br-xl bg-card px-[0.8cqw] py-[0.3cqw] text-right font-lineup text-[1.2cqw] font-bold whitespace-nowrap text-header shadow-xs">
                {texts['coachAway'] ?? ''}
              </span>
              <Slot
                img={imgs['coachAway']}
                onPick={onPick('coachAway')}
                label="Deplasman teknik direktör"
                uploadedName={texts['coachAway']}
                className="h-[5.4cqw] w-[5.4cqw] shrink-0 bg-pitch"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
