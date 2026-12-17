# The idea

Both lanes write the same twelve tokens. The large model alone takes one pass per token. With a draft model, it proposes a few tokens, the large model checks them in one pass, and keeps those it agrees with plus one of its own.

# When to use / when not to

Use it when you serve a large model, latency matters, and a small model from the same family predicts it well, such as on boilerplate or code. Skip it when drafts are often rejected or memory is tight. Use the failure button to see drafts rejected: it is slower than plain decoding.

# Trade-offs and metrics

- **Latency (ticks):** falls when drafts are accepted.
- **Quality:** unchanged, because the large model verifies every token.
- **Cost:** a second model to run and extra work per check, so compute can rise.
- **Acceptance rate:** the number to measure on your own traffic.

# Failure mode

Low acceptance. If the large model rejects most drafts, every round pays for drafting and checking but yields about one token. Fixes: shorter drafts, a better-matched draft model, or turning the feature off for that workload.

# Watch for

- Verify passes in each lane.
- Press the failure case: low acceptance makes the draft lane slower.
- Quality never changes: this is a speed technique.

# Takeaway

Speculative decoding changes how fast you get the answer, not what the answer is. It pays only when the guesses are good.
