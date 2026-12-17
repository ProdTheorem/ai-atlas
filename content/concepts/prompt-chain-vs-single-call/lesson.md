# The idea

Both lanes do the same six tasks. One lane makes a single big call. The other splits each task into small steps with a check after each. On hard tasks the chain gets more right. On easy tasks it only adds delay and cost.

# When to use / when not to

Chain when one call fails often and the task splits into steps you can check. Each step adds a model call, so latency and cost grow with chain length. Do not chain easy tasks: quality is already high and you pay extra. Measure wrong answers, latency and cost per task, then add steps only where errors cluster.

# Watch for

- Hard task: which lane has fewer wrong answers, and what it costs in ticks.
- Press the failure button: on an easy task the chain is slower and dearer for the same quality.
- Add steps: each one adds cost whether or not it helps.

Takeaway for beginners: try one call first; split only when it keeps getting things wrong.
