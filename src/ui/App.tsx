import { Link, Route, Routes, useParams } from 'react-router-dom'
import type { Concept } from '../core/registry.ts'
import type { Scene } from '../core/scene.ts'
import { paths } from '../core/content.ts'
import { Constellation } from './Constellation.tsx'
import { ConceptPage } from './ConceptPage.tsx'
import { StarPrototypes } from './StarPrototypes.tsx'
import { ModelsGuide } from './ModelsGuide.tsx'
import { Playground } from './Playground.tsx'

type Props = { concepts: Map<string, Concept> }
type AppProps = Props & { scenes: Map<string, Scene> }

function Home({ concepts }: Props) {
  return (
    <main>
      <h1>AI Atlas</h1>
      <p>A field guide to working with AI. Pick a star.</p>
      <Constellation concepts={concepts} path={paths[0]} />
      <p>
        <Link to="/playground">Scene playground</Link>
      </p>
    </main>
  )
}

function ConceptRoute({ concepts, scenes }: AppProps) {
  const concept = concepts.get(useParams().id ?? '')
  if (!concept)
    return (
      <main>
        <h1>Concept not found</h1>
        <Link to="/">Home</Link>
      </main>
    )
  return (
    <main>
      <Link to="/">← AI Atlas</Link>
      <ConceptPage
        concept={concept}
        scene={scenes.get(concept.id)}
        known={new Set(concepts.keys())}
      />
    </main>
  )
}

export function App({ concepts, scenes }: AppProps) {
  return (
    <Routes>
      <Route path="/" element={<Home concepts={concepts} />} />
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
  )
}
