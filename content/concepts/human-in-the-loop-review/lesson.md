# The idea

An agent produces ten outputs, some with defects. The first lane ships everything. The second lane puts a person at a gate: they review a share of the outputs, taking time, and catch most defects. Each review in a row makes the reviewer a little more tired and a little more likely to approve without looking.

# When to use / when not to

Put a person at the gate when mistakes are costly or hard to undo. Choose what to review by risk, not by volume. Skip review for low-stakes output you can fix later, and measure what reviewers actually catch: an approval that never rejects is a warning sign.

# Watch for

- Defects that ship in the lane with no review.
- Late reviews that miss defects because the reviewer is tired.
- Time: review takes 2 ticks per output, and it is where the work waits.
