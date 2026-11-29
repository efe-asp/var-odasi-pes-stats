import { useEffect, useState } from 'react'
import AiCoach from './components/AiCoach'
import MatchModal from './components/MatchModal'
import Navbar from './components/Navbar'
import Dashboard from './pages/Dashboard'
import Fixtures from './pages/Fixtures'
import LiveMatch from './pages/LiveMatch'
import Settings from './pages/Settings'
import Standings from './pages/Standings'
import Stats from './pages/Stats'
import Teams from './pages/Teams'
import { NavContext } from './nav'
import TeamDetail from './pages/TeamDetail'
import { useStore } from './store'
import type { Match, Tab } from './types'
import { applyTheme, getStoredThemeId, getThemeById } from './hooks/useTheme'

interface ModalState {
  match: Match | null
  week: number
}

export default function App() {
  const { matches } = useStore()
  const [tab, setTab] = useState<Tab>('dashboard')
  const [modal, setModal] = useState<ModalState | null>(null)

  // Tema başlat
  useEffect(() => {
    applyTheme(getThemeById(getStoredThemeId()))
  }, [])
  const [teamId, setTeamId] = useState<string | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [aiOpen, setAiOpen] = useState(false)

  const detail = matches.find((m) => m.id === detailId) ?? null
  const fullBleed = (tab === 'fixtures' && !teamId && !detail) || tab === 'live'
  const openAdd = (week = 1) => setModal({ match: null, week })
  const openEdit = (match: Match) => setModal({ match, week: match.week })

  const goTab = (t: Tab) => {
    setTab(t)
    setTeamId(null)
    setDetailId(null)
    window.scrollTo(0, 0)
  }
  const nav = {
    openTeam: (id: string) => {
      setTeamId(id)
      window.scrollTo(0, 0)
    },
    openMatch: (id: string) => {
      setTeamId(null)
      setTab('fixtures')
      setDetailId(id)
      window.scrollTo(0, 0)
    },
  }

  return (
    <NavContext.Provider value={nav}>
      <div className="min-h-screen">
        <Navbar tab={tab} onTab={goTab} onAiCoach={() => setAiOpen(true)} />
        <main className={fullBleed ? '' : 'mx-auto max-w-7xl px-4 sm:px-6 py-8'}>
          {teamId ? (
            <TeamDetail key={teamId} teamId={teamId} onBack={() => setTeamId(null)} />
          ) : (
            <>
              {tab === 'dashboard' && <Dashboard onAdd={() => openAdd()} onTab={goTab} />}
              {tab === 'standings' && <Standings />}
              {tab === 'fixtures' && <Fixtures onAdd={openAdd} onEdit={openEdit} detail={detail} setDetail={(m) => setDetailId(m?.id ?? null)} />}
              {tab === 'teams' && <Teams />}
              {tab === 'stats' && <Stats />}
              {tab === 'settings' && <Settings />}
              {tab === 'live' && <LiveMatch onDone={() => goTab('fixtures')} />}
            </>
          )}
        </main>
        {modal && <MatchModal match={modal.match} defaultWeek={modal.week} onClose={() => setModal(null)} />}
        {aiOpen && <AiCoach onClose={() => setAiOpen(false)} />}
      </div>
    </NavContext.Provider>
  )
}
