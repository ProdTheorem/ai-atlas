import { Link } from 'react-router-dom'
import { AREA_COLOURS } from './areas.ts'
import { Star, STAR_VARIANTS } from './Star.tsx'

/** /stars: compare the star prototypes. Use ?star=<name> on the home page to try one in the real map. */
export function StarPrototypes() {
  const cols = Object.values(AREA_COLOURS)
  return (
    <main>
      <Link to="/">← AI Atlas</Link>
      <h1>Star prototypes</h1>
      <p>
        Pick one, then open the map with <code>/?star=name</code> to see it in place. Intro, core
        and advanced lessons use three sizes.
      </p>
      {STAR_VARIANTS.map((v) => (
        <section key={v} aria-label={v}>
          <h2>
            {v}{' '}
            <small>
              <Link to={`/?star=${v}`}>try on the map</Link>
            </small>
          </h2>
          <svg
            width="100%"
            viewBox="0 0 640 90"
            style={{ background: '#0c0a14', borderRadius: 10 }}
          >
            {cols.map((c, i) => (
              <Star
                key={i}
                id={`${v}-${i}`}
                x={40 + i * 62}
                y={45}
                r={i % 3 === 0 ? 9 : i % 3 === 1 ? 12 : 15}
                colour={c}
                variant={v}
              />
            ))}
          </svg>
        </section>
      ))}
    </main>
  )
}
