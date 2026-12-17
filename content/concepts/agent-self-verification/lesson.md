# The idea

An agent finishes five changes, and some contain bugs. One lane reports done and hands every bug to you. The other runs tests and linters, reads the failures and fixes what the checks catch. A check that covers little catches little, and still costs a run.

# When to use / when not to

Always give the agent a command it can run: tests, type check, linter, or starting the app. Cheap, fast checks first. It pays less where checks are slow, flaky or thin, and a green result is not proof of correctness. Keep your review for what checks cannot see.

# Watch for

- Bugs reaching review in each lane.
- Check coverage: weak checks add cost and catch nothing.
- False green: passing tests that never exercise the change.

# Takeaway for beginners

Tell the agent how to test its own work, and ask it to run the tests before saying it is done.
