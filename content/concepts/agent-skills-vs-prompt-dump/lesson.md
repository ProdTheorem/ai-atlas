# The idea

Both lanes get the same four tasks, each needing one skill. The prompt dump puts every skill's full text in every step: nothing is missed, but cost is high and a crowded prompt gets ignored. With skills, only names and descriptions show, and the full text loads on demand. A vague description means the skill is never picked.

# When to use / when not to

Use on-demand skills when you have many instructions and only a few apply to each task. Keep everything in the prompt when there are only a few short instructions. The quality of the description is the trigger: set it to 0 to see skills that never fire, or push the skill count to 16 to see the dump overload the agent.

# Watch for

- How much of the context the dump lane fills before work even starts.
- Press the failure cases: vague descriptions mean a skill never fires, and 16 skills make the dump lane overflow.
- Compare cost, not only whether the task finished.
