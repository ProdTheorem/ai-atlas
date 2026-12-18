// Theme choice (issue #130): which look is on, saved in localStorage. The looks themselves are CSS tokens in themes.css.
export const THEMES = [
  { id: 'refined', label: 'Refined', note: 'dark purple' },
  { id: 'paper', label: 'Paper atlas', note: 'light, serif' },
  { id: 'dusk', label: 'Dusk ink', note: 'dark, serif' },
] as const
export type ThemeId = (typeof THEMES)[number]['id']
export const DEFAULT_THEME: ThemeId = 'refined'
export const THEME_KEY = 'atlas.theme'

/** Every theme block in themes.css must define each of these (tests/themes.test.ts checks it). */
export const THEME_TOKENS = [
  'bg',
  'surface',
  'surface-2',
  'line',
  'line-2',
  'text',
  'text-strong',
  'muted',
  'accent',
  'accent-soft',
  'on-accent',
  'ok',
  'ok-bg',
  'ok-line',
  'ok-ink',
  'bad',
  'bad-bg',
  'bad-line',
  'bad-ink',
  'warn',
  'working-bg',
  'font',
  'head',
  'head-weight',
  'h1-size',
  'h2-size',
  'tr',
  'radius',
  'radius-sm',
  'radius-pill',
  'gap',
  'pad',
  'card-border',
  'map-bg',
  'map-line',
  'sky-dot',
  'link-w',
  'link-dash',
  'node-stroke',
  'node-stroke-w',
  'node-open-fill',
  'node-slash',
  'bar-without',
  'bar-with',
  'tick',
  'side-w',
  'area-foundations',
  'area-specification',
  'area-context',
  'area-tooling',
  'area-orchestration',
  'area-evaluation',
  'area-safety',
  'area-models',
  'area-operations',
  'area-workflow',
] as const

const isTheme = (v: unknown): v is ThemeId => THEMES.some((t) => t.id === v)

/** The saved theme; on a first visit a light-mode system gets Paper atlas, anything else Refined. */
export function initialTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (isTheme(saved)) return saved
  } catch {
    /* storage blocked: fall through */
  }
  try {
    if (window.matchMedia?.('(prefers-color-scheme: light)').matches) return 'paper'
  } catch {
    /* no matchMedia */
  }
  return DEFAULT_THEME
}

/** Put the theme on the root element; with `save` it is remembered for next visit. */
export function applyTheme(id: ThemeId, save = false) {
  document.documentElement.dataset.theme = id
  if (!save) return
  try {
    localStorage.setItem(THEME_KEY, id)
  } catch {
    /* storage blocked: the choice lasts this visit only */
  }
}
