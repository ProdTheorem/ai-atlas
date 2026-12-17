# The idea

Both lanes make the same six model calls. In the free-text lane the prompt asks for JSON and hand-written code parses the reply; when it drifts, the parser fails and the call is retried. In the schema lane decoding is constrained, so the shape is always valid, at a small extra cost. Both lanes still ship the same wrong values.

# When to use / when not to

Use a schema whenever code consumes the output, and add value checks (ranges, enums, cross-field rules, evals) on top. Do not read a valid parse as a correct answer. Raise ambiguity to see valid-but-wrong output, or raise fields to see how drift grows with schema width.

# Watch for

- Parse failures vanish in the schema lane.
- A valid answer can still hold a wrong value: the schema does not check meaning.
- Compare retries (rework) between the two lanes.
