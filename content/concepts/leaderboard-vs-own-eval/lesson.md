# The idea

Each round has three models; one is tuned to look better on the public leaderboard than it is on your work. Without an eval, the agent picks the top rank. With one, it runs your own tasks on all three and picks the best result. A tiny or too-easy eval cannot separate them, so it falls back to the rank.

# When to use / when not to

Public rank is a fine first filter. Before committing, run 20 to 50 real tasks with a pass criterion you can check. Cost is small next to a wrong choice, but not zero. Failure cases: too few tasks, so noise picks the winner, and tasks so easy that every model passes. Keep the eval private, or it becomes a leaderboard too.

# Watch for

- Quality of the picked model in each lane, round by round.
- Rounds where the leaderboard favourite is the tuned one.
- Set tasks to 1 or easiness to 10 to see the own eval stop helping.

# Takeaway for beginners

Rank is a hint, not a verdict. Try the finalists on your own work.
