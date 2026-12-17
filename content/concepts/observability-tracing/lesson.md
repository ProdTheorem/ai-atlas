# The idea

Six requests run through a multi-step pipeline. Some fail because one step goes wrong. The first lane logs only the final answer, so finding the cause means re-running every step by hand. The second lane records a trace of each step, at a small overhead, and points straight at the failing step, as long as that request was traced.

# When to use / when not to

Trace any pipeline with more than one model call or tool call. Keep full traces for errors and a sample of the rest. Do not trace sensitive inputs without a plan for redaction, and do not sample so thin that the failures you need to see are missing.

# Watch for

- Debugging effort per failure with and without a trace.
- The overhead paid on every traced request, failing or not.
- Failures that were not traced because the sampling rate was too low.
