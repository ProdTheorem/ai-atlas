# What just happened

The same prompt runs six times in each lane. At temperature 0 the model always picks its most likely answer, so every run matches: reliable, but a wasted run if you wanted fresh ideas. At a higher temperature it sometimes picks less likely words, which gives variety and, now and then, an off-target answer.

# When to use / when not to

Use low temperature for extraction, classification and code that must be right. Raise it for brainstorming or when you want several candidates to pick from. Do not use high temperature for factual tasks: the randomness only adds errors. Test the setting on your own cases.

# What to notice

- At temperature 0, every run repeats the same answer.
- At a high temperature on a factual task, off-target runs appear.
- The same setting is a feature for brainstorming and a bug for extraction.
