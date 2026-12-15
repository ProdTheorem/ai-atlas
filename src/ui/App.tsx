import { Link, Route, Routes, useParams } from "react-router-dom";
import type { Concept } from "../core/registry.ts";
import type { Scene } from "../core/scene.ts";
import { ConceptPage } from "./ConceptPage.tsx";
import { Playground } from "./Playground.tsx";

type Props = { concepts: Map<string, Concept> };
type AppProps = Props & { scenes: Map<string, Scene> };

function Home({ concepts }: Props) {
  return (
    <main>
      <h1>AI Atlas</h1>
      <ul>
        {[...concepts.values()].map((c) => (
          <li key={c.id}>
            <Link to={`/c/${c.id}`}>{c.title}</Link>: {c.takeaway}
          </li>
        ))}
      </ul>
      <p><Link to="/playground">Scene playground</Link></p>
    </main>
  );
}

function ConceptRoute({ concepts, scenes }: AppProps) {
  const concept = concepts.get(useParams().id ?? "");
  if (!concept) return <main><h1>Concept not found</h1><Link to="/">Home</Link></main>;
  return <main><Link to="/">← AI Atlas</Link><ConceptPage concept={concept} scene={scenes.get(concept.id)} known={new Set(concepts.keys())} /></main>;
}

export function App({ concepts, scenes }: AppProps) {
  return (
    <Routes>
      <Route path="/" element={<Home concepts={concepts} />} />
      <Route path="/c/:id" element={<ConceptRoute concepts={concepts} scenes={scenes} />} />
      <Route path="/playground" element={<Playground scenes={scenes} />} />
      <Route path="*" element={<main><h1>Not found</h1><Link to="/">Home</Link></main>} />
    </Routes>
  );
}
