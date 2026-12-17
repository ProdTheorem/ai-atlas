# What just happened

Both lanes get the same six outputs from the same agent, and some have defects. The ungated lane ships everything as it is. The gated lane checks each output against acceptance criteria and sends failures back for rework. Stricter criteria catch more defects, but past a point they also reject good work, and the agent loops on rework until it hits the attempt cap.

# When to use / when not to

Add a gate when a shipped defect costs more than a check plus a rework. Write criteria that can be checked, not "looks good". Vague criteria let defects through while giving false confidence. Over-strict criteria burn time and cost on rework that adds no quality. Use the two failure buttons to see both.

# What to notice

- Which lane catches the defects before they ship, and what the gate adds in time.
- Press both failure cases: vague criteria let bad work through, over-strict ones cause endless rework.
- Compare the rework counts, not only the time.
