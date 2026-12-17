# The idea

One lane writes a draft and ships it. The other lane has a critic score the draft and the agent revise it, round after round. Early rounds lift quality a lot; later ones add little. A bar and a round cap stop the loop. Without them, cost keeps climbing.

# When to use / when not to

Use the loop when a clear criterion exists, a critic can apply it, and revision measurably helps, such as code against tests or translation against a rubric. Skip it when one shot is already good enough, or when the critic cannot judge better than the writer. Trade-offs: extra latency and cost per round, diminishing returns, and a critic that can be wrong. Track final quality, rounds used, and cost per quality point. Failure case: no stop condition, so cost balloons while quality plateaus.

# Watch for

- Quality gained per round shrinking as rounds go on.
- The failure button: an unreachable bar and a high cap burn rounds that add almost nothing.
- Beginner takeaway: let the loop end when the work is good enough, not when you run out of budget.
