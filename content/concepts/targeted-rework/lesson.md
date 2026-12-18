# The idea

Five units are built in order and one fails verification. The first lane sends all five back for a rewrite, which can break units that had passed. The second lane returns only the failing unit with a reason, evidence and scope, so verified work stays put.

# When to use / when not to

Use it whenever results are verified per unit. A good rework request says why it failed, shows the failing evidence and limits what may change. It fails when the real cause is upstream: fixing the symptom wastes a pass, and every result built on the bad assumption must be invalidated and redone.

# Watch for

- Rework steps in each lane, and verified units that break in a full rewrite.
- The scoped lane's request: reason, evidence, scope.
- The upstream button: the first fix fails and the dependents are redone.
- Compare with the evaluator-optimizer loop, which this lesson narrows to what you send back.

# Takeaway

Failing a check is information about one unit. Send back that unit and what to fix, and ask whether the cause sits earlier.
