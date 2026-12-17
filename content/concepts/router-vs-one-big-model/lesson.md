# What just happened

Both lanes get the same eight tasks. The first lane sends everything to the big model: slow, costly, rarely wrong. The second lane pays a small fee to score each task first, then sends low-scoring tasks to the small model and the rest to the big one. The score is noisy, so some hard tasks look easy and land on the small model, where they are usually wrong.

# When to use / when not to

Route when your work is a mix of easy and hard tasks and you can tell them apart cheaply. Do not route uniform work: the router overhead eats the savings. Be careful with a high threshold: it sends more tasks down the cheap path, and every misjudged hard task ships wrong. Measure the router on your own tasks before trusting it.

# What to notice

- The small router fee paid on every task, hard or easy.
- Which hard tasks the router misjudged as easy and sent to the small model.
- Cost versus wrong answers: cheaper is only good if the answers stay right.
