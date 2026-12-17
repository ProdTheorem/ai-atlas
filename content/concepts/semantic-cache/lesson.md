# What just happened

Both lanes get the same eight queries. Without a cache every query calls the model. With a cache, each query is first compared to earlier ones; if a similar one scores above the threshold, its answer is reused for a fraction of the cost. Some earlier queries only look similar, and a loose threshold serves their answer by mistake.

# When to use / when not to

Cache when many users ask near-identical questions and the answers stay valid, such as FAQs and support. Do not cache when answers depend on personal data, fresh data or small wording differences. Start strict, and measure the wrong-hit rate on real queries before loosening the threshold.

# What to notice

- Cache hits cost almost nothing and take one tick.
- Press the loose threshold case: lookalike queries get someone else's answer.
- Every miss still pays the lookup fee on top of the model call.
