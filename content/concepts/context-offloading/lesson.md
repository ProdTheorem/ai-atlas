# What just happened

Both lanes run the same five tool calls. Without offloading, every output goes into the context window, so each step costs more than the last, and when the window is full the oldest content is dropped and the agent forgets earlier work. With offloading, outputs are stored outside the window and the agent retrieves only a small slice per step. Retrieval can miss the one line that mattered, and the agent then acts on incomplete data.

# When to use / when not to

Offload when tool outputs are large (logs, file reads, fetched pages) and mostly irrelevant to the next step. Keep it in context when outputs are small or every line matters. Drag retrieval precision to 0 to see the failure: cheaper context, wrong inputs. Raise output size to 10 to see the window overflow in the lane without offloading.

# What to notice

- How the context grows in the lane that keeps every tool output.
- Raise the output size: the in-context lane overflows, while the offloaded lane pays a small indexing fee and sometimes misses on retrieval.
- Compare cost across lanes as the work gets longer.
