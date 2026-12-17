# The idea

Each task, the agent must know three conventions: how to build, how to test, and your naming style. One lane guesses and is often wrong. The other reads an instructions file, and is right every time, unless the file is stale, when it follows the wrong rule with full confidence.

# When to use / when not to

Put in what the agent cannot infer: exact commands, layout, rules it breaks. Keep it short, since it loads every run. Nested files in subfolders (as in openai/codex) keep local rules local, and the nearest file usually wins. Do not paste docs into it; link or use skills.

# Watch for

- Wrong conventions per task, with and without the file.
- Stale rules: after a command changes, the file lane fails more.
- File length: a long file costs context and gets skimmed.

# Takeaway for beginners

Write down how to build and test your project in one short file, and update it when that changes.
