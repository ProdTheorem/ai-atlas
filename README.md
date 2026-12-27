# AI Atlas

A visual field guide to working with AI, for practising engineers. Each technique is a small animated **with-vs-without** scene with a knob, a failure case you can trigger, and plain takeaways. Trade-offs, failure modes and metrics first.

## Try it

```bash
npm install
npm run dev
```

Open the home page and pick a star on the map, or follow a track from the sidebar. Each lesson asks you to predict the outcome, then plays the scene, then checks what you took from it.

## What is in it

| Concept               | Lesson                                         | Failure case you can trigger                       |
| --------------------- | ---------------------------------------------- | -------------------------------------------------- |
| `swarm-vs-single`     | Many agents help only when work splits cleanly | High coupling: slower and costlier                 |
| `serial-vs-parallel`  | Parallel needs independent steps               | A dependency chain: no speed-up, extra rework      |
| `acceptance-criteria` | A gate with checkable criteria stops defects   | Vague criteria leak defects; over-strict ones loop |

All are toy models (assumptions are listed on every page), not benchmarks. The table shows three of the 50+ concepts in `content/concepts/`. What comes next is in the GitHub issues (label `type:lesson`); the shape of the Atlas is in [docs/ATLAS_MAP.md](docs/ATLAS_MAP.md).

## How it is built

- **Content is files in git:** one folder per concept in `content/concepts/<id>/` (`concept.yaml`, `lesson.md`, `scene.ts`). Adding a concept needs no edits elsewhere. `npm run new-concept <id>` scaffolds one.
- **Simulation is pure and deterministic** (`src/core`): `simulate(seed, knobs)` returns Timelines of plain events. No React, no randomness outside a seeded generator.
- **Drawing is swappable:** the UI plays Timelines only through a `Renderer` (placeholder shapes, or the "pro" renderer used by default). Lessons never import the UI.
- **Concept graph:** built from `links[]` in each `concept.yaml`, laid out as a constellation.
- Stack: Vite, React, TypeScript, zod. `npm test` runs schema, determinism, renderer and smoke tests; CI runs the same.

Docs: [architecture](docs/ARCHITECTURE.md) · [decisions](docs/DECISIONS.md) · [map](docs/ATLAS_MAP.md) · [research](docs/research/) · [work loop](CLAUDE.md) · [archive](docs/archive/)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [CRITERIA.md](CRITERIA.md).

## License

[MIT](LICENSE)
