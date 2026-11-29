import { useState, useEffect, useCallback } from 'react'
import { GEMINI_KEY_LS, getGeminiKey } from '../lib/gemini'

export function useGeminiKey() {
  const [key, setKeyState] = useState(() => getGeminiKey())

  const setKey = useCallback((k: string) => {
    const cleaned = k.trim()
    localStorage.setItem(GEMINI_KEY_LS, cleaned)
    setKeyState(cleaned)
    window.dispatchEvent(new Event('gemini-key-changed'))
  }, [])

  useEffect(() => {
    const handler = () => setKeyState(getGeminiKey())
    window.addEventListener('gemini-key-changed', handler)
    return () => window.removeEventListener('gemini-key-changed', handler)
  }, [])

  return { key, setKey, hasKey: key.trim().length > 0 }
}
