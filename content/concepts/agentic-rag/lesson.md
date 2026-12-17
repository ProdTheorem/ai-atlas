# The idea

Both lanes answer the same six questions. One lane runs a single search per question. The agent reads each result, searches again if something is missing, and makes one last search to confirm. It stops at its step limit.

# When to use / when not to

Use an agent when answers need a second document that you can only name after reading the first. Keep one-shot retrieval for simple lookups with a latency budget. Always set a step limit. Use the failure button to see simple questions pay for searches they did not need.

# Trade-offs and metrics

- **Correct answers:** rise on multi-hop questions, where one search is blind.
- **Latency (ticks):** every extra search adds a wait.
- **Cost:** searches and model calls grow with each step.
- **Step limit:** too low and multi-hop questions cannot finish.

# Failure mode

Paying for a loop that adds nothing: on simple questions the agent searches again to confirm what the first search already found. Fixes: route simple questions to one-shot retrieval, cap steps, and stop as soon as the evidence is enough.

# Watch for

- Searches per question in each lane.
- Press the failure case: the agent doubles the searches for almost the same score.
- Lower the step limit to 1 and see multi-hop questions fail.

# Takeaway

Search more only when one search is not enough. Measure whether the extra steps changed the answer.
