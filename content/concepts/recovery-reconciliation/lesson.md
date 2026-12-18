# The idea

Six "create PR" calls go out. Some succeed on the server but the reply is lost, so the agent cannot tell. The first lane retries blindly and creates duplicates. The second lane tracks each action as Planned, Submitted, then Confirmed or Outcome unknown, and queries by a stable id before retrying.

# When to use / when not to

Use it for any action with a side effect: PRs, tickets, payments, emails. Retrying is only safe when the call is idempotent. When the outcome is unknown, look up the state first. The lookup costs a call, and a check-then-create can race a concurrent run, so an idempotency key is the stronger fix.

# Watch for

- Duplicates created by blind retry, and the cleanup they cause.
- The extra query calls the reconciling lane pays for.
- The race button: the check finds nothing because another run has not written yet.
- Compare with retries and fallbacks, which assume you know the call failed.

# Takeaway

"It errored" and "it did not happen" are different facts. Record what you sent, and confirm what happened before you send it again.
