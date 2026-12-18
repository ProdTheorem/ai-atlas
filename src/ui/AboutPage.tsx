import { Link } from 'react-router-dom'
import { site } from './site.ts'

const STACK = [
  'TypeScript',
  'React 19',
  'Vite',
  'React Router',
  'zod',
  'Vitest',
  'ESLint + Prettier',
]

/** The engineering showcase (#143): how AI Atlas is built, with counts computed at build time. */
export function AboutPage() {
  return (
    <main className="about">
      <Link to="/">← AI Atlas</Link>
      <h1>About this project: how it is built</h1>
      <p>
        AI Atlas is a visual field guide to working with AI. It is also a portfolio piece, so this
        page shows the engineering behind it.
        {site.author && (
          <>
            {' '}
            Built by <strong data-testid="about-author">{site.author}</strong>.
          </>
        )}
      </p>
      {site.links.length > 0 && (
        <ul aria-label="Links" data-testid="about-links">
          {site.links.map((l) => (
            <li key={l.href}>
              <a href={l.href}>{l.label}</a>
            </li>
          ))}
        </ul>
      )}

      <h2>In numbers</h2>
      <ul data-testid="about-numbers">
        <li>
          <strong>{__LESSON_COUNT__}</strong> lessons
        </li>
        <li>
          <strong>{__TEST_COUNT__}</strong> automated tests
        </li>
      </ul>
      <p className="about-note">Counted from the repository when the site is built.</p>

      <h2>Why I built it</h2>
      <p>
        Practising engineers need trade-offs, failure modes and metrics, not hype. Each technique
        plays as a short with-versus-without animation you predict first, then watch, then check
        against numbers.
      </p>

      <h2>Tech stack</h2>
      <ul>
        {STACK.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>

      <h2>Architecture</h2>
      <p>Content and simulation are separate from drawing.</p>
      <pre className="about-flow" aria-label="core to timeline to renderer">
        {'core (pure, seeded)  →  Timeline (plain events)  →  Renderer (swappable)'}
      </pre>
      <ul>
        <li>
          <code>src/core</code> is pure and deterministic: no React, no clock, a seeded random
          generator. The same seed and knobs always give the same run.
        </li>
        <li>
          A scene simulates two lanes (with and without a technique) into Timelines of plain event
          data. The state at any tick is a fold of the events, so stepping back is free.
        </li>
        <li>
          The UI plays Timelines through a <code>Renderer</code>. Lessons never import the UI, so a
          new look needs no edits in <code>content/</code>.
        </li>
      </ul>

      <h2>How a lesson works</h2>
      <p>A lesson is one folder, and adding one needs no edits anywhere else:</p>
      <pre className="about-flow" data-testid="about-folder">
        {`content/concepts/<id>/
  concept.yaml   validated by a strict zod schema at build time
  lesson.md      the written explanation
  scene.ts       the seeded simulation`}
      </pre>

      <h2>How lessons are tested</h2>
      <p>
        Every lesson states claims about its toy model, such as "with a gate, fewer defects ship". A
        test runs the seeded scene and asserts each claim, so a lesson cannot say something its own
        simulation contradicts. Other tests cover the schema, determinism, the renderer swap and a
        smoke render of every lesson.
      </p>

      <h2>Continuous integration</h2>
      <p data-testid="about-ci">
        On every pull request GitHub Actions runs: lint, type-check, build, then the test suite. A
        change merges only when all four pass. (The repository is private, so there is no public
        status badge.)
      </p>
    </main>
  )
}
