// Comparison lanes (FR-3): every lane of a scene plays in sync on one tick clock, then a results strip compares them.
import { useEffect, useMemo, useState } from "react";
import { resolveKnobs, simulate, type Knobs, type Scene } from "../core/scene.ts";
import { stateAt } from "../core/state.ts";
import { renderers } from "./renderers/index.ts";

const TICK_MS = 600;
const VIEWPORT = { width: 480, height: 200 };
const LANE_LABEL: Record<string, string> = { single: "Single agent (without)", swarm: "Swarm (with)" };

const prefersReducedMotion = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Comparison({ scene }: { scene: Scene }) {
  const [seed, setSeed] = useState(1);
  const [knobs, setKnobs] = useState<Knobs>({});
  const [tick, setTick] = useState(-1); // -1 = nothing has happened yet
  const [playing, setPlaying] = useState(() => !prefersReducedMotion()); // reduced motion: step mode
  const renderer = renderers[0];
  const k = resolveKnobs(scene, knobs);
  const timelines = useMemo(() => simulate(scene, seed, knobs), [scene, seed, knobs]);
  const lanes = Object.entries(timelines);
  const end = Math.max(...lanes.map(([, tl]) => tl.metrics.ticks));
  const finished = tick >= end;

  useEffect(() => { setTick(-1); }, [seed, knobs]);
  useEffect(() => {
    if (!playing) return;
    if (finished) { setPlaying(false); return; }
    const id = setTimeout(() => setTick((t) => t + 1), TICK_MS);
    return () => clearTimeout(id);
  }, [playing, tick, finished]);

  const set = (name: string, v: number) => setKnobs({ ...k, [name]: v });
  const go = (t: number) => { setPlaying(false); setTick(Math.max(-1, Math.min(end, t))); };
  const [a, b] = [timelines.single, timelines.swarm];
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);

  return (
    <section aria-label="Comparison scene">
      <p><strong>Toy model</strong> (an illustration, not a benchmark)</p>
      <fieldset>
        <legend>Knobs</legend>
        {Object.entries(scene.knobs).map(([name, spec]) => (
          <label key={name} style={{ display: "block" }}>
            {spec.label ?? name}{" "}
            <input type="range" min={spec.min} max={spec.max} step={spec.step ?? 1} value={k[name]}
              onChange={(e) => set(name, Number(e.target.value))} /> {k[name]}
          </label>
        ))}
        <label>Seed <input type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value) || 0)} /></label>{" "}
        <button onClick={() => setKnobs({ ...k, coupling: scene.knobs.coupling?.max ?? k.coupling })}>
          Show the failure case
        </button>
      </fieldset>

      <div role="group" aria-label="Playback">
        <button onClick={() => go(-1)}>Restart</button>
        <button onClick={() => go(tick - 1)} disabled={tick < 0}>Step back</button>
        <button onClick={() => (finished ? (setTick(-1), setPlaying(true)) : setPlaying(!playing))}>
          {playing ? "Pause" : "Play"}
        </button>
        <button onClick={() => go(tick + 1)} disabled={finished}>Step forward</button>{" "}
        <span>tick {Math.max(tick, 0)}/{end}</span>
      </div>

      <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
        {lanes.map(([name, tl]) => {
          const upTo = tl.events.filter((e) => e.t <= tick);
          const state = stateAt(tl.events, upTo.length);
          const now = tl.events.filter((e) => e.t === tick);
          return (
            <div key={name} data-testid={`lane-${name}`} style={{ flex: "1 1 440px" }}>
              <h3>{LANE_LABEL[name] ?? name}</h3>
              {renderer.draw(state, VIEWPORT)}
              <p>Cost so far: {state.metrics.cost}</p>
              <ul aria-live="polite" data-testid={`caption-${name}`}>
                {(now.length ? now : [{ caption: state.caption }]).map((e, i) => <li key={i}>{e.caption}</li>)}
              </ul>
            </div>
          );
        })}
      </div>

      <div data-testid="results" aria-live="polite">
        <h3>Results</h3>
        {finished && a && b ? (
          <table>
            <thead><tr><th></th><th>Single</th><th>Swarm</th><th>Swarm vs single</th></tr></thead>
            <tbody>
              {(["ticks", "cost", "rework"] as const).map((m) => (
                <tr key={m}><th>{m}</th><td>{a.metrics[m]}</td><td>{b.metrics[m]}</td><td>{sign(b.metrics[m] - a.metrics[m])}</td></tr>
              ))}
              <tr><td colSpan={4}>
                {b.metrics.ticks < a.metrics.ticks && b.metrics.cost <= a.metrics.cost
                  ? "The swarm is faster and not costlier here."
                  : b.metrics.ticks < a.metrics.ticks
                    ? "The swarm is faster but costs more: you pay for speed."
                    : "The swarm does not pay off here: it is no faster and costs more. Coupling eats the gain."}
              </td></tr>
            </tbody>
          </table>
        ) : <p>Results appear when playback ends.</p>}
      </div>

      <details open>
        <summary>Toy model assumptions</summary>
        <ul>{scene.assumptions.map((s) => <li key={s}>{s}</li>)}</ul>
      </details>
    </section>
  );
}
