# The idea

Eight requests hit a model API. Some attempts fail at random; some requests land in an outage where every attempt fails. The first lane makes one attempt and reports a failure. The second lane retries with growing waits (1, 2, 4 ticks and so on), then falls back to a cheaper model whose answer is a little worse.

# When to use / when not to

Retry transient errors (rate limits, timeouts) with backoff and jitter, and only for calls that are safe to repeat. Add a fallback for outages. Do not retry forever: a long retry chain against a dead provider turns an outage into a latency incident.

# Watch for

- Requests rescued by a retry versus those that needed the fallback.
- Ticks burned waiting on a provider that was never going to answer.
- The fallback's lower quality, counted here as rework.
