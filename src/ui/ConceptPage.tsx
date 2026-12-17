import { Link } from "react-router-dom";
import { reviewDue } from "../core/review.ts";
import type { Concept } from "../core/registry.ts";
import type { Scene } from "../core/scene.ts";
import { Comparison } from "./Comparison.tsx";

/** Minimal lesson rendering: "#" headings and blank-line paragraphs. Real styling waits for M5. */
function Lesson({ text }: { text: string }) {
  const blocks = text.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return (
    <>
      {blocks.map((b, i) => {
        if (b.startsWith("- ")) return <ul key={i}>{b.split(/\n(?=- )/).map((li, j) => <li key={j}>{li.replace(/^- /, "").replace(/\n/g, " ")}</li>)}</ul>;
        const h = b.match(/^(#{1,3})\s+(.*)$/s);
        if (h) return h[1].length === 1 ? <h2 key={i}>{h[2]}</h2> : <h3 key={i}>{h[2]}</h3>;
        return <p key={i}>{b.replace(/\n/g, " ")}</p>;
      })}
    </>
  );
}

export function ConceptPage({ concept, scene, known }: { concept: Concept; scene?: Scene; known?: ReadonlySet<string> }) {
  return (
    <article>
      <h1>{concept.title}</h1>
      <p>
        <strong>Takeaway:</strong> {concept.takeaway}
      </p>
      <p>
        <small>
          {concept.category} · {concept.level} · reviewed {concept.lastReviewed}
          {reviewDue(concept.lastReviewed) && <strong data-testid="review-due"> · review due</strong>}
        </small>
      </p>
      {scene && <Comparison scene={scene} />}
      <Lesson text={concept.lesson} />
      <h2>Sources</h2>
      <ul>
        {concept.sources.map((s) => (
          <li key={s.url}><a href={s.url}>{s.author}</a> ({s.date}){s.note ? `: ${s.note}` : ""}</li>
        ))}
      </ul>
      {concept.links.length > 0 && (
        <>
          <h2>Related concepts</h2>
          <ul>
            {concept.links.map((l) => (
              <li key={l.to}>{known?.has(l.to) ? <Link to={`/c/${l.to}`}>{l.to}</Link> : `${l.to} (coming soon)`}: {l.rel}</li>
            ))}
          </ul>
        </>
      )}
    </article>
  );
}
