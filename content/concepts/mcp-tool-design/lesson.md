# The idea

Both lanes get the same six tasks. One agent sees many vague, overlapping tools; the other sees a few clear ones. The first picks wrong more often and retries, and every call carries the long tool list. Thin descriptions hurt the small set too.

# When to use / when not to

Merge tools that overlap, name them by purpose, and say when to use each and what it returns. Don't cut so far that real jobs lose their tool. Fewer tools also shrink what a mistake can touch (see least-privilege-tools).

# Watch for

- Cost: the tool list rides along in context on every call, so more tools means a higher cost per call.
- Rework: each wrong pick triggers a retry; count retries per task.
- Ticks: retries add time even when the final answer is right.
- Failure case: 40 similar tools with thin descriptions. Press both failure buttons to see sprawl and thin text each cause retries.

# Takeaway for beginners

Treat tool descriptions like instructions for a new colleague. If a person couldn't tell two tools apart, the agent can't either.
