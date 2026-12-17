# The idea

Eight turns pile into a window of 20 units, with a 2-unit rule pinned at the start. The first lane appends everything, so when the window fills the oldest text falls off, rule included. The second lane pins the rule and compacts old turns into short summaries past a threshold. Compaction costs a little and can drop a detail.

# When to use / when not to

Budget the window whenever sessions run long or tools return large outputs. Pin what must never be lost and compact the rest. Do not compact too eagerly: every summary loses something, so compact late enough to keep detail and early enough to leave room to answer.

# Watch for

- The turn where the rule silently drops out of the window.
- Details lost in summaries when the threshold is set low.
- Turn size: bigger turns hit the limit sooner.
