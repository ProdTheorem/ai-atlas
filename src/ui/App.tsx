import { useLayoutEffect, useRef } from 'react'
import { AboutPage } from './AboutPage.tsx'
import { Link, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import type { Concept } from '../core/registry.ts'
import type { Scene } from '../core/scene.ts'
import { goals, paths, practitioners, tracks } from '../core/content.ts'
import { Constellation } from './Constellation.tsx'
import { ConceptPage, type NextStop } from './ConceptPage.tsx'
import { ModelsGuide } from './ModelsGuide.tsx'
import { ComparePage, DecisionPage } from './DecisionPage.tsx'
import { Playground } from './Playground.tsx'
import { continueStop, Sidebar } from './Sidebar.tsx'
import { AreasPage } from './NavPages.tsx'
import { ProgressPage } from './ProgressPage.tsx'
import { TrackPage, TracksPage } from './TracksPage.tsx'
import { entrance, type Origin } from './motion.ts'
import { site } from './site.ts'
import { routeTitle, usePageTitle } from './pageTitle.ts'
import { isDone, useProgress, type Progress } from './progress.ts'
import { nextUnfinished, trackConcepts, trackForGoal } from '../core/tracks.ts'

type Props = { concepts: Map<string, Concept> }
type AppProps = Props & { scenes: Map<string, Scene> }

/** Old goal links (issue #123) land on the track that shows that goal, at its section. */
function GoalRedirect() {
  const to = trackForGoal(useParams().id ?? '', tracks, goals)
  return <Navigate replace to={to ? `/tracks/${to.track}#${to.anchor}` : '/tracks'} />
}

/** First lesson on the Start-here route that is not done yet (else its first). */
export function startStop(ids: readonly string[], concepts: Map<string, Concept>, done: Progress) {
  const have = ids.filter((id) => concepts.has(id))
  return have.find((id) => !isDone(done, id)) ?? have[0]
}

function Home({ concepts }: Props) {
  const progress = useProgress()
  const start = startStop(paths[0]?.ids ?? [], concepts, progress)
  return (
    <main className="home">
      <header className="home-top">
        <h1>AI Atlas</h1>
        <p>
          A field guide to working with AI, for practising engineers
          {site.author && <small className="built-by">Built by {site.author}</small>}
        </p>
        {start && (
          <Link to={`/c/${start}`} className="primary home-start" data-testid="start-here">
            Start here →
          </Link>
        )}
      </header>
      <Constellation concepts={concepts} path={paths[0]} people={practitioners} />
    </main>
  )
}

/** The concept after `id` on the first learning path that has one. */
function nextOnPath(id: string, concepts: Map<string, Concept>): NextStop | undefined {
  for (const p of paths) {
    const i = p.ids.indexOf(id)
    const nextId = i >= 0 ? p.ids.slice(i + 1).find((n) => concepts.has(n)) : undefined
    if (nextId) return { id: nextId, title: concepts.get(nextId)!.title, path: p.title }
  }
}

function ConceptRoute({ concepts, scenes }: AppProps) {
  const concept = concepts.get(useParams().id ?? '')
  usePageTitle(concept?.title ?? 'Concept not found', concept?.hook)
  // The map passes its URL (zoom, pan, filters) in router state; keep it as the reader moves on.
  const state = useLocation().state as { map?: string; from?: Origin; track?: string } | null
  const progress = useProgress()
  const mapHref = state?.map ?? '/'
  // Opened from a star: grow out of it. The star position is not passed on to later links.
  const enter = entrance(state?.from)
  const linkState = state?.map || state?.track ? { map: state.map, track: state.track } : null
  const main = useRef<HTMLElement>(null)
  const from = state?.from
  // The star's centre, relative to the lesson's box, is where the circle starts.
  useLayoutEffect(() => {
    const el = main.current
    if (!el || !from) return
    const b = el.getBoundingClientRect()
    el.style.setProperty('--ox', `${from.x - b.left}px`)
    el.style.setProperty('--oy', `${from.y - b.top}px`)
  }, [from])
  const track = tracks.find((t) => t.id === state?.track)
  const inTrack =
    concept && track
      ? nextUnfinished(
          trackConcepts(track, goals).filter((i) => concepts.has(i)),
          (i) => isDone(progress, i),
          concept.id,
        )
      : undefined
  const trackIds = track ? trackConcepts(track, goals).filter((i) => concepts.has(i)) : []
  const trackAt = concept ? trackIds.indexOf(concept.id) + 1 : 0
  const trackPos =
    track && trackAt > 0 ? { title: track.title, at: trackAt, total: trackIds.length } : undefined
  const route = concept && !inTrack ? continueStop(concepts, progress) : undefined
  const next: NextStop | undefined =
    concept &&
    (inTrack && track
      ? {
          id: inTrack,
          title: concepts.get(inTrack)!.title,
          path: track.title,
          label: `Next in ${track.title}`,
          why: 'Your next unfinished lesson in this track.',
        }
      : (nextOnPath(concept.id, concepts) ??
        (route && route.id !== concept.id
          ? {
              id: route.id,
              title: route.title,
              path: 'your route',
              label: 'Up next',
              why: 'The next lesson you have not finished.',
            }
          : undefined)))
  const checkPool = [...concepts.values()].flatMap((c) =>
    c.check ? [{ id: c.id, category: c.category, answer: c.check.answer }] : [],
  )
  if (!concept)
    return (
      <main>
        <h1>Concept not found</h1>
        <Link to="/">Home</Link>
      </main>
    )
  return (
    <main ref={main} className={enter} data-entrance={enter}>
      <Link to={mapHref}>← Back to map</Link>
      <ConceptPage
        key={concept.id}
        concept={concept}
        next={next}
        trackPos={trackPos}
        checkPool={checkPool}
        mapHref={mapHref}
        linkState={linkState}
        scene={scenes.get(concept.id)}
        known={new Set(concepts.keys())}
        titles={new Map([...concepts].map(([id, c]) => [id, c.title]))}
      />
    </main>
  )
}

/** Titles every non-lesson page; lessons title themselves. */
function RouteTitle() {
  usePageTitle(routeTitle(useLocation().pathname))
  return null
}

export function App({ concepts, scenes }: AppProps) {
  return (
    <div className="shell">
      <Sidebar concepts={concepts} />
      {!/^\/(c|d)\//.test(useLocation().pathname) && <RouteTitle />}
      <div className="content">
        <Routes>
          <Route path="/" element={<Home concepts={concepts} />} />
          {/* Issue #123: Paths and goals now live inside Tracks; old links still work. */}
          <Route path="/paths" element={<Navigate replace to="/tracks" />} />
          <Route path="/goal/:id" element={<GoalRedirect />} />
          <Route
            path="/tracks"
            element={<TracksPage concepts={concepts} goals={goals} tracks={tracks} />}
          />
          <Route
            path="/tracks/:id"
            element={
              <TrackPage concepts={concepts} goals={goals} tracks={tracks} people={practitioners} />
            }
          />
          <Route path="/areas" element={<AreasPage concepts={concepts} />} />
          <Route path="/c/:id" element={<ConceptRoute concepts={concepts} scenes={scenes} />} />
          <Route path="/d/:id" element={<DecisionPage concepts={concepts} scenes={scenes} />} />
          <Route path="/compare" element={<ComparePage concepts={concepts} scenes={scenes} />} />
          <Route
            path="/progress"
            element={
              <ProgressPage
                concepts={concepts}
                tracks={tracks.map((t) => ({
                  id: t.id,
                  title: t.title,
                  ids: trackConcepts(t, goals).filter((id) => concepts.has(id)),
                }))}
              />
            }
          />
          <Route path="/models" element={<ModelsGuide />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/playground" element={<Playground scenes={scenes} />} />
          <Route
            path="*"
            element={
              <main>
                <h1>Not found</h1>
                <Link to="/">Home</Link>
              </main>
            }
          />
        </Routes>
      </div>
    </div>
  )
}
