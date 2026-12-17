# What just happened

Both lanes do the same six subtasks. The serial lane runs them one after another. The parallel lane hands them to several workers at once, but a subtask that depends on another must wait for it and needs a handoff. At the end a merge gate checks that the pieces fit. If any subtask depended on another, the gate fails and the clashes are reworked.

# When to use / when not to

Go parallel when subtasks are independent, such as separate files or separate questions. Stay serial when each step needs the last one's output: you get no speed-up, and you add handoff, merge and rework cost. Raise the "Dependent steps" knob to 5 to see parallel lose on both time and cost. This is Amdahl's law in miniature: the dependent part sets the limit.

# What to notice

- How much time parallel work saves, and where it stops saving more.
- Press the failure case: parallel workers clash and the first one has to rework, which eats the time saved.
- Compare cost: parallel is faster, not always cheaper.
