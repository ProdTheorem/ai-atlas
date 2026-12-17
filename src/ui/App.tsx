import { useLayoutEffect, useRef } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import type { Concept } from '../core/registry.ts'
import type { Scene } from '../core/scene.ts'
import { goals, paths, practitioners, tracks } from '../core/content.ts'
import { Constellation } from './Constellation.tsx'
import { ConceptPage, type NextStop } from './ConceptPage.tsx'
import { StarPrototypes } from './StarPrototypes.tsx'
import { ModelsGuide } from './ModelsGuide.tsx'
import { Playground } from './Playground.tsx'
import { Sidebar } from './Sidebar.tsx'
import { AreasPage } from './NavPages.tsx'
import { ProgressPage } from './ProgressPage.tsx'
import { TrackPage, TracksPage } from './TracksPage.tsx'
import { entrance, type Origin } from './motion.ts'
import { trackConcepts, trackForGoal } from '../core/tracks.ts'

type Props = { concepts: Map<string, Concept> }
type AppProps = Props & { scenes: Map<string, Scene> }

/** Old goal links (issue #123) land on the track that shows that goal, at its section. */
function GoalRedirect() {
  const to = trackForGoal(useParams().id ?? '', tracks, goals)
  return <Navigate replace to={to ? `/tracks/${to.track}#${to.anchor}` : '/tracks'} />
}

function Home({ concepts }: Props) {
  return (
    <main>
      <h1>AI Atlas</h1>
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
  // The map passes its URL (zoom, pan, filters) in router state; keep it as the reader moves on.
  const state = useLocation().state as { map?: string; from?: Origin } | null
  const mapHref = state?.map ?? '/'
  // Opened from a star: grow out of it. The star position is not passed on to later links.
  const enter = entrance(state?.from)
  const linkState = state?.map ? { map: state.map } : null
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
        next={nextOnPath(concept.id, concepts)}
        mapHref={mapHref}
        linkState={linkState}
        scene={scenes.get(concept.id)}
        known={new Set(concepts.keys())}
        titles={new Map([...concepts].map(([id, c]) => [id, c.title]))}
      />
    </main>
  )
}

export function App({ concepts, scenes }: AppProps) {
  return (
    <div className="shell">
      <Sidebar concepts={concepts} />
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
          <Route path="/stars" element={<StarPrototypes />} />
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
