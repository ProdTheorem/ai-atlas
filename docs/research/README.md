# Research notes (summaries)

Findings from repo and article reads in December 2026. Claims are the authors' own and not independently verified; URLs were read through page summaries, not all re-checked.

## Repo reads (research 1-7)

- **React docs** (reactjs/react.dev, facebook/react): Learn pages are step-by-step with "You will learn" lists, no cyclic dependencies or forward references, authors follow their own steps as first-time readers, diagrams have alt text and captions, line highlighting draws attention to changes, `/llms.txt` sitemap. Adopted: the no-cycles rule, the "what you will learn" idea.
- **cursor/plugins**: one folder per plugin with a manifest, a CI validator, and an auto-merge guardrail limited to safe file types. Pattern: skills, agents, hooks and orchestration as plain files. Informs agent-skills and fleet lessons.
- **hiring-without-whiteboards, react-native**: README order is title, tl;dr, inclusion rules, then entries. CRITERIA/CONTRIBUTING files and a removal-by-PR rule make a curated list credible. Adopted: `CRITERIA.md`, README link bar.
- **Karpathy** (nanoGPT, micrograd, nn-zero-to-hero): small readable code ("~100 lines"), exact commands with expected numbers, easy-to-hard order, prerequisites stated. Adopted idea: "~N lines" per scene (not built).
- **simonw** (llm, til, simonwillison.net): dated change news, TIL notes with dates, tags and permalinks, plugin directory by category. Ideas: dated changelog, TIL-style notes.
- **llama.cpp, LLMs-from-scratch, aie-book**: two-command quickstart, ordered chapter table with quick vs full columns, per-chapter main notebook + exercises, stated hardware expectation, companion summaries and reading lists. Idea: quick vs full path table (issue in inbox).
- **Curriculum** (Anthropic _Building effective agents_; Hamel Husain on evals, hamel.dev/blog/posts/evals; Eugene Yan _LLM patterns_, eugeneyan.com/writing/llm-patterns): simplest solution first; checkpoints and stop conditions; judges must align with humans (raw agreement misleads on imbalanced classes); hybrid retrieval beats either alone; semantic caches can return wrong answers. Produced the ranked lesson candidates, now built or filed as `type:lesson` issues.

## UX reviews (ux 1-5, from source, early M6)

- **HCI (Nielsen)**: no pressed/active states, unclear playback state, silent resets on knob change, results hidden until the end, weak graph affordances. Fixed in UX pass 1.
- **Accessibility**: low-contrast borders, colour-only status, tiny status text, scene SVG exposes only the caption, chatty live regions, filtered nodes still focusable. Partly fixed; the rest is a `ready` issue.
- **Visual design**: no primary action, controls mixed together, bare knob values, weak idle feedback. Largely fixed.
- **Learning science**: no first instruction, no prediction step, takeaway as a spoiler, undefined jargon and metrics, no worked example. Became learning flow v2.
- **Sceptical engineer**: share a reproducible URL (done), one seed is one sample (open: "run N seeds"), undefined metrics (glossary done), assumptions that contradict code (open), results table only at the end (done).
