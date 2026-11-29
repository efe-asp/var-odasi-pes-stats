const KNOWN_STADIUMS: Record<string, string> = {
  trabzonspor: 'Papara Park',
  galatasaray: 'Ali Sami Yen Spor Kompleksi RAMS Park',
  fenerbahce: 'Chobani Stadyumu FB Şükrü Saracoğlu Spor Kompleksi',
  fenerbahçe: 'Chobani Stadyumu FB Şükrü Saracoğlu Spor Kompleksi',
  besiktas: 'Beşiktaş Park (Tüpraş Stadyumu)',
  beşiktaş: 'Beşiktaş Park (Tüpraş Stadyumu)',
  'real madrid': 'Santiago Bernabéu',
  barcelona: 'Spotify Camp Nou',
  'manchester city': 'Etihad Stadium',
  'manchester united': 'Old Trafford',
  arsenal: 'Emirates Stadium',
  liverpool: 'Anfield',
  chelsea: 'Stamford Bridge',
  tottenham: 'Tottenham Hotspur Stadium',
  'bayern munih': 'Allianz Arena',
  'bayern münih': 'Allianz Arena',
  'bayern munchen': 'Allianz Arena',
  'bayern münchen': 'Allianz Arena',
  'borussia dortmund': 'Signal Iduna Park',
  inter: 'Giuseppe Meazza (San Siro)',
  milan: 'San Siro',
  juventus: 'Allianz Stadium',
  roma: 'Stadio Olimpico',
  lazio: 'Stadio Olimpico',
  napoli: 'Stadio Diego Armando Maradona',
  'paris saint-germain': 'Parc des Princes',
  psg: 'Parc des Princes',
  'atletico madrid': 'Cívitas Metropolitano',
  ajax: 'Johan Cruijff ArenA',
}

function normalizeKey(str: string) {
  return str.toLowerCase().replace(/['".,-]/g, ' ').replace(/\s+/g, ' ').trim()
}

export async function fetchStadiumFromTransfermarkt(teamName: string): Promise<string | null> {
  const norm = normalizeKey(teamName)
  if (KNOWN_STADIUMS[norm]) {
    return KNOWN_STADIUMS[norm]
  }

  try {
    const searchUrl = `https://www.transfermarkt.com.tr/schnellsuche/ergebnis/schnellsuche?query=${encodeURIComponent(teamName)}`
    const res = await fetch(searchUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7',
      },
    })
    if (!res.ok) return null
    const html = await res.text()

    // Search results row: look for the first stadion link: href="/.../stadion/verein/..."
    const m = html.match(/href=\"(\/[^\"]*\/stadion\/verein\/(\d+)[^\"]*)\"/i)
    if (!m) return null

    const stdUrl = `https://www.transfermarkt.com.tr${m[1]}`
    const stdRes = await fetch(stdUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7',
      },
    })
    if (!stdRes.ok) return null
    const stdHtml = await stdRes.text()

    // Title format: "<Club> - Stadyum - <Stadium> | Transfermarkt"
    const titleMatch = stdHtml.match(/<title>.*?-\s*Stad(?:yum|ion)\s*-\s*([^|]+)\|\s*Transfermarkt<\/title>/i)
    if (titleMatch) {
      return titleMatch[1].trim()
    }

    const fallbackMatch =
      stdHtml.match(/Stadyum adı:?<\/th>\s*<td[^>]*>([^<]+)/i) ||
      stdHtml.match(/Stadionname:?<\/th>\s*<td[^>]*>([^<]+)/i)
    return fallbackMatch ? fallbackMatch[1].trim() : null
  } catch (err) {
    console.error('Transfermarkt stadium fetch failed for:', teamName, err)
    return null
  }
}
