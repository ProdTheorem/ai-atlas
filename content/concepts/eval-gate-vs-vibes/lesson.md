# What just happened

Both lanes make the same six prompt changes. Each one fixes its target case but may break another. Without an eval set, the agent spot-checks only the case it just fixed, so any regression ships unseen. With an eval set, every change runs against the stored cases: a regression in a covered area fails the gate and is reworked. A regression in an area the set does not cover still gets through.

# When to use / when not to

Build the eval set from real failures and keep it growing. Do not trust a pass from a tiny set. A larger set costs more per change, so size it to the risk. Set coverage to 1 to see false confidence, or raise fragility to see how often fixes break things.

# What to notice

- How many regressions the gate lane stops that the vibes lane ships.
- Spot checks pass a change that fixes its own case but breaks something unseen; the gate catches it.
- Compare the time added by running the evals.
