import { Link } from 'react-router-dom'
import { EFFORT_GUIDE, MODEL_SOURCES, TIER_GUIDE } from '../core/models.ts'
import { TIERS } from '../core/schema.ts'

export function ModelsGuide() {
  return (
    <main>
      <Link to="/">← AI Atlas</Link>
      <h1>Choosing a model</h1>
      <p>
        Pick the cheapest tier that passes your own eval, and raise it only where it fails. Tiers,
        not versions: look up current model names in the docs below.
      </p>
      <h2>Tiers</h2>
      {TIERS.map((t) => (
        <section key={t} data-testid={`guide-${t}`}>
          <h3>
            {TIER_GUIDE[t].name} <small>({TIER_GUIDE[t].examples})</small>
          </h3>
          <p>
            <b>Use for:</b> {TIER_GUIDE[t].use}
          </p>
          <p>
            <b>Avoid for:</b> {TIER_GUIDE[t].avoid}
          </p>
        </section>
      ))}
      <h2>Reasoning effort</h2>
      <p>
        Effort is a second dial inside a tier: more thinking buys quality at the price of cost and
        latency.
      </p>
      <ul>
        {EFFORT_GUIDE.map((e) => (
          <li key={e.level}>
            <b>{e.level}:</b> {e.use}
          </li>
        ))}
      </ul>
      <h2>Keep learning</h2>
      <ul>
        <li>
          <Link to="/?fly=models">Models area on the map</Link>
        </li>
        <li>
          <Link to="/tracks/model-cost-specialist">Model &amp; cost track</Link>
        </li>
      </ul>
      <h2>Related lessons</h2>
      <ul>
        <li>
          <Link to="/c/small-vs-large-model">Small vs large model</Link>
        </li>
        <li>
          <Link to="/c/router-vs-one-big-model">Router vs one big model</Link>
        </li>
      </ul>
      <h2>Sources</h2>
      <ul>
        {MODEL_SOURCES.map((s) => (
          <li key={s.url}>
            <a href={s.url}>{s.author}</a>, {s.date}: {s.note}
          </li>
        ))}
      </ul>
    </main>
  )
}
