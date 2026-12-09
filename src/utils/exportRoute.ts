import type { RouteWithStops } from '../types'

export interface RouteExport {
  version: 1
  exported_at: string
  route: {
    name: string
    stops: Array<{
      position: number
      lat: number
      lng: number
      accuracy: number | null
      note: string | null
    }>
  }
}

export function toExportJson(route: RouteWithStops): RouteExport {
  return {
    version: 1,
    exported_at: new Date().toISOString(),
    route: {
      name: route.name,
      stops: [...route.stops]
        .sort((a, b) => a.position - b.position)
        .map((s) => ({
          position: s.position,
          lat: s.lat,
          lng: s.lng,
          accuracy: s.accuracy,
          note: s.note,
        })),
    },
  }
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function toGpx(route: RouteWithStops): string {
  const stops = [...route.stops].sort((a, b) => a.position - b.position)
  const wpts = stops
    .map(
      (s) => `  <wpt lat="${s.lat}" lon="${s.lng}">
    <name>Box ${s.position}</name>
    ${s.note ? `<desc>${escapeXml(s.note)}</desc>` : ''}
  </wpt>`,
    )
    .join('\n')

  const trkpts = stops
    .map((s) => `      <trkpt lat="${s.lat}" lon="${s.lng}"></trkpt>`)
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Dropi">
  <metadata><name>${escapeXml(route.name)}</name></metadata>
${wpts}
  <trk>
    <name>${escapeXml(route.name)}</name>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>`
}

export function downloadText(filename: string, text: string, mime: string): void {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function parseImportJson(raw: string): RouteExport {
  const data = JSON.parse(raw) as RouteExport
  if (!data?.route?.name || !Array.isArray(data.route.stops)) {
    throw new Error('Invalid Dropi route file')
  }
  return data
}
