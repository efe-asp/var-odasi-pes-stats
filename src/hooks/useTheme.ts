const THEME_KEY = 'var_odasi_theme'

export interface ThemePreset {
  id: string
  label: string
  emoji: string
  // Navbar (biraz koyu)
  navFrom: string
  navVia: string
  navTo: string
  navBlack: string   // en üst siyah bar
  // Kartlar / panel (biraz açık)
  cardFrom: string
  cardVia: string
  cardTo: string
  cardSolid: string  // tek renkli koyu panel
  // Vurgu rengi (skor çizgisi, aktif sekme altı vs.)
  accent: string
  // Metin vurgu rengi (cyan yerine)
  accentText: string
}

export const THEMES: ThemePreset[] = [
  {
    id: 'blue',
    label: 'Mavi (Varsayılan)',
    emoji: '🔵',
    navBlack: '#030c2a',
    navFrom: '#1535cc',
    navVia: '#1e44e8',
    navTo: '#1535cc',
    cardFrom: '#0e22a0',
    cardVia: '#1535cc',
    cardTo: '#071066',
    cardSolid: '#091872',
    accent: '#2f5bff',
    accentText: '#19e3ff',
  },
  {
    id: 'emerald',
    label: 'Zümrüt Yeşil',
    emoji: '🟢',
    navBlack: '#021a0d',
    navFrom: '#065f46',
    navVia: '#047857',
    navTo: '#065f46',
    cardFrom: '#022c22',
    cardVia: '#064e3b',
    cardTo: '#011811',
    cardSolid: '#011f18',
    accent: '#10b981',
    accentText: '#6ee7b7',
  },
  {
    id: 'gold',
    label: 'Altın Sarı',
    emoji: '🟡',
    navBlack: '#1a1200',
    navFrom: '#78350f',
    navVia: '#92400e',
    navTo: '#78350f',
    cardFrom: '#451a03',
    cardVia: '#78350f',
    cardTo: '#27130a',
    cardSolid: '#2d1002',
    accent: '#f59e0b',
    accentText: '#fcd34d',
  },
  {
    id: 'purple',
    label: 'Mor',
    emoji: '🟣',
    navBlack: '#0d0320',
    navFrom: '#4c1d95',
    navVia: '#5b21b6',
    navTo: '#4c1d95',
    cardFrom: '#2e1065',
    cardVia: '#4c1d95',
    cardTo: '#1a0540',
    cardSolid: '#1e0a45',
    accent: '#8b5cf6',
    accentText: '#c4b5fd',
  },
  {
    id: 'crimson',
    label: 'Kırmızı',
    emoji: '🔴',
    navBlack: '#1a0303',
    navFrom: '#7f1d1d',
    navVia: '#991b1b',
    navTo: '#7f1d1d',
    cardFrom: '#450a0a',
    cardVia: '#7f1d1d',
    cardTo: '#270505',
    cardSolid: '#2e0606',
    accent: '#ef4444',
    accentText: '#fca5a5',
  },
  {
    id: 'slate',
    label: 'Gece Mavisi',
    emoji: '🌑',
    navBlack: '#020408',
    navFrom: '#1e293b',
    navVia: '#334155',
    navTo: '#1e293b',
    cardFrom: '#0f172a',
    cardVia: '#1e293b',
    cardTo: '#0a1020',
    cardSolid: '#0b1221',
    accent: '#38bdf8',
    accentText: '#7dd3fc',
  },
]

export function applyTheme(theme: ThemePreset) {
  const r = document.documentElement
  r.style.setProperty('--nav-black', theme.navBlack)
  r.style.setProperty('--nav-from', theme.navFrom)
  r.style.setProperty('--nav-via', theme.navVia)
  r.style.setProperty('--nav-to', theme.navTo)
  r.style.setProperty('--card-from', theme.cardFrom)
  r.style.setProperty('--card-via', theme.cardVia)
  r.style.setProperty('--card-to', theme.cardTo)
  r.style.setProperty('--card-solid', theme.cardSolid)
  r.style.setProperty('--theme-accent', theme.accent)
  r.style.setProperty('--theme-accent-text', theme.accentText)
}

export function getStoredThemeId(): string {
  return localStorage.getItem(THEME_KEY) ?? 'blue'
}

export function saveThemeId(id: string) {
  localStorage.setItem(THEME_KEY, id)
}

export function getThemeById(id: string): ThemePreset {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]
}
