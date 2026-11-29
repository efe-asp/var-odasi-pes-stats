import { createContext, useContext } from 'react'

interface Nav {
  openTeam: (teamId: string) => void
  openMatch: (matchId: string) => void
}

export const NavContext = createContext<Nav | null>(null)

export const useNav = () => useContext(NavContext)
