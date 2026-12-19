// App-wide left sidebar (issue #56): search over concept titles on top, then three sections by intent
// (issue #123): Explore (Map, Areas as a tree with counts, People & repos, Choosing a model), Learn
// (Tracks, which hold the goal paths) and You (Your progress). Folds away on wide screens; a menu
// button opens it on narrow ones.
import { searchConcepts } from './search.ts'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useMatch, useNavigate } from 'react-router-dom'
import type { Concept } from '../core/registry.ts'
import { CATEGORIES, type Category } from '../core/schema.ts'
import { AREA_COLOURS, areaLabel } from './areas.ts'
import { paths } from '../core/content.ts'
import { nextUnfinished } from '../core/tracks.ts'
import { isDone, useProgress, type Progress } from './progress.ts'
import { ThemeSwitcher } from './ThemeSwitcher.tsx'
import './sidebar.css'

const FOLD_KEY = 'atlas.sidebar.folded'
const readFolded = () => {
  try {
    return localStorage.getItem(FOLD_KEY) === '1'
  } catch {
    return false
  }
}

/** Concepts per area, in schema order. */
export function areaTree(concepts: Map<string, Concept>) {
  return CATEGORIES.map((id) => ({
    id,
    concepts: [...concepts.values()].filter((c) => c.category === id),
  }))
}

/** The next lesson to do: first unfinished one on the Start-here route, else on any path, else any. */
export function continueStop(concepts: Map<string, Concept>, progress: Progress) {
  const order = [...paths.flatMap((p) => p.ids), ...concepts.keys()]
  const id = nextUnfinished(
    order.filter((i) => concepts.has(i)),
    (i) => isDone(progress, i),
  )
  return id ? concepts.get(id) : undefined
}

/** The map URL that flies to an area. */
export const flyTo = (area: Category) => `/?fly=${area}`

/** A labelled sidebar section (Explore, Learn, You). */
function Section({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div role="group" aria-labelledby={`side-${id}`} className="side-section">
      <h2 id={`side-${id}`} className="side-group">
        {label}
      </h2>
      {children}
    </div>
  )
}

export function Sidebar({ concepts }: { concepts: Map<string, Concept> }) {
  const nav = useNavigate()
  const loc = useLocation()
  const here = concepts.get(useMatch('/c/:id')?.params.id ?? '')
  const [folded, setFolded] = useState(readFolded)
  const [menu, setMenu] = useState(false) // narrow screens only
  const [q, setQ] = useState('')
  const search = useRef<HTMLInputElement>(null)
  const tree = areaTree(concepts)
  const progress = useProgress()
  const onPeople = loc.pathname === '/' && new URLSearchParams(loc.search).get('layer') === 'people'

  const fold = (v: boolean) => {
    setFolded(v)
    try {
      localStorage.setItem(FOLD_KEY, v ? '1' : '0')
    } catch {
      /* private mode: keep it for this visit only */
    }
  }

  // Close the narrow-screen menu after moving to another page.
  useEffect(() => setMenu(false), [loc.pathname, loc.search])

  // `/` (outside a text field) or Cmd/Ctrl+K focuses search, opening the sidebar if needed.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      const typing = !!t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault()
        fold(false)
        setMenu(true)
        search.current?.focus()
        setTimeout(() => search.current?.focus()) // once a folded sidebar is shown again
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Continue only once a lesson is done: a first visit has nothing to continue.
  const next = Object.keys(progress.done).length ? continueStop(concepts, progress) : undefined
  const doneIn = (cs: Concept[]) => cs.filter((c) => isDone(progress, c.id)).length

  const term = q.trim().toLowerCase()
  const hits = term ? searchConcepts(concepts.values(), term) : []
  const open = (id: string) => {
    setQ('')
    nav(`/c/${id}`)
  }

  return (
    <>
      <button
        className="side-menu"
        aria-label="Open menu"
        aria-expanded={menu}
        aria-controls="sidebar"
        onClick={() => setMenu(!menu)}
      >
        ☰
      </button>
      {folded && (
        <button
          className="side-unfold"
          aria-label="Show sidebar"
          title="Show sidebar"
          onClick={() => fold(false)}
        >
          »
        </button>
      )}
      {menu && (
        <div className="side-scrim" data-testid="side-scrim" onClick={() => setMenu(false)} />
      )}
      <aside
        id="sidebar"
        className="sidebar"
        aria-label="Sidebar"
        data-folded={folded || undefined}
        data-menu={menu ? 'open' : undefined}
      >
        <div className="side-head">
          <Link to="/" className="side-brand">
            AI Atlas
          </Link>
          <button
            className="side-fold"
            aria-label="Hide sidebar"
            title="Hide sidebar"
            onClick={() => (menu ? setMenu(false) : fold(true))}
          >
            «
          </button>
        </div>
        <div role="search" className="side-search">
          <input
            ref={search}
            type="search"
            placeholder="Search  /  ⌘K"
            aria-label="Search concepts"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && hits[0]) open(hits[0].id)
              if (e.key === 'Escape') setQ('')
            }}
          />
          {term && (
            <ul aria-label="Search results" className="side-hits">
              {hits.length ? (
                hits.map((c) => (
                  <li key={c.id}>
                    <Link to={`/c/${c.id}`} onClick={() => setQ('')}>
                      {c.title}
                    </Link>
                    <Link
                      to={`/d/${c.id}`}
                      className="side-hit-card"
                      aria-label={`Decision card: ${c.title}`}
                      title="Decision card: the answer on one screen"
                      onClick={() => setQ('')}
                    >
                      Answer
                    </Link>
                  </li>
                ))
              ) : (
                <li className="side-muted">No concept matches</li>
              )}
            </ul>
          )}
        </div>
        {here && (
          <nav aria-label="You are here" className="side-here">
            <Link to={flyTo(here.category)}>{areaLabel(here.category)}</Link>
            {' › '}
            <span aria-current="page">{here.title}</span>
          </nav>
        )}
        {next && (
          <Link to={`/c/${next.id}`} className="side-continue" data-testid="side-continue">
            <span className="side-continue-label">Continue</span>
            <span>{next.title}</span>
          </Link>
        )}
        <nav aria-label="Sections" className="side-nav">
          <Section id="learn" label="Learn">
            <NavLink to="/tracks">Tracks</NavLink>
          </Section>
          <Section id="explore" label="Explore">
            <NavLink
              to="/"
              end
              className={() => (onPeople ? '' : loc.pathname === '/' ? 'active' : '')}
            >
              Map
            </NavLink>
            <NavLink
              to="/?layer=people"
              data-testid="side-people"
              className={() => (onPeople ? 'active' : '')}
              aria-current={onPeople ? 'page' : undefined}
            >
              People &amp; repos
            </NavLink>
            <NavLink to="/areas" end>
              Areas
            </NavLink>
            <ul aria-label="Areas" className="side-tree">
              {tree.map((a) => (
                <li key={a.id}>
                  <details open={here?.category === a.id || undefined}>
                    <summary>
                      <Link
                        to={flyTo(a.id)}
                        data-testid={`side-area-${a.id}`}
                        className={a.concepts.length ? undefined : 'side-muted'}
                      >
                        <span
                          aria-hidden="true"
                          className="side-dot"
                          style={{ borderColor: AREA_COLOURS[a.id] }}
                        />
                        {areaLabel(a.id)} ·{' '}
                        <span aria-label={`${doneIn(a.concepts)} of ${a.concepts.length} done`}>
                          {doneIn(a.concepts)}/{a.concepts.length}
                        </span>
                      </Link>
                    </summary>
                    <ul>
                      {a.concepts.map((c) => (
                        <li key={c.id}>
                          <Link
                            to={`/c/${c.id}`}
                            aria-current={here?.id === c.id ? 'page' : undefined}
                          >
                            {c.title}
                            {isDone(progress, c.id) && (
                              <span className="side-done" data-testid={`side-done-${c.id}`}>
                                <span aria-hidden="true"> ✓</span>
                                <span className="sr-only"> (done)</span>
                              </span>
                            )}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              ))}
            </ul>
          </Section>
          <Section id="reference" label="Reference">
            <NavLink to="/models">Choosing a model</NavLink>
          </Section>
          <Section id="you" label="You">
            <NavLink to="/progress" data-testid="side-progress">
              Your progress
            </NavLink>
          </Section>
        </nav>
        <NavLink to="/about" className="side-about" data-testid="side-about">
          About this project
        </NavLink>
        <div className="side-settings">
          <ThemeSwitcher />
        </div>
      </aside>
    </>
  )
}
