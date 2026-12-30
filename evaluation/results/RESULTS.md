# Evaluation results

Created by `run_evaluation.py` from a real run. Do not edit by hand.

## Retrieval (30 answerable test questions)

| method | questions | hit_rate@5 | recall@5 | precision@5 | mrr | median_time_ms |
|---|---|---|---|---|---|---|
| dense | 30 | 0.967 | 0.967 | 0.2 | 0.821 | 33.3 |
| bm25 | 30 | 0.9 | 0.9 | 0.187 | 0.828 | 10.2 |
| hybrid | 30 | 1.0 | 1.0 | 0.207 | 0.821 | 41.3 |
| hybrid_rerank | 30 | 1.0 | 1.0 | 0.207 | 0.903 | 1184.3 |

![Retrieval comparison](retrieval.png)

Precision@5 has a low ceiling here: most questions have only one or two relevant chunks, so even a perfect method cannot fill all five places.

## Conclusion

**Hybrid + re-rank** ranked the right passage highest (MRR 0.903, Recall@5 1.0). Dense had the lowest MRR (0.821). The fastest method was BM25 (10.2 ms, against 1184.3 ms for Hybrid + re-rank).

The three samples were joined into one document for this test. The test set is small, so small differences between methods may be chance. Larger documents could change the order.

## Thresholds

Chosen on the separate tuning questions, then checked on the test questions (relevance score only, without an LLM):

| threshold | value | answerable_at_or_above | unanswerable_below |
|---|---|---|---|
| refuse_below | 0.00019 | 30/30 | 6/10 |
| confidence_medium | 0.0076 | 25/30 | 7/10 |
| confidence_high | 0.3572 | 16/30 | 9/10 |

## Answers

Not measured yet. Add an LLM key to `.env`, then run `run_evaluation.py --answers`.
