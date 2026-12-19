// Per-page document title and meta description (#156).
import { useEffect } from 'react'

const SITE = 'AI Atlas'
const DEFAULT_DESC =
  'A visual field guide to working with AI: trade-offs, failure modes and metrics.'

function setDescription(text: string) {
  let m = document.querySelector<HTMLMetaElement>('meta[name="description"]')
  if (!m) {
    m = document.createElement('meta')
    m.name = 'description'
    document.head.appendChild(m)
  }
  m.content = text
}

/** Sets "<page> · AI Atlas" (or just "AI Atlas" with no page) and the description. */
export function usePageTitle(page?: string, description?: string) {
  useEffect(() => {
    document.title = page ? `${page} · ${SITE}` : SITE
    setDescription(description ?? DEFAULT_DESC)
  }, [page, description])
}

const FIXED: Record<string, string> = {
  '/tracks': 'Tracks',
  '/areas': 'Areas',
  '/progress': 'Your progress',
  '/models': 'Choosing a model',
  '/about': 'About',
  '/playground': 'Playground',
  '/compare': 'Compare',
}

/** Title for non-lesson routes; lessons set their own. */
export const routeTitle = (path: string) =>
  FIXED[path] ?? (path.startsWith('/tracks/') ? 'Track' : undefined)
