# Leave-One-Family-Out Cross Validation Results (Headline Generalization)

Evaluated across completely unseen certificate design families with statistically identical degradation pipelines, zero template leakage, and >= 100 test images per fold.

| Held-out Family            | N   | Accuracy (95% CI)   | ROC AUC (95% CI)   | FPR Genuine (Raw, 95% CI)   | FPR Genuine (Calibrated)   | Tampered Recall (Calibrated)   |
|----------------------------|-----|---------------------|--------------------|-----------------------------|----------------------------|--------------------------------|
| classical_ornate           | 104 | 88.5% [82.7-94.2]   | 0.965 [0.93-0.99]  | 5.8% [0.0-12.8]             | 0.0% (thresh=0.69)         | 48.1%                          |
| corporate_award            | 104 | 83.7% [76.0-90.4]   | 0.898 [0.83-0.95]  | 5.8% [0.0-12.8]             | 3.9% (thresh=0.65)         | 63.5%                          |
| modern_minimalist          | 104 | 89.4% [83.7-95.2]   | 0.970 [0.93-0.99]  | 11.5% [3.8-21.2]            | 3.9% (thresh=0.60)         | 84.6%                          |
| technical_marksheet        | 104 | 50.0% [41.3-59.6]   | 0.562 [0.45-0.68]  | 100.0% [100.0-100.0]        | 100.0% (thresh=0.19)       | 100.0%                         |
| traditional_university     | 104 | 83.7% [76.9-90.4]   | 0.881 [0.81-0.95]  | 5.8% [0.0-12.7]             | 0.0% (thresh=0.78)         | 53.8%                          |
| **MEAN +- STD (Headline)** | -   | **79.0 +- 14.7%**   | **0.855 +- 0.151** | **25.8 +- 37.2%**           | **21.5 +- 39.3%**          | **70.0 +- 19.5%**              |

### In-Distribution Comparison

| Mode    | Accuracy   | F1 Score   |   ROC AUC | FPR (Genuine)   |
|---------|------------|------------|-----------|-----------------|
| RGB     | 62.8%      | 65.1%      |     0.638 | 43.6%           |
| ELA     | 42.3%      | 47.1%      |     0.458 | 66.7%           |
| RGB+ELA | 62.8%      | 71.8%      |     0.832 | 69.2%           |
