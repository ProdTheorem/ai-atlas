# The idea

Both lanes face six weekly provider updates. Some silently change the output format. A floating alias adopts each one at once, so users find the breakage first. A pinned version only upgrades after the eval suite passes. A small suite still lets changes through.

# When to use / when not to

Pin versions for anything parsed by code, graded, or customer-facing. Upgrade on purpose: run your eval set on the new version first. Floating aliases suit prototypes. Pinning costs eval runs and upkeep, since providers retire old versions. Set drift to 0 to see pure overhead, or the suite to 1 to see false confidence.

# Watch for

- Regressions that reach users in the floating lane but are held back by the gate.
- Hotfix rework and cost after users report a break.
- A tiny suite passing a bad version: pinning without evals protects little.
- Eval run cost added to every upgrade.

# Takeaway for beginners

A model name is not a fixed thing. Choose the exact version, test your own cases before moving to a new one, and schedule upgrades before the old version is retired.
