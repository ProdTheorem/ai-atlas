# The idea

An agent works on four tasks in a loop: try, look at the result, try again. Some tasks can never be finished with the tools it has. The first lane has no stop condition and keeps trying until a hard wall at 14 steps. The second lane stops at your step cap and hands the task back with a note.

# When to use / when not to

Always set a cap, plus a budget or a "no progress in N steps" rule for long loops. Set the cap from the steps a normal success needs, with some headroom. A cap alone is blunt: a low one abandons tasks that were nearly done, so log every stop and review them.

# Watch for

- Impossible tasks that eat the full 14 steps in the uncapped lane.
- Solvable tasks stopped one step short by a low cap.
- Cost per solved task, not only total cost.
