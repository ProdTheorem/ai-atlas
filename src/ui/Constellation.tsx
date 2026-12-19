// Home graph (FR-5, FR-6.1) as a galaxy map with semantic zoom: zoomed out, each learning area is a galaxy;
// zoomed in (or after clicking an area), concepts appear as stars and links as lines.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { centreOf } from './motion.ts'
import { useDismiss } from './useDismiss.ts'
import { buildGalaxy } from '../core/galaxy.ts'
import { buildGraph, neighbours, type LearningPath } from '../core/graph.ts'
import type { Concept } from '../core/registry.ts'
import { CATEGORIES, TIERS, type Category } from '../core/schema.ts'
import { AREA_COLOURS, areaLabel } from './areas.ts'
import { isDone, useProgress } from './progress.ts'
import { backdrop, Star } from './Star.tsx'
import { prefersReducedMotion } from './motion.ts'
import { PEOPLE_K, PeopleOverlay, PeoplePanel, type Selection } from './PeopleLayer.tsx'
import type { Practitioner } from '../core/practitioners.ts'
import { theme } from './renderers/pro.tsx'

/** Zoom level at which concepts replace galaxies. */
export const DETAIL_K = 1.8
const MIN_K = 0.35,
  MAX_K = 4,
  AREA_K = 3,
  STEP = 1.6
const RADIUS = { intro: 9, core: 12, advanced: 15 } as const
const LEVELS = ['intro', 'core', 'advanced'] as const
type Cam = { x: number; y: number; k: number }

/** Zoom to `k` keeping the map point under the viewport fraction (fx, fy) still; used by wheel and pinch. */
const MIN_LABEL_PX = 11
export function zoomAt(c: Cam, fx: number, fy: number, k: number, W: number, H: number): Cam {
  const nk = Math.min(MAX_K, Math.max(MIN_K, k))
  const px = c.x - W / c.k / 2 + fx * (W / c.k),
    py = c.y - H / c.k / 2 + fy * (H / c.k)
  return { k: nk, x: px + (c.x - px) * (c.k / nk), y: py + (c.y - py) * (c.k / nk) }
}
const DRAG_PX = 6 // finger or mouse movement below this is still a tap or click

/** Map view kept in the URL, so leaving for a concept and coming back returns to the same view. */
const MAP_KEYS = ['view', 'area', 'level', 'tier', 'z', 'x', 'y', 'fly'] as const
const listParam = (qs: URLSearchParams, key: string, allowed: readonly string[]) =>
  new Set((qs.get(key) ?? '').split(',').filter((v) => allowed.includes(v)))
const num = (v: string | null) =>
  v !== null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined

export function Constellation({
  concepts,
  path,
  people = [],
}: {
  concepts: Map<string, Concept>
  path?: LearningPath
  people?: Practitioner[]
}) {
  const nav = useNavigate()
  const progress = useProgress()
  const [qs, setQs] = useSearchParams()
  // Layer and selection live in the URL (`?layer=people&who=<id>` or `&uses=<concept>`), so the sidebar can link to them.
  const peopleOn = qs.get('layer') === 'people'
  const sel: Selection = peopleOn
    ? { who: qs.get('who') ?? undefined, uses: qs.get('uses') ?? undefined }
    : {}
  const setLayer = (on: boolean, extra: Selection = {}) => {
    const next = new URLSearchParams(qs)
    const switching = on !== peopleOn
    for (const k of ['layer', 'who', 'uses', ...(switching ? ['z', 'x', 'y'] : [])]) next.delete(k)
    if (on) next.set('layer', 'people')
    if (extra.who) next.set('who', extra.who)
    if (extra.uses) next.set('uses', extra.uses)
    setQs(next, { replace: !switching })
  }
  const select = (s: Selection) => setLayer(true, s)
  const [view, setView] = useState<'graph' | 'list'>(() =>
    qs.get('view') === 'list' ? 'list' : 'graph',
  )
  const [cats, setCats] = useState<Set<string>>(() => listParam(qs, 'area', CATEGORIES))
  const [levels, setLevels] = useState<Set<string>>(() => listParam(qs, 'level', LEVELS))
  const [tiers, setTiers] = useState<Set<string>>(() => listParam(qs, 'tier', TIERS))
  const [hover, setHover] = useState<string | null>(null)
  const filterRef = useRef<HTMLDetailsElement>(null)
  useDismiss(filterRef)
  const graph = useMemo(() => buildGraph(concepts), [concepts])
  const galaxy = useMemo(() => buildGalaxy(concepts, graph), [concepts, graph])
  const { width: W, height: H } = galaxy
  const home: Cam = { x: W / 2, y: H / 2, k: peopleOn ? PEOPLE_K : 1 }
  const [cam, setCamRaw] = useState<Cam>(() => ({
    x: num(qs.get('x')) ?? home.x,
    y: num(qs.get('y')) ?? home.y,
    k: Math.min(MAX_K, Math.max(MIN_K, num(qs.get('z')) ?? home.k)),
  }))
  const camRef = useRef(cam)
  const anim = useRef(0)
  const svgRef = useRef<SVGSVGElement>(null)
  const [mapPx, setMapPx] = useState(W) // rendered map width in px
  useEffect(() => {
    const el = svgRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setMapPx(el.clientWidth || W))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const clamp = useCallback(
    (c: Cam): Cam => {
      const k = Math.min(MAX_K, Math.max(MIN_K, c.k)),
        w = W / k / 2,
        h = H / k / 2
      // Zoomed out past the map the view is centred, with empty space (and background stars) around it.
      return {
        k,
        x: w * 2 >= W ? W / 2 : Math.min(W - w, Math.max(w, c.x)),
        y: h * 2 >= H ? H / 2 : Math.min(H - h, Math.max(h, c.y)),
      }
    },
    [W, H],
  )
  const setCam = useCallback(
    (c: Cam) => {
      camRef.current = clamp(c)
      setCamRaw(camRef.current)
    },
    [clamp],
  )
  const moveTo = (target: Cam) => {
    cancelAnimationFrame(anim.current)
    const from = camRef.current,
      to = clamp(target)
    if (prefersReducedMotion() || typeof requestAnimationFrame !== 'function') return setCam(to)
    const t0 = performance.now()
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 350),
        e = 1 - (1 - p) ** 3
      setCam({
        x: from.x + (to.x - from.x) * e,
        y: from.y + (to.y - from.y) * e,
        k: from.k + (to.k - from.k) * e,
      })
      if (p < 1) anim.current = requestAnimationFrame(tick)
    }
    anim.current = requestAnimationFrame(tick)
  }
  // Drag to pan and pinch to zoom (mouse, touch and pen). Movement under DRAG_PX stays a tap, so stars still open.
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef({ moved: false, sx: 0, sy: 0, pinch: 0 })
  const lastType = useRef('mouse')
  const [armed, setArmed] = useState<string | null>(null) // star previewed by a tap; the next tap opens it
  const [q, setQ] = useState('')
  const dist = () => {
    const [a, b] = [...pointers.current.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    lastType.current = e.pointerType || 'mouse'
    cancelAnimationFrame(anim.current)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = gesture.current
    if (pointers.current.size === 1)
      Object.assign(g, { moved: false, sx: e.clientX, sy: e.clientY })
    else {
      g.moved = true
      g.pinch = dist()
    }
  }
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    const g = gesture.current,
      el = e.currentTarget,
      b = el.getBoundingClientRect(),
      c = camRef.current
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size >= 2) {
      const d = dist()
      if (g.pinch > 0 && d > 0) {
        const [p1, p2] = [...pointers.current.values()]
        setCam(
          zoomAt(
            c,
            ((p1.x + p2.x) / 2 - b.left) / b.width,
            ((p1.y + p2.y) / 2 - b.top) / b.height,
            c.k * (d / g.pinch),
            W,
            H,
          ),
        )
      }
      g.pinch = d
      return
    }
    if (!g.moved && Math.hypot(e.clientX - g.sx, e.clientY - g.sy) > DRAG_PX) {
      g.moved = true
      el.setPointerCapture?.(e.pointerId)
    }
    if (g.moved && b.width > 0)
      setCam({
        ...c,
        x: c.x - ((e.clientX - prev.x) * (W / c.k)) / b.width,
        y: c.y - ((e.clientY - prev.y) * (H / c.k)) / b.height,
      })
  }
  const onPointerEnd = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId)
    gesture.current.pinch = 0
  }
  /** A click that ends a drag or pinch is not a tap. */
  const wasDrag = () => gesture.current.moved
  const zoomBy = (f: number) => moveTo({ ...camRef.current, k: camRef.current.k * f })

  // Wheel zoom towards the pointer; registered natively so the page does not scroll.
  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault()
      const b = el.getBoundingClientRect(),
        c = camRef.current
      setCam(
        zoomAt(
          c,
          (ev.clientX - b.left) / b.width,
          (ev.clientY - b.top) / b.height,
          c.k * Math.exp(-ev.deltaY * 0.002),
          W,
          H,
        ),
      )
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [view, W, H, setCam])
  useEffect(() => () => cancelAnimationFrame(anim.current), [])
  // Switching layer refits the map (the people ring sits outside the areas).
  const lastLayer = useRef(peopleOn)
  useEffect(() => {
    if (lastLayer.current === peopleOn) return
    lastLayer.current = peopleOn
    moveTo(home)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peopleOn])

  // The current view as URL params; other params are kept.
  const mapParams = new URLSearchParams(qs)
  MAP_KEYS.forEach((key) => mapParams.delete(key))
  if (view === 'list') mapParams.set('view', 'list')
  if (cats.size) mapParams.set('area', [...cats].join(','))
  if (levels.size) mapParams.set('level', [...levels].join(','))
  if (tiers.size) mapParams.set('tier', [...tiers].join(','))
  if (cam.k !== home.k || cam.x !== home.x || cam.y !== home.y) {
    mapParams.set('z', cam.k.toFixed(2))
    mapParams.set('x', cam.x.toFixed(0))
    mapParams.set('y', cam.y.toFixed(0))
  }
  const mapSearch = mapParams.toString()
  // Concept links carry the map URL, so "Back to map" on a concept page returns to this view.
  const back = { map: `/${mapSearch ? `?${mapSearch}` : ''}` }
  // A star opens its lesson from where it sits, so the lesson can grow out of it.
  const open = (id: string, star: Element) =>
    nav(`/c/${id}`, { state: { ...back, from: centreOf(star) } })
  // Replace (not push) after a short pause, so zooming does not flood the history.
  useEffect(() => {
    if (mapSearch === qs.toString()) return
    const id = setTimeout(() => setQs(new URLSearchParams(mapSearch), { replace: true }), 150)
    return () => clearTimeout(id)
  }, [mapSearch, qs, setQs])

  const detail = !peopleOn && cam.k >= DETAIL_K
  const visible = (c: { id: string; category: string; level: string }) =>
    (!cats.size || cats.has(c.category)) &&
    (!levels.size || levels.has(c.level)) &&
    (!tiers.size || !!concepts.get(c.id)?.models?.tiers.some((t) => tiers.has(t)))
  const shown = graph.nodes.filter(visible).length
  const near = hover ? neighbours(graph, hover) : null
  const pathEdges = new Set(
    (path?.ids ?? []).slice(1).map((id, i) => [path!.ids[i], id].sort().join('|')),
  )
  const pos = galaxy.pos
  const area = new Map(galaxy.areas.map((a) => [a.id, a]))
  const unexplored = galaxy.areas.filter((a) => !a.explored).length
  const toggle = (set: Set<string>, v: string, put: (s: Set<string>) => void) => {
    const next = new Set(set)
    if (next.has(v)) next.delete(v)
    else next.add(v)
    put(next)
  }
  const needle = q.trim().toLowerCase()
  const matches = needle
    ? graph.nodes
        .filter(
          (n) =>
            visible(n) &&
            (n.title.toLowerCase().includes(needle) ||
              n.id.includes(needle) ||
              concepts.get(n.id)?.takeaway.toLowerCase().includes(needle)),
        )
        .slice(0, 6)
    : []
  /** Fly to a concept's star, preview it (on touch that is the first tap) and move focus to it. */
  const flyTo = (id: string) => {
    const p = pos.get(id)
    if (!p) return
    setQ('')
    setArmed(id)
    setHover(id)
    moveTo({ x: p.x, y: p.y, k: Math.max(camRef.current.k, AREA_K) })
    setTimeout(
      () =>
        svgRef.current
          ?.querySelector<SVGElement>(`[data-testid="node-${id}"]`)
          ?.focus({ preventScroll: true }),
      prefersReducedMotion() ? 0 : 380,
    )
  }
  const dim = (id: string) => (hover ? id !== hover && !near!.has(id) : false)
  const openArea = (id: Category) => {
    const a = area.get(id)!
    svgRef.current?.focus({ preventScroll: true }) // the area stops being a tab stop when zoomed in; Tab then reaches its concepts
    moveTo({ x: a.x, y: a.y, k: AREA_K })
  }
  // `?fly=<area>` (from the sidebar's Areas tree) flies the map to that area; the param is then dropped.
  const fly = qs.get('fly')
  useEffect(() => {
    if (fly && area.has(fly as Category)) openArea(fly as Category)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fly])
  const vw = W / cam.k,
    vh = H / cam.k
  const s = 1 / cam.k // keeps text and strokes a steady size on screen
  // Text size in map units that renders at base px, but never under 11px even when the map shrinks (#155).
  const fs = (base: number) => Math.max(base, (MIN_LABEL_PX * W) / mapPx) * s
  const onKey = (e: React.KeyboardEvent) => {
    const c = camRef.current,
      d = vw * 0.15
    const keys: Record<string, () => void> = {
      '+': () => zoomBy(STEP),
      '=': () => zoomBy(STEP),
      '-': () => zoomBy(1 / STEP),
      '0': () => moveTo(home),
      Escape: () => moveTo(home),
      ArrowLeft: () => moveTo({ ...c, x: c.x - d }),
      ArrowRight: () => moveTo({ ...c, x: c.x + d }),
      ArrowUp: () => moveTo({ ...c, y: c.y - d }),
      ArrowDown: () => moveTo({ ...c, y: c.y + d }),
    }
    if (keys[e.key]) {
      e.preventDefault()
      keys[e.key]()
    }
  }
  // Area the view is centred on once zoomed in.
  const crumb = detail
    ? galaxy.areas.find((a) => Math.hypot(a.x - cam.x, (a.y - cam.y) / 0.78) <= a.r)?.id
    : undefined
  const status = detail
    ? `${shown} of ${graph.nodes.length} concepts shown${shown === 0 ? ': none match these filters, so clear a filter.' : ''}`
    : peopleOn
      ? `${people.length} people and repos around ${graph.nodes.length} concepts. Click one to see the concepts it uses, or a concept to see who uses it.`
      : `${galaxy.areas.length} areas, ${graph.nodes.length} concepts; ${unexplored} areas have no lessons yet. Click an area or zoom in to see its concepts.`

  return (
    <section aria-labelledby="map-heading" className="map-page">
      <h2 id="map-heading" className="sr-only">
        Concept map
      </h2>
      <p className="map-summary" data-testid="map-summary">
        {galaxy.areas.length} areas · {graph.nodes.length} concepts
        <span className="scroll-hint"> · scroll the chips for all areas →</span>
      </p>
      <div role="group" aria-label="Legend and filters" data-testid="legend" className="map-legend">
        {CATEGORIES.map((c) => {
          const a = area.get(c)!
          return (
            <button
              key={c}
              data-testid={`legend-${c}`}
              aria-pressed={cats.has(c)}
              aria-label={a.explored ? c : `${c} (unexplored)`}
              onClick={() => toggle(cats, c, setCats)}
              style={{ opacity: a.explored ? 1 : 0.6 }}
            >
              <span
                aria-hidden="true"
                style={{
                  display: 'inline-block',
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  marginRight: 6,
                  background: a.explored ? AREA_COLOURS[c] : 'transparent',
                  border: `1.5px ${a.explored ? 'solid' : 'dashed'} ${AREA_COLOURS[c]}`,
                }}
              />
              {areaLabel(c)}{' '}
              <small style={{ color: theme.muted }}>
                {a.explored
                  ? `${a.ids.filter((id) => isDone(progress, id)).length}/${a.ids.length}`
                  : 'unexplored'}
              </small>
            </button>
          )
        })}
      </div>
      <div role="group" aria-label="Filter and view" className="map-bar">
        <details className="filter quiet" ref={filterRef} data-testid="filter">
          <summary>
            Filter{levels.size + tiers.size > 0 ? ` (${levels.size + tiers.size})` : ''}
          </summary>
          <div className="filter-panel">
            <div role="group" aria-label="Level">
              {LEVELS.map((l) => (
                <button
                  key={l}
                  aria-pressed={levels.has(l)}
                  onClick={() => toggle(levels, l, setLevels)}
                >
                  {l}
                </button>
              ))}
            </div>
            <div role="group" aria-label="Model tier">
              {TIERS.map((t) => (
                <button
                  key={t}
                  data-testid={`tier-${t}`}
                  aria-pressed={tiers.has(t)}
                  onClick={() => toggle(tiers, t, setTiers)}
                >
                  {t} model
                </button>
              ))}
            </div>
          </div>
        </details>
        {(cats.size > 0 || levels.size > 0 || tiers.size > 0) && (
          <button
            onClick={() => {
              setCats(new Set())
              setLevels(new Set())
              setTiers(new Set())
            }}
          >
            Clear filters
          </button>
        )}
        <div role="group" aria-label="Map layer" className="layer-toggle quiet">
          <button aria-pressed={!peopleOn} onClick={() => peopleOn && setLayer(false)}>
            Concepts
          </button>
          <button
            aria-pressed={peopleOn}
            data-testid="layer-people"
            onClick={() => !peopleOn && setLayer(true)}
          >
            People &amp; repos
          </button>
        </div>
        {view === 'graph' && !peopleOn && (
          <div className="map-find quiet">
            <input
              type="search"
              aria-label="Find a concept on the map"
              placeholder="Find on map"
              data-testid="map-find"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setQ('')
                if (e.key === 'Enter' && matches[0]) flyTo(matches[0].id)
              }}
            />
            {q.trim() !== '' && (
              <ul aria-label="Matching concepts" data-testid="map-find-results">
                {matches.length === 0 && <li className="none">No concept matches “{q.trim()}”.</li>}
                {matches.map((n) => (
                  <li key={n.id}>
                    <button data-testid={`find-${n.id}`} onClick={() => flyTo(n.id)}>
                      {n.title}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <button
          className="view-toggle quiet"
          onClick={() => setView(view === 'graph' ? 'list' : 'graph')}
        >
          {view === 'graph' ? 'List view' : 'Graph view'}
        </button>
      </div>
      {view === 'graph' && (
        <nav aria-label="Breadcrumb" className="crumbs">
          {crumb ? (
            <>
              <button className="link" onClick={() => moveTo(home)}>
                Atlas
              </button>
              {' › '}
              <span aria-current="page">{areaLabel(crumb)}</span>
            </>
          ) : (
            <span aria-current="page">Atlas</span>
          )}
        </nav>
      )}
      <p role="status" className="hint">
        {status}
      </p>
      {view === 'graph' ? (
        <div className={peopleOn && (sel.who || sel.uses) ? 'map-row with-panel' : 'map-row'}>
          <div className="map">
            <svg
              ref={svgRef}
              width="100%"
              viewBox={`${cam.x - vw / 2} ${cam.y - vh / 2} ${vw} ${vh}`}
              tabIndex={0}
              onKeyDown={onKey}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerEnd}
              onPointerCancel={onPointerEnd}
              onClick={(e) => {
                // A tap on empty map closes a touch preview.
                if (!wasDrag() && !(e.target as Element).closest('[role="link"]')) {
                  setArmed(null)
                  if (lastType.current === 'touch') setHover(null)
                }
              }}
              role="group"
              aria-label="Atlas map. Drag to pan, pinch or plus and minus to zoom, arrow keys pan, 0 shows all areas."
              data-testid="graph"
              data-zoom={detail ? 'detail' : 'areas'}
              style={{
                background: theme.bg,
                borderRadius: 'var(--radius)',
                border: `0.5px solid ${theme.line}`,
                touchAction: 'none',
                cursor: 'grab',
              }}
            >
              {backdrop(W, H).map((b, i) => (
                <circle
                  key={`bg${i}`}
                  cx={b.x}
                  cy={b.y}
                  r={b.r * s}
                  fill="var(--sky-dot)"
                  opacity={b.o}
                />
              ))}
              {!detail &&
                !peopleOn &&
                galaxy.bridges
                  .filter((b) => b.count >= 2 || cats.has(b.from) || cats.has(b.to))
                  .map((b) => {
                    const a = area.get(b.from)!,
                      z = area.get(b.to)!
                    return (
                      <line
                        key={`${b.from}-${b.to}`}
                        x1={a.x}
                        y1={a.y}
                        x2={z.x}
                        y2={z.y}
                        stroke={theme.line}
                        strokeWidth={1 + b.count}
                        opacity="0.35"
                      >
                        <title>{`${b.count} link${b.count > 1 ? 's' : ''}`}</title>
                      </line>
                    )
                  })}
              {galaxy.areas.map((a) => {
                const col = AREA_COLOURS[a.id],
                  on = !cats.size || cats.has(a.id)
                const label = a.explored
                  ? `${areaLabel(a.id)}: ${a.ids.length} concept${a.ids.length > 1 ? 's' : ''}. Open area`
                  : `${areaLabel(a.id)}: unexplored, no lessons yet`
                return (
                  <g
                    key={a.id}
                    role="button"
                    tabIndex={detail || peopleOn ? -1 : 0}
                    aria-label={label}
                    data-testid={`area-${a.id}`}
                    data-state={a.explored ? 'explored' : 'unexplored'}
                    style={{ cursor: 'pointer', pointerEvents: peopleOn ? 'none' : undefined }}
                    onClick={() => !wasDrag() && openArea(a.id)}
                    onKeyDown={(e) =>
                      (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), openArea(a.id))
                    }
                  >
                    <ellipse
                      opacity={(on ? 1 : 0.3) * (a.explored ? 1 : 0.55) * (peopleOn ? 0.45 : 1)}
                      cx={a.x}
                      cy={a.y}
                      rx={a.r}
                      ry={a.r * 0.78}
                      fill={col}
                      fillOpacity={a.explored ? 0.07 : 0.02}
                      stroke={col}
                      strokeOpacity={a.explored ? 0.55 : 0.6}
                      strokeWidth={1.2 * s}
                      strokeDasharray={a.explored ? undefined : `${5 * s} ${4 * s}`}
                    />
                    {!detail &&
                      !peopleOn &&
                      a.ids.map((id) => (
                        <Star
                          key={id}
                          id={`a-${id}`}
                          x={pos.get(id)!.x}
                          y={pos.get(id)!.y}
                          r={4}
                          colour={col}
                          hollow={!isDone(progress, id)}
                        />
                      ))}
                    <text
                      x={a.x}
                      y={
                        detail ? a.y - a.r * 0.78 - 6 * s : a.y + (a.explored ? a.r * 0.78 + 22 : 4)
                      }
                      textAnchor="middle"
                      fontSize={fs(20)}
                      fill={a.explored ? theme.text : theme.muted}
                      fontFamily="var(--font)"
                      opacity={peopleOn ? 0.5 : 1}
                    >
                      {areaLabel(a.id)}
                    </text>
                    {!detail && (
                      <text
                        x={a.x}
                        y={a.explored ? a.y + a.r * 0.78 + 40 : a.y + 24}
                        textAnchor="middle"
                        fontSize={fs(13)}
                        fill={theme.muted}
                        fontFamily="var(--font)"
                      >
                        {a.explored
                          ? `${a.ids.length} concept${a.ids.length > 1 ? 's' : ''}`
                          : 'unexplored'}
                      </text>
                    )}
                    {detail && !a.explored && (
                      <text
                        x={a.x}
                        y={a.y}
                        textAnchor="middle"
                        fontSize={fs(13)}
                        fill={theme.muted}
                        fontFamily="var(--font)"
                      >
                        No lessons yet
                      </text>
                    )}
                  </g>
                )
              })}
              {peopleOn && (
                <PeopleOverlay
                  people={people}
                  concepts={concepts}
                  pos={pos}
                  W={W}
                  H={H}
                  s={s}
                  sel={sel}
                  select={select}
                />
              )}
              {detail &&
                graph.edges.map((e) => {
                  const a = graph.nodes.find((n) => n.id === e.from)!,
                    b = graph.nodes.find((n) => n.id === e.to)!
                  const pa = pos.get(e.from)!,
                    pb = pos.get(e.to)!
                  const onPath = pathEdges.has([e.from, e.to].sort().join('|'))
                  const lit = hover && (e.from === hover || e.to === hover)
                  return (
                    <line
                      key={`${e.from}-${e.to}`}
                      x1={pa.x}
                      y1={pa.y}
                      x2={pb.x}
                      y2={pb.y}
                      data-testid="edge"
                      stroke={onPath ? theme.violetSoft : theme.line}
                      style={{ strokeWidth: `calc(var(--link-w) * ${(onPath ? 2.2 : 1) * s}px)` }}
                      opacity={!(visible(a) && visible(b)) ? 0.1 : hover && !lit ? 0.2 : 1}
                    >
                      <title>{e.rel}</title>
                    </line>
                  )
                })}
              {detail &&
                graph.nodes.map((n) => {
                  const c = concepts.get(n.id)!,
                    p = pos.get(n.id)!
                  const r = (RADIUS[n.level] * DETAIL_K) / cam.k,
                    on = visible(n)
                  const focus = () => {
                    setHover(n.id)
                    const cur = camRef.current,
                      w = W / cur.k / 2,
                      h = H / cur.k / 2
                    if (Math.abs(p.x - cur.x) > w * 0.85 || Math.abs(p.y - cur.y) > h * 0.85)
                      moveTo({ ...cur, x: p.x, y: p.y })
                  }
                  return (
                    <g
                      key={n.id}
                      role="link"
                      tabIndex={on ? 0 : -1}
                      aria-label={`${n.title}${isDone(progress, n.id) ? ' (done)' : ''}: ${c.takeaway}`}
                      data-testid={`node-${n.id}`}
                      data-done={isDone(progress, n.id) || undefined}
                      style={{ cursor: 'pointer', pointerEvents: on ? undefined : 'none' }}
                      aria-hidden={!on || undefined}
                      onClick={(e) => {
                        if (wasDrag()) return
                        // Touch: the first tap previews the star, the next tap on it opens the lesson.
                        if (lastType.current === 'touch' && armed !== n.id) {
                          setArmed(n.id)
                          setHover(n.id)
                          return
                        }
                        open(n.id, e.currentTarget)
                      }}
                      onKeyDown={(e) => e.key === 'Enter' && open(n.id, e.currentTarget)}
                      onMouseEnter={() => setHover(n.id)}
                      onMouseLeave={() => setHover(null)}
                      onFocus={focus}
                      onBlur={() => setHover(null)}
                    >
                      <circle cx={p.x} cy={p.y} r={r + 5 * s} fill="transparent" />
                      <g opacity={!on ? 0.35 : dim(n.id) ? 0.4 : 1}>
                        <Star
                          id={`n-${n.id}`}
                          x={p.x}
                          y={p.y}
                          r={r}
                          colour={AREA_COLOURS[n.category]}
                          hollow={!isDone(progress, n.id)}
                        />
                      </g>
                      {/* Labels stay full opacity (muted, not faded) so filtered-out text keeps 4.5:1 contrast. */}
                      <text
                        x={p.x}
                        y={p.y + r + 14 * s}
                        textAnchor="middle"
                        fontSize={fs(13)}
                        fill={on && !dim(n.id) ? theme.text : theme.muted}
                        fontFamily="var(--font)"
                      >
                        {n.title}
                      </text>
                    </g>
                  )
                })}
            </svg>
            {detail && hover && concepts.has(hover) && pos.get(hover) && (
              <div
                className="star-peek"
                role="tooltip"
                data-testid="star-peek"
                data-armed={armed === hover || undefined}
                style={{
                  left: `${((pos.get(hover)!.x - (cam.x - vw / 2)) / vw) * 100}%`,
                  top: `${((pos.get(hover)!.y - (cam.y - vh / 2)) / vh) * 100}%`,
                }}
              >
                <strong>{concepts.get(hover)!.title}</strong>
                <span>{concepts.get(hover)!.hook ?? concepts.get(hover)!.takeaway}</span>
                {armed === hover && (
                  <button
                    className="primary"
                    data-testid="peek-open"
                    onClick={(e) => {
                      const node = svgRef.current?.querySelector(`[data-testid="node-${hover}"]`)
                      if (node) open(hover, node)
                      e.stopPropagation()
                    }}
                  >
                    Tap again to open
                  </button>
                )}
              </div>
            )}
            <div className="zoom" role="group" aria-label="Zoom">
              <button
                aria-label="Zoom in"
                title="Zoom in"
                onClick={() => zoomBy(STEP)}
                disabled={cam.k >= MAX_K}
              >
                +
              </button>
              <button
                aria-label="Zoom out"
                title="Zoom out"
                onClick={() => zoomBy(1 / STEP)}
                disabled={cam.k <= MIN_K}
              >
                −
              </button>
              <button
                aria-label="Fit all areas"
                title="Fit all areas"
                onClick={() => moveTo(home)}
                disabled={cam.k === home.k}
              >
                ⤢
              </button>
            </div>
          </div>
          {peopleOn && (
            <PeoplePanel
              people={people}
              concepts={concepts}
              sel={sel}
              select={select}
              back={back}
            />
          )}
        </div>
      ) : (
        <ul data-testid="concept-list">
          {[...concepts.values()].filter(visible).map((c) => (
            <li key={c.id}>
              <Link to={`/c/${c.id}`} state={back}>
                {c.title}
              </Link>
              : {c.takeaway}
            </li>
          ))}
        </ul>
      )}
      <p style={{ color: theme.muted, fontSize: 13 }}>
        Each galaxy is a learning area; dashed ones have no lessons yet. Zoom in or click an area to
        see concepts: colour = area, size = level. Hover or tap a star to see its neighbours (tap it
        again to open); drag to pan and pinch to zoom; the bright route is the "
        {path?.title ?? 'start here'}" path.
      </p>
    </section>
  )
}
