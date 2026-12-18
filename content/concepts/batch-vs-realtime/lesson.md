# The idea

Eight requests need an answer. One lane sends each as a realtime call: full price, answered at once. The other lane sends them as a batch: about half price, but every result waits for the batch window. If a user is waiting, that wait is the failure.

# When to use / when not to

Use batch for bulk work nobody is waiting on: labelling, evaluations, backfills, nightly reports. Do not use it for chat, autocomplete or any step that blocks a person or a pipeline. Split traffic by urgency: realtime for interactive, batch for the rest.

# Watch for

- Cost per request against wait per request (wait is in seconds; one hour is 3600).
- Interactive requests sent to batch: cheap, but the user waits.
- Batch turnaround is a window, not a promise of speed. Resubmit failed items; do not retry in a tight loop.

# Takeaway for beginners

Ask who is waiting. If nobody, batch it and pay less. If someone is, pay for realtime.
