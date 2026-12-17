# The idea

Both lanes write the same six outputs for one human reviewer. One agent writes at the pace the reviewer can follow. A fleet writes in parallel, so work arrives faster than it can be checked. Past a point the reviewer skims, and defects ship.

# When to use / when not to

Add agents while review keeps up: finish time falls and every defect is still caught. Stop when the queue grows. Each extra agent adds cost and output, but not review capacity, so the cap on a fleet is the human, not the model. Use the failure button to see six agents swamp the reviewer.

# Trade-offs and metrics

- **Time (ticks):** a fleet finishes writing sooner, but review stays serial.
- **Cost:** each extra agent adds start-up cost.
- **Defects caught:** falls when the reviewer skims a backlog.
- **Rework:** only defects that are caught get fixed.

# Failure mode

No or incomplete verification, a failure group in the taxonomy of Cemri et al. (task verification): output appears faster than humans can check it. Fixes: cap fleet size at review capacity, add automated gates before human review, and keep changes small enough to check quickly.

# Watch for

- Which lane has a reviewer queue, and when the reviewer starts skimming.
- Press the failure case: six agents finish early but defects ship.
- Compare defects caught, not only finish time.

# Takeaway

More agents is not more done. Work only counts once someone has checked it.
