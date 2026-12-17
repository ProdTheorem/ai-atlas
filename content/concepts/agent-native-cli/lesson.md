# The idea

The same task runs two ways. Without: the agent reads screens and clicks. With: it calls a command line with documented flags and structured output. A clear contract makes each step one cheap call; an unclear one makes it guess.

# When to use / when not to

Give agents a CLI when the task repeats and has many steps. Metrics to watch: cost per task, retries, wrong guesses. Failure mode: undocumented flags, so the agent guesses and each error makes the next one likelier. Fix with `--help` examples, structured errors and exit codes. A UI is fine for one-off tasks. The evidence for this idea is author claims only (CLI-Anything); the model here is a toy.

# Watch for

- Which lane costs less when the contract is clear.
- Press the failure case: guessed flags fail and errors compound.
- Compare retries, not only cost.

# Takeaway

Agents work best on interfaces that say exactly what they accept and return. Write the contract before the command.
