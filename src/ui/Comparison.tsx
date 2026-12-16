// Comparison lanes (FR-3): every lane of a scene plays in sync on one tick clock, then a results strip compares them.
import { useEffect, useMemo, useState } from "react";
import { resolveKnobs, simulate, type Knobs, type Scene } from "../core/scene.ts";
import { stateAt } from "../core/state.ts";
import { prefersReducedMotion } from "./motion.ts";
import { renderers } from "./renderers/index.ts";

const TICK_MS = 600;
const VIEWPORT = { width: 480, height: 200 };

export function Comparison({ scene }: { scene: Scene }) {
  const [seed, setSeed] = useState(1);
  const [knobs, setKnobs] = useState<Knobs>({});
  const [tick, setTick] = useState(-1); // -1 = nothing has happened yet
  const [playing, setPlaying] = useState(false); // nothing plays until the reader presses Start
  const [rendererId, setRendererId] = useState(renderers[0].id);
  const renderer = renderers.find((r) => r.id === rendererId) ?? renderers[0];
  const k = resolveKnobs(scene, knobs);
  const timelines = useMemo(() => simulate(scene, seed, knobs), [scene, seed, knobs]);
  const lanes = Object.entries(timelines);
  const end = Math.max(...lanes.map(([, tl]) => tl.metrics.ticks));
  const finished = tick >= end;

  useEffect(() => { setTick(-1); setPlaying(false); }, [seed, knobs]); // any change returns to a paused start
  useEffect(() => {
    if (!playing) return;
    if (finished) { setPlaying(false); return; }
    const id = setTimeout(() => setTick((t) => t + 1), TICK_MS);
    return () => clearTimeout(id);
  }, [playing, tick, finished]);

  const set = (name: string, v: number) => setKnobs({ ...k, [name]: v });
  // Reduced motion: Start/Play steps once per press and never autoplays.
  const go = (t: number) => { setPlaying(false); setTick(Math.max(-1, Math.min(end, t))); };
  const pres = scene.presentation;
  const [a, b] = lanes.map(([, tl]) => tl);
  const short = (n: string) => (pres?.laneLabels[n] ?? n).replace(/ \(.*\)$/, "");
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
        <label>Style <select value={rendererId} onChange={(e) => setRendererId(e.target.value)}>
          {renderers.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select></label>{" "}
        <label>Seed <input type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value) || 0)} /></label>{" "}
        {pres?.failures.map((f) => (
          <button key={f.label} onClick={() => setKnobs({ ...k, [f.knob]: f.value })}>{f.label}</button>
        ))}
      </fieldset>

      <div role="group" aria-label="Playback">
        <button onClick={() => go(-1)}>Restart</button>
        <button onClick={() => go(tick - 1)} disabled={tick < 0}>Step back</button>
        <button onClick={() => (prefersReducedMotion() ? go(finished ? -1 : tick + 1) : finished ? (setTick(-1), setPlaying(true)) : setPlaying(!playing))}>
          {playing ? "Pause" : tick < 0 ? "Start" : finished ? "Replay" : "Play"}
        </button>
        <button onClick={() => go(tick + 1)} disabled={finished}>Step forward</button>{" "}
        <span>tick {Math.max(tick, 0)}/{end}</span>
      </div>

      <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
        {lanes.map(([name, tl]) => {
          const upTo = tl.events.filter((e) => e.t <= tick);
          const state = stateAt(tl.events, upTo.length);
          // Before Start, draw the agents idle (the leading spawn events) so the panel is not empty.
          const idle = tick < 0 ? stateAt(tl.events, tl.events.filter((e) => e.kind === "spawn" && e.t === 0).length) : state;
          const now = tl.events.filter((e) => e.t === tick);
          return (
            <div key={name} data-testid={`lane-${name}`} style={{ flex: "1 1 440px" }}>
              <h3>{pres?.laneLabels[name] ?? name}</h3>
              {renderer.draw(idle, VIEWPORT)}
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
            <thead><tr><th></th><th>{short(lanes[0][0])}</th><th>{short(lanes[1][0])}</th><th>Difference</th></tr></thead>
            <tbody>
              {(pres?.metrics ?? ["ticks", "cost", "rework"]).map((m) => (
                <tr key={m}><th>{m}</th><td>{a.metrics[m]}</td><td>{b.metrics[m]}</td><td>{sign(b.metrics[m] - a.metrics[m])}</td></tr>
              ))}
              <tr><td colSpan={4}>
                {pres?.verdict(timelines) ?? ""}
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
