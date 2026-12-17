# The idea

Requests arrive and each must be answered. The first lane prompts a large model every time: no set-up, higher cost per request. The second lane pays once to fine-tune a small model on labelled examples, then answers cheaply. It is only good on inputs like its training data; when live inputs drift, its answers go wrong.

# When to use / when not to

Fine-tune when volume is high, the task is narrow and stable, and you have enough labelled examples and an eval you trust. Prompt a large model first: it is quicker to try and a good baseline. Do not fine-tune for a task that changes weekly or has few examples.

# Watch for

- The up-front training cost and how many requests it takes to pay back.
- Too few examples: the small model is weak even on familiar inputs.
- Drift: inputs unlike the training data, where the small model is mostly wrong.
