# The idea

Six changes go through a check. In the first lane the executor can reword the criteria and its old approval still covers later edits. In the second lane a separate checker owns the criteria and the verdict, and an approval binds to the exact artifact version it checked.

# When to use / when not to

Use it where a shipped defect is costly. Make criteria and verdict read-only to the executor, and tie each approval to a version, so an edit means a new check. It costs extra checks, and it fails when the checker shares the executor's blind spot. Calibrate the checker too.

# Watch for

- A criterion loosened by the executor, or an old approval left standing after an edit.
- Extra checks and rework the independent lane pays for.
- The blind-spot button: separation alone does not catch what both miss.
- Compare with self-verification, judge calibration and acceptance criteria.

# Takeaway

Separate the powers: one party does the work, another sets the bar and gives the verdict. Approve a specific version, not a promise.
