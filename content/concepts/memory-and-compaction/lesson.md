# The idea

Both lanes run the same ten-step session. The raw lane keeps every turn until the window overflows, then early decisions fall off and the agent redoes work. The compacted lane summarises old turns and saves key decisions to a notes file. Compacting too hard still drops unrecorded decisions.

# When to use / when not to

Compact when sessions outgrow the window. Write decisions that must survive to a notes file first; summaries are lossy. Skip compaction for short sessions: it only adds cost. Press the failure button to see an over-aggressive summary forget a decision.

# Watch for

- Which lane forgets decisions, and the rework that follows.
- The extra cost of summaries and notes when the window is big enough.
- Raise aggressiveness: redo counts climb even with notes.

Takeaway for beginners: write down what you decided, because summaries forget.
