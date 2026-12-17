# The idea

Across several sessions an agent keeps making a few kinds of mistake. One lane corrects each in chat, so it returns next session. The other fixes each kind once: a rule in the instructions file plus a check that fails on it. Fixes that are vague do not hold.

# When to use / when not to

Use it for mistakes that recur: wrong commands, style breaks, skipped steps. Prefer a check (test, linter, script) over prose, since prose is easy to ignore. Skip it for one-off slips, and do not grow the file for every oddity; prune rules that no longer fire.

# Watch for

- Mistake kinds that come back after a "fix": the fix was vague.
- Effort spent writing fixes for kinds that never recur.
- Mistakes per session falling over time, not just in total.

# Takeaway for beginners

When the agent gets something wrong twice, stop explaining it again. Write it down where the agent reads it, and add a check that proves it.
