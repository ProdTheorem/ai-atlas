# The idea

Eight turns of a conversation pile into a window of 20 units. A pinned rule from the start takes 2 units. The first lane just appends everything and the oldest text falls off when the window is full, taking the rule with it. The second lane pins the rule and compacts old turns into short summaries once usage passes a threshold. Compaction costs a little and can drop a detail.

# When to use / when not to

Budget the window whenever sessions run long or tools return large outputs. Pin what must never be lost and compact the rest. Do not compact too eagerly: every summary loses something, so compact late enough to keep detail and early enough to leave room to answer.

# Watch for

- The turn where the rule silently drops out of the window.
- Details lost in summaries when the threshold is set low.
- Turn size: bigger turns hit the limit sooner.
