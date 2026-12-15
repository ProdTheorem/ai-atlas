import { Link, Route, Routes, useParams } from "react-router-dom";
import type { Concept } from "../core/registry.ts";
import { ConceptPage } from "./ConceptPage.tsx";

type Props = { concepts: Map<string, Concept> };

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
    </main>
  );
}

function ConceptRoute({ concepts }: Props) {
  const concept = concepts.get(useParams().id ?? "");
  if (!concept) return <main><h1>Concept not found</h1><Link to="/">Home</Link></main>;
  return <main><Link to="/">← AI Atlas</Link><ConceptPage concept={concept} /></main>;
}

export function App({ concepts }: Props) {
  return (
    <Routes>
      <Route path="/" element={<Home concepts={concepts} />} />
      <Route path="/c/:id" element={<ConceptRoute concepts={concepts} />} />
      <Route path="*" element={<main><h1>Not found</h1><Link to="/">Home</Link></main>} />
    </Routes>
  );
}
