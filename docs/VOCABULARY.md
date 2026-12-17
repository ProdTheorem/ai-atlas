# Vocabulary log

Terms the owner picked up while building AI Atlas. New terms are appended as they come up in chat. Later, each one can be linked into a lesson (`Lesson` column).

| Term                                      | Meaning (one line)                                                                | Came up when                          | Lesson                    |
| ----------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------- | ------------------------- |
| Field guide / reference                   | The trusted place people return to for how something is done                      | Naming the project ("a bible for AI") |                           |
| Extensible, content-driven architecture   | New content or features are added without changing the core code                  | Designing the concept-folder format   |                           |
| Parallel vs sequential (serial) execution | Work done at the same time vs one step after another                              | Swarm and serial lessons              | `serial-vs-parallel`      |
| Decoupling the presentation layer         | Keeping how it looks separate from how it works, so either can change             | Swappable Renderer                    |                           |
| Sandbox / playground                      | A safe page to try ideas without affecting the real thing                         | `/playground`                         |                           |
| Research pipeline / source curation       | Collecting and vetting outside material ("scraping" = automated page downloading) | Gathering what top engineers say      |                           |
| SVG                                       | Shapes described in code, so they stay sharp and can be clicked and tested        | Picking the stack                     |                           |
| Pull request (PR)                         | A proposed change on GitHub; "merge request" is GitLab's name                     | First PR                              |                           |
| Merging                                   | Accepting a PR so its changes land in `main`                                      | PR #1                                 |                           |
| CI workflow / workflow run / job          | The automatic check pipeline, one execution of it, and a task inside it           | The "all jobs failed" email           |                           |
| Quality gate                              | A check that must pass before anything ships                                      | Build-time schema check               | `acceptance-criteria`     |
| Build-time validation                     | Running a check as part of the build, so broken input stops it                    | M1 leftover                           |                           |
| Fold / reduce                             | Rebuilding state by applying a list of events in order                            | Step-back in the player               |                           |
| Event log / event sourcing                | Storing what happened as events and deriving state from them                      | Timeline engine                       |                           |
| Model routing                             | Sending each task to the cheapest model that does it well                         | Sonnet vs Opus per session            | `router-vs-one-big-model` |
| Scheduled agent / cron job                | An agent started automatically on a timer                                         | Continuous loop idea                  |                           |
| Backlog / work queue                      | The ordered list of work waiting to be done                                       | Overnight queue                       |                           |
| Definition of Ready                       | What a task needs before work may start (e.g. acceptance criteria)                | Loop safety                           |                           |
| Definition of Done                        | What must be true before a task counts as finished                                | Concept checklist                     |                           |
| Acceptance criteria                       | Testable conditions that say a task is done right                                 | Spec and every issue                  | `acceptance-criteria`     |
| Intake and triage                         | Where ideas arrive, and sorting, sizing and routing them                          | Cleaning up planning                  |                           |
| Kanban board                              | Columns (Inbox → Ready → In progress → Done) that show work moving                | GitHub Project board                  |                           |
| Transition                                | Animated change from one state or screen to the next                              | Smoothing the app (#107–#112)         |                           |
| Easing (ease-in / ease-out)               | How speed changes during motion: start slow (in) or end slow (out)                | Smoothing the app                     |                           |
| Duration                                  | How long an animation lasts; UI motion is usually 150–300 ms                      | Smoothing the app                     |                           |
| Stagger                                   | Starting similar animations one after another with a small delay                  | Predict reveal bars                   |                           |
| Shared-element transition                 | One element (a star) visibly grows into the next screen (the lesson)              | Map → lesson zoom                     |                           |
| Micro-interaction                         | A small, single-purpose response to an action (a check that pulses once)          | Predict reveal                        |                           |
| Spring                                    | Motion that follows physics (overshoot, settle) instead of a fixed curve          | Smoothing the app                     |                           |
| Reduced motion                            | The OS setting `prefers-reduced-motion`; the app then skips or fades motion       | Every animation                       |                           |
| Affordance                                | A visual hint of how something can be used (a handle looks draggable)             | Playback scrubber                     |                           |
| Hover / focus / active state              | How a control looks when pointed at, keyboard-selected, or pressed                | Star hover preview                    |                           |
| Empty state                               | What a screen shows when there is nothing to show yet                             | Design vocabulary                     |                           |
| Skeleton / loading state                  | Grey placeholder shapes shown while content loads                                 | Design vocabulary                     |                           |
| Progressive disclosure                    | Showing only what is needed now and revealing more on demand                      | Concept stepper                       |                           |
| Reveal                                    | The moment hidden information (the answer) is shown                               | Predict reveal                        |                           |
| Visual hierarchy                          | Size, colour and position telling the eye what matters first                      | Design vocabulary                     |                           |
| Whitespace                                | Empty space that separates and groups things                                      | Design vocabulary                     |                           |
| Density                                   | How much information fits in a given area                                         | Design vocabulary                     |                           |
| Alignment / grid                          | Lining things up on shared invisible lines so the page feels ordered              | Design vocabulary                     |                           |
| Contrast                                  | Difference in brightness or colour that makes things readable and distinct        | Design vocabulary                     |                           |
| Accent colour                             | The one highlight colour used for what matters (actions, selection)               | Dark purple theme                     |                           |
| Elevation                                 | How "raised" a surface looks (shadow, lighter fill); popovers sit higher          | Filter popover                        |                           |
| Type scale                                | A fixed set of text sizes used consistently                                       | Design vocabulary                     |                           |
| User flow                                 | The path of steps a person takes to get something done                            | Map → lesson → next                   |                           |
| Friction                                  | Anything that slows or annoys a person on their way                               | Smoothing the app                     |                           |
| Onboarding                                | How a first-time user is introduced to the product                                | Design vocabulary                     |                           |
| Call to action (CTA)                      | The main button or link that says what to do next                                 | "Next lesson"                         |                           |
| Wayfinding                                | Cues that tell people where they are and how to get elsewhere                     | Map, sidebar, progress bar            |                           |
