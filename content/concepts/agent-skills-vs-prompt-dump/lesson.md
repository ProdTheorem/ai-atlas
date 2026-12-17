# What just happened

Both lanes get the same four tasks, each needing one of the available skills. In the prompt dump, every skill's full text sits in the prompt for every step: nothing is ever missed, but the cost is high, and with many skills the agent starts ignoring instructions. With skills, only a short name and description per skill is visible, and the full text loads when the agent decides a skill fits. If the description is vague, the skill is never picked and the agent improvises.

# When to use / when not to

Use on-demand skills when you have many instructions and only a few apply to each task. Keep everything in the prompt when there are only a few short instructions. The quality of the description is the trigger: set it to 0 to see skills that never fire, or push the skill count to 16 to see the dump overload the agent.

# What to notice

- How much of the context the dump lane fills before work even starts.
- Press the failure cases: vague descriptions mean a skill never fires, and 16 skills make the dump lane overflow.
- Compare cost, not only whether the task finished.
