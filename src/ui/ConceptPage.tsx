import type { Concept } from "../core/registry.ts";

/** Minimal lesson rendering: "#" headings and blank-line paragraphs. Real styling waits for M5. */
function Lesson({ text }: { text: string }) {
  const blocks = text.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return (
    <>
      {blocks.map((b, i) => {
        const h = b.match(/^(#{1,3})\s+(.*)$/s);
        if (h) return h[1].length === 1 ? <h2 key={i}>{h[2]}</h2> : <h3 key={i}>{h[2]}</h3>;
        return <p key={i}>{b.replace(/\n/g, " ")}</p>;
      })}
    </>
  );
}

export function ConceptPage({ concept }: { concept: Concept }) {
  return (
    <article>
      <h1>{concept.title}</h1>
      <p>
        <strong>Takeaway:</strong> {concept.takeaway}
      </p>
      <p>
        <small>
          {concept.category} · {concept.level} · reviewed {concept.lastReviewed}
        </small>
      </p>
      <Lesson text={concept.lesson} />
    </article>
  );
}
