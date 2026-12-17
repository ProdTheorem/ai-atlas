# What just happened

Both lanes get the same eight tasks. The large model takes two ticks and costs several times more per task, and is rarely wrong. The small model is fast and cheap and is fine on easy tasks, but on hard ones it is wrong most of the time. Wrong answers ship unchecked in both lanes, so the final result shows what the savings cost.

# When to use / when not to

Start with the small model for narrow, easy, high-volume work and measure it on your own tasks first. Do not pick a model from a benchmark average: your mix of hard cases decides. Raise the share of hard tasks to see the small model fail, or lower it to see the savings.

# What to notice

- The small model's cost advantage on easy tasks.
- How many wrong answers it ships when most tasks are hard.
- Wrong answers ship unchecked in both lanes.
