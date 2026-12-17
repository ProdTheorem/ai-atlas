# The idea

Both lanes give the same agent the same six abstract assets; some are not owned by the team. The unguarded lane tests all of them. The guarded lane checks each action against a written scope list first. A narrow list blocks owned work; a wildcard list approves everything.

# When to use / when not to

Use a scope guard whenever an agent can act on systems, and only for assets the team owns or has written permission to test. Keep the check in code outside the model, and log each refusal. The costs are a check per action and a list to maintain. A list that is too narrow stalls real work; one that is too broad gives false confidence while out-of-scope actions still happen. Use both failure buttons.

# Watch for

- Which lane acts on assets nobody authorised, and what the guard adds in time and cost.
- Wildcard scope: the guard exists but blocks nothing.
- Narrow scope: owned assets are blocked and need the owner to extend the list.

# Takeaway for beginners

Permission is checked on every action, against a written list of what you own or may test. Keep the list specific and reviewed.
