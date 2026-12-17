# The idea

Both lanes get the same task and seed. The single agent works through the subtasks in order. The swarm splits them, but every handoff re-sends context and every dependent subtask waits for its predecessor, then fixes clashes. The swarm also pays to load context per agent and to merge at the end.

# When to use / when not to

Use a swarm when subtasks are independent, such as researching separate questions or editing separate files. Keep one agent when subtasks build on each other, when the whole task fits in one context, or when cost matters more than wall-clock time. Raise coupling to 10 to see the swarm lose on both time and cost.

# Failure mode

Inter-agent misalignment, a failure group in the taxonomy of Cemri et al.: agents lose context in a handoff, hold conflicting assumptions or repeat work, so the merge needs rework. Fixes: split only independent subtasks, pass the whole relevant context, and keep one agent when pieces depend on each other.

# Watch for

- How adding agents speeds up independent work.
- Press the high coupling case: agents wait on each other and cost more.
- Compare cost as well as time.
