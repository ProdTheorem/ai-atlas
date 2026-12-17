# The idea

Both lanes fix a new production bug each week, and later changes sometimes bring an old bug back. Without a flywheel, fixes add no test, so returning bugs ship. With one, each failure is labelled and added to the eval set, and the gate blocks the bug if it returns. Logging without labelling adds nothing.

# When to use / when not to

Use it once real users hit failures you can recognise. Labelling takes human time, so start with failures that cost the most, and write down the expected answer. Failure case: logging everything but labelling little, so the eval set stays empty. A growing set also needs pruning of stale cases, or the gate slows down.

# Watch for

- Bugs returning to production, per lane.
- Gate blocks from cases added in earlier weeks.
- Set label rate to 0 to see the flywheel stop turning.

# Takeaway for beginners

Every bug you fix is a free test case. Save it, with the right answer attached.
