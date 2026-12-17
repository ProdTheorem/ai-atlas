# The idea

Eight calls share a long prefix: system prompt, tools and documents. The first lane pays full price for the whole prompt each time. The second lane caches the prefix: the first call pays a write premium, later calls read it at a deep discount. The cache expires if calls come too far apart, and any edit to the prefix starts it over.

# When to use / when not to

Cache when a large part of the prompt is identical across calls that arrive close together. Do not cache short prompts, rarely repeated calls, or prefixes that change often: the write premium is a loss. Put stable text first and per-call text last.

# Watch for

- The write premium on the first call and on every miss.
- Gaps longer than the cache lifetime.
- Edits to the prefix, such as a timestamp near the top of the prompt.
