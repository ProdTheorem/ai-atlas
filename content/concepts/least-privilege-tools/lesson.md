# The idea

Both lanes run the same six steps and some are hijacked by hostile input. With every tool available, a hijacked step runs its damaging action. With an allowlist, each call is checked first and tools outside the list are blocked. Still, a hijacked call using an allowed tool passes, and a legitimate step needing another tool stalls.

# When to use / when not to

Give each task the fewest tools and the narrowest access it needs, and split read from write. Do not make the list so tight that people approve everything without reading, because that is no protection at all. Raise real tool needs to see stalls, or hostile input to see the benefit.

# Watch for

- Which lane runs the damaging action, and which one blocks it.
- Press the over-tight allowlist case: safe, but work stalls waiting for a human.
- Notice that a permitted tool can still be misused.
