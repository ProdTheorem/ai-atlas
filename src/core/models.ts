// Pure: guidance per model tier. Tiers, not model versions, so it does not go stale.
import type { Tier } from './schema.ts'

export const TIER_GUIDE: Record<
  Tier,
  { name: string; examples: string; use: string; avoid: string }
> = {
  small: {
    name: 'Small and fast',
    examples: 'the Haiku class',
    use: 'High volume, latency-sensitive, well-specified work: classification, extraction, routing, formatting, cheap sub-agent steps.',
    avoid: 'Open-ended reasoning, long multi-step plans, or tasks where one wrong step is costly.',
  },
  mid: {
    name: 'Mid, balanced',
    examples: 'the Sonnet class',
    use: 'The default for most coding, agent loops and writing: strong quality at a moderate price and speed.',
    avoid:
      'Paying for it on trivial calls, or expecting it to match frontier on the hardest problems.',
  },
  frontier: {
    name: 'Frontier, most capable',
    examples: 'the Opus class',
    use: "Hard reasoning, planning, ambiguous or high-stakes tasks, and review of other models' work.",
    avoid: 'Bulk or latency-bound calls: it costs the most and is the slowest.',
  },
}

export const EFFORT_GUIDE = [
  {
    level: 'low',
    use: 'Simple lookups and formatting. Lowest cost and latency; quality drops on anything needing a chain of steps.',
  },
  {
    level: 'medium',
    use: 'A sensible default. Most tasks gain little from more thinking beyond this.',
  },
  {
    level: 'high',
    use: 'Hard, multi-step or high-stakes problems. More thinking tokens means higher cost and latency, with diminishing returns.',
  },
] as const

export const MODEL_SOURCES = [
  {
    url: 'https://docs.anthropic.com/en/docs/about-claude/models/overview',
    author: 'Anthropic docs',
    date: '2026-12-17',
    note: "Current tiers and how they compare on speed, cost and capability; check it for today's model names.",
  },
  {
    url: 'https://docs.anthropic.com/en/docs/build-with-claude/extended-thinking',
    author: 'Anthropic docs',
    date: '2026-12-17',
    note: 'Thinking budget trades cost and latency for quality.',
  },
  {
    url: 'https://arxiv.org/abs/2305.05176',
    author: 'Chen, Zaharia, Zou (FrugalGPT)',
    date: '2023-05-09',
    note: 'Cheaper models handle many queries; keep costly ones for hard cases.',
  },
]
