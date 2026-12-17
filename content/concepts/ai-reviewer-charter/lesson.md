# The idea

Both lanes review the same six PRs, some of them risky. The unwritten reviewer drifts: it approves some risky changes and buries safe ones in nits. The charter reviewer applies fixed triggers, escalates matching changes to an owner and approves the rest. Too-strict triggers make owners wait on safe PRs.

# When to use / when not to

Write a charter once an AI reviews more than a few PRs: who it may approve for, what escalates, a nit cap, and that PR text is data, not orders. Load the rules from the base branch so a PR cannot rewrite them. Skip it for a solo repo. Raise strictness to see owners wait.

# Watch for

- Which lane approves a risky change.
- Press the too-strict case: fewer misses, but owners wait on safe PRs.
- The charter does not replace CI or the author, who still owns the merge.

# For beginners

A charter is a checklist the reviewer reads before every review. It makes verdicts repeatable and tells you when the reviewer is wrong.
