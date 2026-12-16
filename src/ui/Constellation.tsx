// Home graph (FR-5, FR-6.1): concepts as stars, links as lines, the learning path as a bright route.
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { buildGraph, neighbours, type LearningPath } from "../core/graph.ts";
import type { Concept } from "../core/registry.ts";
import { theme } from "./renderers/pro.tsx";

const W = 680, H = 360;
const COLOURS: Record<Concept["category"], string> = {
  orchestration: "#a78bfa", specification: "#f0abfc", context: "#67e8f9", tooling: "#fbbf24", evaluation: "#4ade80", safety: "#f87171", models: "#60a5fa",
};
const RADIUS = { intro: 9, core: 12, advanced: 15 } as const;
const CATEGORIES = Object.keys(COLOURS) as Concept["category"][];
const LEVELS = ["intro", "core", "advanced"] as const;

// Deterministic faint background stars: decoration only.
const STARS = Array.from({ length: 60 }, (_, i) => ({
  x: (i * 197) % W, y: (i * 89 + (i % 7) * 31) % H, r: 0.6 + ((i * 13) % 10) / 10, o: 0.2 + ((i * 7) % 5) / 10,
}));

export function Constellation({ concepts, path }: { concepts: Map<string, Concept>; path?: LearningPath }) {
  const nav = useNavigate();
  const [view, setView] = useState<"graph" | "list">("graph");
  const [cats, setCats] = useState<Set<string>>(new Set());
  const [levels, setLevels] = useState<Set<string>>(new Set());
  const [hover, setHover] = useState<string | null>(null);
  const graph = useMemo(() => buildGraph(concepts, W, H), [concepts]);
  const visible = (c: { category: string; level: string }) => (!cats.size || cats.has(c.category)) && (!levels.size || levels.has(c.level));
  const shown = graph.nodes.filter(visible).length;
  const near = hover ? neighbours(graph, hover) : null;
  const pathEdges = new Set((path?.ids ?? []).slice(1).map((id, i) => [path!.ids[i], id].sort().join("|")));
  const pos = new Map(graph.nodes.map((n) => [n.id, n]));
  const toggle = (set: Set<string>, v: string, put: (s: Set<string>) => void) => {
    const next = new Set(set);
    next.has(v) ? next.delete(v) : next.add(v);
    put(next);
  };
  const dim = (id: string) => (hover ? id !== hover && !near!.has(id) : false);

  return (
    <section aria-label="Concept graph">
      <div role="group" aria-label="Filters" style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "12px 0" }}>
        {CATEGORIES.map((c) => (
          <button key={c} aria-pressed={cats.has(c)} onClick={() => toggle(cats, c, setCats)}>{c}</button>
        ))}
        {LEVELS.map((l) => (
          <button key={l} aria-pressed={levels.has(l)} onClick={() => toggle(levels, l, setLevels)}>{l}</button>
        ))}
        {(cats.size > 0 || levels.size > 0) && <button onClick={() => { setCats(new Set()); setLevels(new Set()); }}>Clear filters</button>}
        <button className="view-toggle" onClick={() => setView(view === "graph" ? "list" : "graph")}>{view === "graph" ? "List view" : "Graph view"}</button>
      </div>
      <p role="status" className="hint">{shown} of {graph.nodes.length} concepts shown{shown === 0 ? ": none match these filters, so clear a filter." : ""}</p>
      {view === "graph" ? (
        <svg width="100%" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Concepts as stars; links as lines" data-testid="graph">
          <rect width={W} height={H} rx="12" fill={theme.bg} stroke={theme.line} strokeWidth="0.5" />
          {STARS.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={theme.violetSoft} opacity={s.o} />)}
          {graph.edges.map((e) => {
            const a = pos.get(e.from)!, b = pos.get(e.to)!;
            const onPath = pathEdges.has([e.from, e.to].sort().join("|"));
            const on = visible(a) && visible(b);
            const lit = hover && (e.from === hover || e.to === hover);
            return (
              <line key={`${e.from}-${e.to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} data-testid="edge"
                stroke={onPath ? theme.violetSoft : theme.line} strokeWidth={onPath ? 2.2 : 1}
                opacity={!on ? 0.1 : hover && !lit ? 0.2 : 1}><title>{e.rel}</title></line>
            );
          })}
          {graph.nodes.map((n) => {
            const c = concepts.get(n.id)!;
            const r = RADIUS[n.level], on = visible(n);
            return (
              <g key={n.id} role="link" tabIndex={on ? 0 : -1} aria-label={`${n.title}: ${c.takeaway}`} data-testid={`node-${n.id}`}
                style={{ cursor: "pointer" }} opacity={!on ? 0.3 : dim(n.id) ? 0.4 : 1} aria-hidden={!on || undefined}
                onClick={() => nav(`/c/${n.id}`)} onKeyDown={(e) => e.key === "Enter" && nav(`/c/${n.id}`)}
                onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(n.id)} onBlur={() => setHover(null)}>
                <circle cx={n.x} cy={n.y} r={r + 5} fill="transparent" />
                <circle cx={n.x} cy={n.y} r={r} fill={theme.panel} stroke={COLOURS[n.category]} strokeWidth="1.6" />
                <circle cx={n.x} cy={n.y} r={r / 2.4} fill={COLOURS[n.category]} />
                <text x={n.x} y={n.y + r + 16} textAnchor="middle" fontSize="12" fill={theme.text} fontFamily="system-ui, sans-serif">{n.title}</text>
              </g>
            );
          })}
        </svg>
      ) : (
        <ul data-testid="concept-list">
          {[...concepts.values()].filter(visible).map((c) => (
            <li key={c.id}><Link to={`/c/${c.id}`}>{c.title}</Link>: {c.takeaway}</li>
          ))}
        </ul>
      )}
      <p style={{ color: theme.muted, fontSize: 13 }}>
        Colour = category, size = level. Hover to see neighbours; the bright route is the "{path?.title ?? "start here"}" path.
      </p>
      {path && (
        <ol aria-label="Start here">
          {path.ids.filter((id) => concepts.has(id)).map((id) => <li key={id}><Link to={`/c/${id}`}>{concepts.get(id)!.title}</Link></li>)}
        </ol>
      )}
    </section>
  );
}
