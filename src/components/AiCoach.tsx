import { useEffect, useRef, useState } from 'react'
import { Bot, Send, Trash2, X } from 'lucide-react'
import { useStore } from '../store'
import { useGeminiKey } from '../hooks/useGeminiKey'
import { geminiGenerateContent, extractText, PRIMARY_GEMINI_MODEL } from '../lib/gemini'
import { computeStandings, headToHead } from '../lib/stats'

interface ChatMsg {
  role: 'user' | 'model'
  text: string
}

const CHAT_LS = 'var_odasi_chat_history'

const CHIPS = [
  'Rakip Napoli aldı, ne alayım?',
  'En formda takımım hangisi?',
  'Ezeli rekabet analizimiz',
  'Şampiyonluk şansım nedir?',
]

function buildContext(
  players: ReturnType<typeof useStore>['players'],
  teams: ReturnType<typeof useStore>['teams'],
  allMatches: ReturnType<typeof useStore>['allMatches'],
  mode: ReturnType<typeof useStore>['mode']
): string {
  const standings = computeStandings(players, allMatches)
  const modeLabel = mode === 'custom' ? 'Özgün Takım' : 'Rüya Takım'

  const lines: string[] = []
  lines.push(`=== VAR ODASI VERİTABANI (${new Date().toLocaleDateString('tr-TR')}) ===`)
  lines.push(`Mod: ${modeLabel}`)
  lines.push('')

  // Players
  lines.push('--- OYUNCULAR ---')
  for (const p of players) {
    lines.push(`• ${p.name} (Rüya Takım: ${p.dreamTeam || 'yok'})`)
  }
  lines.push('')

  // Available teams
  if (teams.length > 0) {
    lines.push('--- TAKIMLAR ---')
    lines.push(teams.map((t) => t.name).join(', '))
    lines.push('')
  }

  // Standings
  lines.push('--- PUAN DURUMU ---')
  lines.push('Oyuncu      | O  | G  | B  | M  | AG | YG | AV | P')
  for (const row of standings) {
    lines.push(
      `${row.player.name.padEnd(12)}| ${String(row.o).padEnd(3)}| ${String(row.g).padEnd(3)}| ${String(row.b).padEnd(3)}| ${String(row.m).padEnd(3)}| ${String(row.ag).padEnd(3)}| ${String(row.yg).padEnd(3)}| ${String(row.av).padEnd(3)}| ${row.p}`
    )
  }
  lines.push('')

  // Head to head
  if (players.length >= 2) {
    lines.push('--- KARŞILAŞTIRMALAR ---')
    for (let i = 0; i < players.length; i++) {
      for (let j = i + 1; j < players.length; j++) {
        const a = players[i]
        const b = players[j]
        const h2h = headToHead(a.id, b.id, allMatches)
        if (h2h.total > 0) {
          lines.push(
            `${a.name} vs ${b.name}: ${h2h.total} maç | ${a.name} ${h2h.aWins}G-${h2h.draws}B-${h2h.bWins}M ${b.name} | Goller: ${h2h.aGoals}-${h2h.bGoals}`
          )
        }
      }
    }
    lines.push('')
  }

  // Recent matches (last 15)
  const recent = [...allMatches]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 15)
  if (recent.length > 0) {
    lines.push('--- SON MAÇLAR ---')
    for (const m of recent) {
      const hp = players.find((p) => p.id === m.homeId)?.name ?? '?'
      const ap = players.find((p) => p.id === m.awayId)?.name ?? '?'
      const ht = m.homeTeamId ? (teams.find((t) => t.id === m.homeTeamId)?.name ?? '?') : (players.find((p) => p.id === m.homeId)?.dreamTeam ?? '?')
      const at = m.awayTeamId ? (teams.find((t) => t.id === m.awayTeamId)?.name ?? '?') : (players.find((p) => p.id === m.awayId)?.dreamTeam ?? '?')
      lines.push(`Hafta ${m.week}: ${hp}(${ht}) ${m.homeScore}-${m.awayScore} ${ap}(${at})${m.note ? ' | Not: ' + m.note : ''}`)
    }
  }

  return lines.join('\n')
}

interface Props {
  onClose: () => void
}

export default function AiCoach({ onClose }: Props) {
  const { players, teams, allMatches, mode } = useStore()
  const { key: geminiKey, hasKey } = useGeminiKey()
  const [messages, setMessages] = useState<ChatMsg[]>(() => {
    try {
      const saved = localStorage.getItem(CHAT_LS)
      return saved ? (JSON.parse(saved) as ChatMsg[]) : []
    } catch {
      return []
    }
  })
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    localStorage.setItem(CHAT_LS, JSON.stringify(messages))
  }, [messages])

  const sendMessage = async (text: string) => {
    if (!text.trim() || !hasKey || loading) return
    const userMsg: ChatMsg = { role: 'user', text: text.trim() }
    const newMessages = [...messages, userMsg]
    setMessages(newMessages)
    setInput('')
    setLoading(true)

    try {
      const context = buildContext(players, teams, allMatches, mode)
      const systemInstruction = `Sen VAR ODASI'nın yapay zeka futbol koçusun. Kullanıcıların PES/eFootball arkadaş ligini analiz ediyorsun. Türkçe cevap ver. Kısa ve net ol, emoji kullanabilirsin. İşte güncel veri:\n\n${context}`

      // Build Gemini contents from history
      const contents = newMessages.map((m) => ({
        role: m.role,
        parts: [{ text: m.text }],
      }))

      const resp = await geminiGenerateContent(geminiKey, PRIMARY_GEMINI_MODEL, {
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
      })

      const reply = extractText(resp)
      setMessages((prev) => [...prev, { role: 'model', text: reply }])
    } catch (err) {
      console.error('AI Koç Gemini API hatası:', err)
      const errMsg = err instanceof Error ? err.message : String(err)
      setMessages((prev) => [...prev, { role: 'model', text: `❌ Hata: ${errMsg}` }])
    } finally {
      setLoading(false)
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }

  const clearChat = () => {
    setMessages([])
    localStorage.removeItem(CHAT_LS)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end p-4 sm:items-center sm:justify-end"
      style={{ pointerEvents: 'none' }}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        style={{ pointerEvents: 'auto' }}
        onClick={onClose}
        aria-label="Kapat"
      />

      {/* Panel */}
      <div
        className="relative flex flex-col rounded-2xl border border-white/10 shadow-2xl"
        style={{
          pointerEvents: 'auto',
          width: '400px',
          height: '620px',
          background: 'linear-gradient(135deg, rgba(10,18,64,0.97) 0%, rgba(12,40,212,0.92) 100%)',
          backdropFilter: 'blur(20px)',
        }}
      >
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan/20">
            <Bot size={18} className="text-cyan" />
          </div>
          <div className="flex-1">
            <div className="text-sm font-bold text-white">VAR Asistanı / AI Koç</div>
            <div className="text-xs text-white/50">Veritabanına bağlı · Gemini 3.8 Flash</div>
          </div>
          <button
            onClick={clearChat}
            className="rounded-lg p-1.5 text-white/40 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Sohbeti temizle"
            title="Sohbeti temizle"
          >
            <Trash2 size={15} />
          </button>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/40 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Kapat"
          >
            <X size={16} />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-white/10">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-center">
              <Bot size={40} className="text-cyan/40" />
              <p className="text-sm text-white/50">
                Merhaba! Ligi analiz etmemi, takım önermemi veya istatistik sorularını yanıtlamamı ister misin?
              </p>
              {!hasKey && (
                <p className="text-xs text-amber-400 bg-amber-400/10 border border-amber-400/20 rounded-lg px-3 py-2">
                  ⚠️ Ayarlar'dan Gemini API anahtarı girin
                </p>
              )}
            </div>
          )}
          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-cyan text-[#06124a] font-medium rounded-br-sm'
                    : 'bg-white/10 text-white rounded-bl-sm'
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-white/10 rounded-2xl rounded-bl-sm px-4 py-3">
                <div className="flex gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan/60 animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan/60 animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan/60 animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Quick Chips */}
        <div className="flex flex-wrap gap-1.5 px-4 py-2 border-t border-white/5">
          {CHIPS.map((chip) => (
            <button
              key={chip}
              onClick={() => sendMessage(chip)}
              disabled={loading || !hasKey}
              className="rounded-full border border-white/15 px-3 py-1 text-xs text-white/70 transition-colors hover:border-cyan/50 hover:bg-cyan/10 hover:text-cyan disabled:opacity-40"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Input */}
        <div className="flex gap-2 border-t border-white/10 px-4 py-3">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(input) } }}
            placeholder={hasKey ? 'Bir şey sor...' : 'API anahtarı gerekli'}
            disabled={!hasKey || loading}
            className="flex-1 rounded-xl bg-white/10 px-4 py-2.5 text-sm text-white placeholder-white/30 outline-none border border-white/10 focus:border-cyan/50 transition-colors disabled:opacity-50"
          />
          <button
            onClick={() => sendMessage(input)}
            disabled={!input.trim() || !hasKey || loading}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan text-[#06124a] transition-opacity disabled:opacity-40"
            aria-label="Gönder"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}
