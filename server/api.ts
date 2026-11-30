import fs from 'node:fs'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import {
  addPlayer,
  addTeam,
  deleteMatch,
  deletePlayer,
  deleteTeam,
  getFullData,
  importAll,
  resetSeason,
  saveMatch,
  setMode,
  updatePlayer,
  updateTeam,
} from './db.ts'
import { fetchStadiumFromTransfermarkt } from './stadium.ts'

function readBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => chunks.push(chunk))
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8')
      if (!raw) return resolve({})
      try {
        resolve(JSON.parse(raw))
      } catch (err) {
        reject(err)
      }
    })
    req.on('error', reject)
  })
}

function sendJson(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(data))
}

function normalizeFolderKey(name: string): string {
  return name
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLowerCase()
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/ı/g, 'i')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function readTeamFolderPlayers(teamName: string): { found: boolean; players: { name: string; photo: string }[] } {
  const rootDir = path.resolve(process.cwd(), 'takımlar')
  if (!fs.existsSync(rootDir)) return { found: false, players: [] }

  const targetKey = normalizeFolderKey(teamName)
  if (!targetKey) return { found: false, players: [] }

  const entries = fs.readdirSync(rootDir, { withFileTypes: true })
  const matchDir = entries.find((e) => e.isDirectory() && normalizeFolderKey(e.name) === targetKey)
  if (!matchDir) return { found: false, players: [] }

  const folderPath = path.join(rootDir, matchDir.name)
  const slug = targetKey.replace(/\s+/g, '_')
  const publicDir = path.resolve(process.cwd(), 'public', 'players', slug)
  fs.mkdirSync(publicDir, { recursive: true })

  const files = fs
    .readdirSync(folderPath, { withFileTypes: true })
    .filter((f) => f.isFile() && /\.(png|jpe?g|webp)$/i.test(f.name))
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'))

  const players = files.map((f) => {
    const src = path.join(folderPath, f.name)
    const dest = path.join(publicDir, f.name)
    fs.copyFileSync(src, dest)
    const name = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
    return {
      name,
      photo: `/players/${slug}/${encodeURIComponent(f.name)}`,
    }
  })

  return { found: players.length > 0, players }
}

async function handleApi(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const rawUrl = req.url || ''
  const url = rawUrl.split('?')[0]
  if (!url.startsWith('/api/')) return next()

  const method = (req.method || 'GET').toUpperCase()

  try {
    if (method === 'GET' && url === '/api/team-folder-squad') {
      const query = new URL(rawUrl, 'http://localhost').searchParams
      const teamName = query.get('name') ?? ''
      return sendJson(res, 200, readTeamFolderPlayers(teamName))
    }

    if (method === 'GET' && url === '/api/data') {
      return sendJson(res, 200, getFullData())
    }

    if (method === 'POST' && url === '/api/mode') {
      const body = await readBody(req)
      setMode(body.mode === 'custom' ? 'custom' : 'dream')
      return sendJson(res, 200, { ok: true })
    }

    if (method === 'POST' && url === '/api/players') {
      const body = await readBody(req)
      addPlayer(body)
      return sendJson(res, 200, { ok: true })
    }

    if (method === 'PUT' && url === '/api/players') {
      const body = await readBody(req)
      updatePlayer(body)
      return sendJson(res, 200, { ok: true })
    }

    if (method === 'DELETE' && url.startsWith('/api/players/')) {
      const id = decodeURIComponent(url.slice('/api/players/'.length))
      deletePlayer(id)
      return sendJson(res, 200, { ok: true })
    }

    if (method === 'GET' && url === '/api/stadium') {
      const parsed = new URL(req.url || '', 'http://localhost')
      const name = parsed.searchParams.get('name') || ''
      if (!name.trim()) return sendJson(res, 200, { stadium: null })
      const stadium = await fetchStadiumFromTransfermarkt(name.trim())
      return sendJson(res, 200, { stadium })
    }

    if (method === 'POST' && url === '/api/teams') {
      const body = await readBody(req)
      if (!body.stadium && body.name) {
        body.stadium = (await fetchStadiumFromTransfermarkt(body.name)) || undefined
      }
      addTeam(body)
      return sendJson(res, 200, { ok: true, team: body })
    }

    if (method === 'PUT' && url === '/api/teams') {
      const body = await readBody(req)
      updateTeam(body)
      return sendJson(res, 200, { ok: true })
    }

    if (method === 'DELETE' && url.startsWith('/api/teams/')) {
      const id = decodeURIComponent(url.slice('/api/teams/'.length))
      const ok = deleteTeam(id)
      return sendJson(res, 200, { ok })
    }

    if (method === 'POST' && url === '/api/matches') {
      const body = await readBody(req)
      saveMatch(body)
      return sendJson(res, 200, { ok: true })
    }

    if (method === 'DELETE' && url.startsWith('/api/matches/')) {
      const id = decodeURIComponent(url.slice('/api/matches/'.length))
      deleteMatch(id)
      return sendJson(res, 200, { ok: true })
    }

    if (method === 'POST' && url === '/api/reset-season') {
      const body = await readBody(req)
      resetSeason(Boolean(body.keepPlayers))
      return sendJson(res, 200, getFullData())
    }

    if (method === 'POST' && url === '/api/import') {
      const body = await readBody(req)
      const ok = importAll(body)
      return sendJson(res, ok ? 200 : 400, { ok })
    }

    return sendJson(res, 404, { error: 'Not found' })
  } catch (err) {
    console.error('API Error:', err)
    return sendJson(res, 500, { error: 'Internal server error' })
  }
}

export function sqliteApiPlugin(): Plugin {
  return {
    name: 'var-odasi-sqlite-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        void handleApi(req, res, next)
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        void handleApi(req, res, next)
      })
    },
  }
}
