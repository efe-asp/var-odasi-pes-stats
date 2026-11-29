import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'
import type { AppData, Match, Mode, Player, Team } from '../src/types'

const DATA_DIR = path.resolve(process.cwd(), 'data')
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true })
}

const DB_PATH = path.join(DATA_DIR, 'var_odasi.db')
const db = new DatabaseSync(DB_PATH)

// Pragmas for performance and integrity
db.exec('PRAGMA journal_mode = WAL;')
db.exec('PRAGMA foreign_keys = ON;')

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    dreamTeam TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS teams (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    logo TEXT NOT NULL,
    stadium TEXT,
    squad TEXT
  );

  CREATE TABLE IF NOT EXISTS matches (
    id TEXT PRIMARY KEY,
    mode TEXT NOT NULL,
    week INTEGER NOT NULL,
    homeId TEXT NOT NULL,
    awayId TEXT NOT NULL,
    homeTeamId TEXT,
    awayTeamId TEXT,
    homeScore INTEGER NOT NULL,
    awayScore INTEGER NOT NULL,
    homeLineup TEXT,
    awayLineup TEXT,
    note TEXT,
    date TEXT,
    venue TEXT,
    events TEXT,
    createdAt INTEGER NOT NULL
  );
`)

// Migration: mevcut veritabanında eksik kolonları ekle
for (const alter of [
  'ALTER TABLE teams ADD COLUMN stadium TEXT',
  'ALTER TABLE teams ADD COLUMN squad TEXT',
  'ALTER TABLE matches ADD COLUMN homeLineup TEXT',
  'ALTER TABLE matches ADD COLUMN awayLineup TEXT',
]) {
  try {
    db.exec(alter)
  } catch {
    // Zaten var, yoksay
  }
}
try {
  db.prepare(`UPDATE teams SET stadium = 'Papara Park' WHERE id = 't-trabzon' AND (stadium IS NULL OR stadium = 'Şenol Güneş Spor Kompleksi')`).run()
  db.prepare(`UPDATE teams SET stadium = 'Ali Sami Yen Spor Kompleksi RAMS Park' WHERE id = 't-gs' AND (stadium IS NULL OR stadium = 'NEF Stadyumu')`).run()
  db.prepare(`UPDATE teams SET stadium = 'Chobani Stadyumu FB Şükrü Saracoğlu Spor Kompleksi' WHERE id = 't-fb' AND (stadium IS NULL OR stadium = 'Ülker Stadyumu')`).run()
  db.prepare(`UPDATE teams SET stadium = 'Beşiktaş Park (Tüpraş Stadyumu)' WHERE id = 't-bjk' AND (stadium IS NULL OR stadium = 'Tüpraş Stadyumu')`).run()
  db.prepare(`UPDATE teams SET stadium = 'Spotify Camp Nou' WHERE id = 't-fcb' AND (stadium IS NULL OR stadium = 'Estadi Olímpic Lluís Companys')`).run()
} catch {
  // yoksay
}
const crest = (id: number, ext: 'svg' | 'png' = 'svg') => `https://crests.football-data.org/${id}.${ext}`

const defaultTeams: Team[] = [
  { id: 't-trabzon', name: 'Trabzonspor', logo: crest(998), stadium: 'Papara Park' },
  { id: 't-gs', name: 'Galatasaray', logo: crest(610), stadium: 'Ali Sami Yen Spor Kompleksi RAMS Park' },
  { id: 't-fb', name: 'Fenerbahçe', logo: crest(611), stadium: 'Chobani Stadyumu FB Şükrü Saracoğlu Spor Kompleksi' },
  { id: 't-bjk', name: 'Beşiktaş', logo: crest(549), stadium: 'Beşiktaş Park (Tüpraş Stadyumu)' },
  { id: 't-rm', name: 'Real Madrid', logo: crest(86), stadium: 'Santiago Bernabéu' },
  { id: 't-fcb', name: 'Barcelona', logo: crest(81), stadium: 'Spotify Camp Nou' },
  { id: 't-mc', name: 'Manchester City', logo: crest(65, 'png'), stadium: 'Etihad Stadium' },
]

const defaultPlayers: Player[] = [
  { id: 'p-efe', name: 'Efe', dreamTeam: 'Efe FC' },
  { id: 'p-rakip', name: 'Rakip', dreamTeam: 'Rakip United' },
]

// Seed default data if empty
const teamCount = (db.prepare('SELECT count(*) as count FROM teams').get() as { count: number }).count
if (teamCount === 0) {
  const insertTeam = db.prepare('INSERT INTO teams (id, name, logo, stadium) VALUES (?, ?, ?, ?)')
  for (const t of defaultTeams) {
    insertTeam.run(t.id, t.name, t.logo, t.stadium ?? null)
  }
}

const playerCount = (db.prepare('SELECT count(*) as count FROM players').get() as { count: number }).count
if (playerCount === 0) {
  const insertPlayer = db.prepare('INSERT INTO players (id, name, dreamTeam) VALUES (?, ?, ?)')
  for (const p of defaultPlayers) {
    insertPlayer.run(p.id, p.name, p.dreamTeam)
  }
}

const modeMeta = db.prepare('SELECT value FROM meta WHERE key = ?').get('mode') as { value: string } | undefined
if (!modeMeta) {
  db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)').run('mode', 'dream')
}

export function getFullData(): { mode: Mode; data: AppData } {
  const modeRow = db.prepare('SELECT value FROM meta WHERE key = ?').get('mode') as { value: string } | undefined
  const mode: Mode = modeRow?.value === 'custom' ? 'custom' : 'dream'

  const players = db.prepare('SELECT id, name, dreamTeam FROM players').all() as unknown as Player[]
  const rawTeams = db.prepare('SELECT id, name, logo, stadium, squad FROM teams').all() as any[]
  const teams: Team[] = rawTeams.map((t) => ({
    id: t.id,
    name: t.name,
    logo: t.logo,
    stadium: t.stadium || undefined,
    squad: t.squad ? JSON.parse(t.squad) : undefined,
  }))
  
  const rawMatches = db.prepare('SELECT * FROM matches ORDER BY createdAt ASC').all() as any[]
  const matches: Match[] = rawMatches.map((m) => ({
    id: m.id,
    mode: m.mode as Mode,
    week: Number(m.week),
    homeId: m.homeId,
    awayId: m.awayId,
    homeTeamId: m.homeTeamId || undefined,
    awayTeamId: m.awayTeamId || undefined,
    homeScore: Number(m.homeScore),
    awayScore: Number(m.awayScore),
    homeLineup: m.homeLineup ? JSON.parse(m.homeLineup) : undefined,
    awayLineup: m.awayLineup ? JSON.parse(m.awayLineup) : undefined,
    note: m.note || '',
    date: m.date || undefined,
    venue: m.venue || undefined,
    events: m.events ? JSON.parse(m.events) : undefined,
    createdAt: Number(m.createdAt),
  }))

  return {
    mode,
    data: {
      players,
      teams,
      matches,
    },
  }
}

export function setMode(mode: Mode) {
  db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').run('mode', mode)
}

export function addPlayer(player: Player) {
  db.prepare('INSERT INTO players (id, name, dreamTeam) VALUES (?, ?, ?)').run(player.id, player.name, player.dreamTeam)
}

export function updatePlayer(player: Player) {
  db.prepare('UPDATE players SET name = ?, dreamTeam = ? WHERE id = ?').run(player.name, player.dreamTeam, player.id)
}

export function deletePlayer(id: string) {
  db.prepare('DELETE FROM matches WHERE homeId = ? OR awayId = ?').run(id, id)
  db.prepare('DELETE FROM players WHERE id = ?').run(id)
}

export function addTeam(team: Team) {
  const squadJson = team.squad ? JSON.stringify(team.squad) : null
  db.prepare('INSERT INTO teams (id, name, logo, stadium, squad) VALUES (?, ?, ?, ?, ?)').run(team.id, team.name, team.logo, team.stadium ?? null, squadJson)
}

export function updateTeam(team: Team) {
  const squadJson = team.squad ? JSON.stringify(team.squad) : null
  db.prepare('UPDATE teams SET name = ?, logo = ?, stadium = ?, squad = ? WHERE id = ?').run(team.name, team.logo, team.stadium ?? null, squadJson, team.id)
}

export function deleteTeam(id: string): boolean {
  const matchWithTeam = db.prepare('SELECT id FROM matches WHERE homeTeamId = ? OR awayTeamId = ? LIMIT 1').get(id, id)
  if (matchWithTeam) return false

  db.prepare('DELETE FROM teams WHERE id = ?').run(id)
  return true
}

export function saveMatch(match: Match) {
  const eventsJson = match.events ? JSON.stringify(match.events) : null
  const homeLineupJson = match.homeLineup ? JSON.stringify(match.homeLineup) : null
  const awayLineupJson = match.awayLineup ? JSON.stringify(match.awayLineup) : null
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO matches (
      id, mode, week, homeId, awayId, homeTeamId, awayTeamId, homeScore, awayScore, homeLineup, awayLineup, note, date, venue, events, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  stmt.run(
    match.id,
    match.mode,
    match.week,
    match.homeId,
    match.awayId,
    match.homeTeamId || null,
    match.awayTeamId || null,
    match.homeScore,
    match.awayScore,
    homeLineupJson,
    awayLineupJson,
    match.note || '',
    match.date || null,
    match.venue || null,
    eventsJson,
    match.createdAt
  )
}

export function deleteMatch(id: string) {
  db.prepare('DELETE FROM matches WHERE id = ?').run(id)
}

export function resetSeason(keepPlayers: boolean) {
  db.prepare('DELETE FROM matches').run()
  if (!keepPlayers) {
    db.prepare('DELETE FROM players').run()
    const insertPlayer = db.prepare('INSERT INTO players (id, name, dreamTeam) VALUES (?, ?, ?)')
    for (const p of defaultPlayers) {
      insertPlayer.run(p.id, p.name, p.dreamTeam)
    }
  }
}

export function importAll(payload: { mode: Mode; data: AppData }) {
  // Use a transaction to replace all
  db.exec('BEGIN TRANSACTION;')
  try {
    db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').run('mode', payload.mode || 'dream')
    
    db.prepare('DELETE FROM players').run()
    if (payload.data.players && Array.isArray(payload.data.players)) {
      const insP = db.prepare('INSERT INTO players (id, name, dreamTeam) VALUES (?, ?, ?)')
      for (const p of payload.data.players) {
        insP.run(p.id, p.name, p.dreamTeam || '')
      }
    }

    if (payload.data.teams && Array.isArray(payload.data.teams) && payload.data.teams.length > 0) {
      db.prepare('DELETE FROM teams').run()
      const insT = db.prepare('INSERT INTO teams (id, name, logo, stadium, squad) VALUES (?, ?, ?, ?, ?)')
      for (const t of payload.data.teams) {
        insT.run(t.id, t.name, t.logo || '', t.stadium ?? null, t.squad ? JSON.stringify(t.squad) : null)
      }
    }

    db.prepare('DELETE FROM matches').run()
    if (payload.data.matches && Array.isArray(payload.data.matches)) {
      for (const m of payload.data.matches) {
        saveMatch(m)
      }
    }

    db.exec('COMMIT;')
    return true
  } catch (err) {
    db.exec('ROLLBACK;')
    console.error('Import error:', err)
    return false
  }
}
