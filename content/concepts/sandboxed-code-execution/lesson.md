# The idea

The agent writes six scripts. One lane runs them on the host. The other runs each in a sandbox: no network, a scratch filesystem, a time limit. A buggy or injected script then damages only scratch space. A sandbox with holes, or one too tight for real work, loses part of the benefit.

# When to use / when not to

Sandbox any code an agent writes or fetches before running it, especially with untrusted input. Costs: setup, slower runs, and legitimate scripts that need the network or real files get blocked and wait for a person. Holes such as open network, mounted home folders or reused credentials let damage out anyway. A sandbox contains harm; it does not prevent bad code or injection. Pair it with least privilege and review.

# Watch for

- Which lane lets a bad script touch real data, and which only damages scratch space.
- Raise the holes knob: contained steps start leaking again.
- Raise real needs: blocked legitimate scripts add rework and cost.

# Takeaway for beginners

Never run code an AI wrote on a machine you care about. Run it in a locked box first.
