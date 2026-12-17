# The idea

Eight questions go to a document store. Some are plain-language ("how do I get a refund?"), some are exact identifiers ("ERR-4172", "SKU-88-B"). The first lane uses embeddings only. The second fuses embedding and keyword results, with a weight you set for the keyword side.

# When to use / when not to

Use hybrid when users search with IDs, error codes, names or acronyms. Skip it when every query is natural language over prose, where embeddings alone are simpler. Tune the weight on real queries: too much keyword weight loses paraphrase matches.

# Watch for

- Identifier queries that embeddings miss.
- Paraphrase queries that get worse as the keyword weight rises.
- The extra cost of running two searches and fusing them.
