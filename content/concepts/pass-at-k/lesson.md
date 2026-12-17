# The idea

An agent can succeed on a task one run and fail it the next. Without repeats, one run decides each change, so luck approves bad changes and rejects good ones. With k runs per change, you count passes and accept only a clear majority. Too small a k, or a flaky grader, brings the errors back.

# When to use / when not to

pass@k asks "did any of k runs succeed?" and shows what the agent can do at best. pass^k asks "did all k succeed?" and shows reliability, which is what users feel. Use several runs when behaviour is non-deterministic and a wrong verdict is costly. Each run costs money and time, so size k to the risk. Fix a flaky grader before adding runs.

# Watch for

- Wrong verdicts in the single-run lane: lucky passes and unlucky fails.
- Cost rising with k while errors fall, then flattening.
- Set k to 1 to see the benefit vanish, or raise grader flakiness to see extra runs stop helping.

# Takeaway for beginners

One try proves little. Run it several times, and make sure the check itself is reliable.
