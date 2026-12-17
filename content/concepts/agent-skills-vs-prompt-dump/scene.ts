// Batch 1 lesson: every instruction in the prompt vs skills loaded on demand.
import { defineScene, type SimEvent } from '../../../src/core/scene.ts'
import type { Rng } from '../../../src/core/rng.ts'

const TASKS = 4
const SKILL_COST = 3 // full text of one skill, per step it is in the prompt
const NAME_COST = 1 // name + description of one skill

const dilution = (skills: number) => Math.max(0, skills - 8) * 0.06 // chance the agent ignores the right instruction in a crowded prompt

function dump(rng: Rng, k: { skills: number }): SimEvent[] {
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'agent',
      caption: `agent has all ${k.skills} skills pasted into its prompt`,
    },
  ]
  for (let i = 0; i < TASKS; i++) {
    const task = `task-${i + 1}`,
      t = i * 2,
      ignored = rng.next() < dilution(k.skills)
    events.push(
      { t, kind: 'assign', actor: 'agent', target: task, caption: `agent starts ${task}` },
      {
        t,
        kind: 'work',
        actor: 'agent',
        target: task,
        caption: ignored
          ? `agent reads ${k.skills * SKILL_COST} units of instructions and ignores the right one (+1 rework)`
          : `agent reads ${k.skills * SKILL_COST} units of instructions and follows the right one`,
        metrics: { cost: k.skills * SKILL_COST, rework: ignored ? 1 : 0 },
      },
      {
        t: t + (ignored ? 2 : 1),
        kind: 'done',
        actor: 'agent',
        target: task,
        caption: ignored ? `${task} done the wrong way, redone` : `${task} done`,
      },
    )
  }
  events.push({
    t: TASKS * 2 + 1,
    kind: 'done',
    actor: 'agent',
    caption: 'Done: all instructions were in every prompt',
  })
  return events
}

function onDemand(rng: Rng, k: { skills: number; description: number }): SimEvent[] {
  const trigger = Math.min(0.95, 0.1 + 0.09 * k.description)
  const events: SimEvent[] = [
    {
      t: 0,
      kind: 'spawn',
      actor: 'agent',
      caption: `agent sees ${k.skills} skill names and descriptions only`,
    },
  ]
  let t = 0
  for (let i = 0; i < TASKS; i++) {
    const task = `task-${i + 1}`,
      fires = rng.next() < trigger
    events.push(
      { t, kind: 'assign', actor: 'agent', target: task, caption: `agent starts ${task}` },
      {
        t,
        kind: 'work',
        actor: 'agent',
        target: task,
        caption: fires
          ? `description matches: agent loads the skill (${SKILL_COST} units)`
          : 'description is too vague: no skill loads, agent improvises (+1 rework)',
        metrics: { cost: k.skills * NAME_COST + (fires ? SKILL_COST : 0), rework: fires ? 0 : 1 },
      },
      {
        t: t + (fires ? 1 : 2),
        kind: 'done',
        actor: 'agent',
        target: task,
        caption: fires ? `${task} done with the skill` : `${task} done without the skill, redone`,
      },
    )
    t += fires ? 2 : 3
  }
  events.push({ t, kind: 'done', actor: 'agent', caption: 'Done: skills were loaded on demand' })
  return events
}

export default defineScene({
  roles: { without: 'dump', with: 'onDemand' },
  claims: [
    {
      says: 'vague skill descriptions misfire',
      knobs: { description: 0 },
      measure: 'rework',
      lane: 'with',
      is: 'more',
      than: { lane: 'with', knobs: { description: 10 } },
      by: 10,
    },
    {
      says: 'a crowded dump gets ignored more',
      knobs: { skills: 16 },
      measure: 'rework',
      lane: 'without',
      is: 'more',
      than: { lane: 'without', knobs: { skills: 4 } },
    },
    {
      says: 'skills on demand are cheaper with many skills',
      knobs: { skills: 12, description: 10 },
      measure: 'cost',
      lane: 'with',
      is: 'less',
      than: 'without',
      eachSeed: true,
    },
  ],
  presentation: {
    laneLabels: { dump: 'Prompt dump (without)', onDemand: 'Skills on demand (with)' },
    failures: [
      { label: 'Show the failure case: vague descriptions', knob: 'description', value: 0 },
      { label: 'Show where the dump breaks: 16 skills', knob: 'skills', value: 16 },
    ],
    metrics: ['ticks', 'cost', 'rework'],
    verdict: ({ dump: a, onDemand: b }) =>
      b.metrics.rework >= 3 && b.metrics.rework > a.metrics.rework
        ? `Skills rarely fire (${b.metrics.rework} reworks): cheaper prompt, but the agent improvises. Descriptions are the trigger.`
        : a.metrics.rework > 0
          ? 'The crowded prompt makes the agent ignore instructions. Loading skills on demand is cheaper and more reliable.'
          : `On-demand skills cost less (${b.metrics.cost} vs ${a.metrics.cost}) with no extra misses here.`,
  },
  knobs: {
    skills: { label: 'Skills available', min: 4, max: 16, default: 8 },
    description: {
      label: 'Description quality (0 = vague, 10 = precise)',
      min: 0,
      max: 10,
      default: 8,
    },
  },
  assumptions: [
    `Toy model, not a benchmark: ${TASKS} tasks, each needing one skill; a full skill costs ${SKILL_COST} units, its name and description ${NAME_COST}`,
    "The prompt dump pays for every skill's full text on every task",
    'Above 8 skills the dump makes the agent ignore the right instruction with 6% more chance per skill',
    'Chance a skill loads = 10% + 9% per description point (max 95%); a miss costs 1 rework and 1 extra tick',
    'Every skill is equally likely to be the right one',
  ],
  lanes: { dump, onDemand },
})
