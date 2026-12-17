# The idea

Both lanes improve the same starting prompt. The engineer tries three edits and judges them by eye on three cases. The optimizer scores many candidate prompts on an eval set and ships the best score. Judge both on unseen cases.

# When to use / when not to

Tune with a program when you have a metric you trust and enough cases. Edit by hand when you have few cases or no clear metric. Use the failure button to shrink the eval set to three cases: the optimizer picks a prompt that fits those cases and does worse on new ones.

# Trade-offs and metrics

- **Quality on unseen cases:** the number that matters; the eval-set score is optimistic by design.
- **Cost:** every candidate is scored on every eval case, so cost grows with rounds and set size.
- **Effort:** a metric and a labelled set must exist before tuning starts.
- **Rework:** each model or prompt change means re-running the tuning.

# Failure mode

Overfitting a small eval set. The more candidates you try, the more likely the winner just matches the quirks of the cases it was scored on. Fixes: a larger eval set, a held-out set that tuning never sees, and fewer rounds.

# Watch for

- The score the optimizer reports on its own cases against its score on unseen ones.
- Press the failure case: a tiny eval set lets a worse prompt win.
- Compare cost as well as quality.

# Takeaway

A tuned prompt is only as good as the cases it was tuned on. Keep some cases back to check it.
