# The idea

Four tasks need doing. In one lane you sit with the agent and spend attention on every step. In the other it runs alone and returns a pull request, and you spend attention only on review. A vague task returns a wrong PR: you review it, reject it and then do the work yourself.

# When to use / when not to

Use it for well-specified tasks with a clear check, such as a bug with a failing test. Run in a sandbox with a stop rule and a budget. Do not use it where requirements are unclear or each step needs a decision. Measure PRs accepted per attention spent, not agent runs started.

# Watch for

- PRs you reject: each costs a review plus the redo.
- Task clarity: vague tasks erase the saving.
- Runaway runs with no stop rule or sandbox.

# Takeaway for beginners

Hand off only tasks you could describe in a few sentences with a way to check them, then review the result like any pull request.
