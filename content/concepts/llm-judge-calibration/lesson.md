# The idea

Twelve outputs, some of them bad. A judge model marks each good or bad. The first lane reports the judge's agreement with the truth and trusts it. The second lane has a person label a sample of what the judge passed and reports how many bad outputs it missed (recall). A lenient judge looks fine on agreement because most outputs are good anyway.

# When to use / when not to

Calibrate any judge before you let it gate releases or choose between prompts. Label a few dozen cases by hand, include enough bad ones, and track recall and false alarms separately. Skip it only for throwaway comparisons you will check by eye.

# Watch for

- High agreement hiding low recall when bad outputs are rare.
- A strict judge raising false alarms that waste reviewers' time.
- The cost of the human labels: it is small next to shipping bad outputs.
