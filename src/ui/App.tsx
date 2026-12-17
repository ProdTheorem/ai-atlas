import { Link, Route, Routes, useLocation, useParams } from 'react-router-dom'
import type { Concept } from '../core/registry.ts'
import type { Scene } from '../core/scene.ts'
import { goals, paths, practitioners } from '../core/content.ts'
import { Constellation } from './Constellation.tsx'
import { ConceptPage, type NextStop } from './ConceptPage.tsx'
import { StarPrototypes } from './StarPrototypes.tsx'
import { ModelsGuide } from './ModelsGuide.tsx'
import { Playground } from './Playground.tsx'
import { Sidebar } from './Sidebar.tsx'
import { AreasPage, PathsPage } from './NavPages.tsx'
import { GoalPage } from './GoalPage.tsx'

type Props = { concepts: Map<string, Concept> }
type AppProps = Props & { scenes: Map<string, Scene> }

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
  const state = useLocation().state as { map?: string } | null
  const mapHref = state?.map ?? '/'
  if (!concept)
    return (
      <main>
        <h1>Concept not found</h1>
        <Link to="/">Home</Link>
      </main>
    )
  return (
    <main>
      <Link to={mapHref}>← Back to map</Link>
      <ConceptPage
        key={concept.id}
        concept={concept}
        next={nextOnPath(concept.id, concepts)}
        mapHref={mapHref}
        linkState={state}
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
      <Sidebar concepts={concepts} goals={goals} />
      <div className="content">
        <Routes>
          <Route path="/" element={<Home concepts={concepts} />} />
          <Route path="/paths" element={<PathsPage concepts={concepts} paths={paths} />} />
          <Route
            path="/goal/:id"
            element={<GoalPage concepts={concepts} goals={goals} people={practitioners} />}
          />
          <Route path="/areas" element={<AreasPage concepts={concepts} />} />
          <Route path="/c/:id" element={<ConceptRoute concepts={concepts} scenes={scenes} />} />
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
