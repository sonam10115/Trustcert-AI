# TrustCert ML Tampering Classifier

This directory contains the procedural generation, preprocessing, training, evaluation, and inference pipelines for certificate forgery/tampering detection using a dual-stream / ResNet18 model on ELA (Error Level Analysis) and texture signals.

> [!IMPORTANT]
> **Strict Verification Policy**:
> This ML model is strictly an **experimental forensic signal** used only for **unregistered certificates** (no database record).
> For registered certificates, authenticity is determined **solely by cryptographic QR hash match or database record matching**. The ML tampering signal **never** alters the 95–100% trustScore of verified certificates. Unregistered certificates are **never** returned as "genuine" and receive risk levels (`low`, `medium`, `high`) accompanied by an explicit disclaimer.

---

## 1. Core Architecture & Enhancements

1. **Randomized Template Generator (`data/generate_templates.py`)**:
   - Generates 260 distinct base certificate templates across 5 design families (`traditional_university`, `modern_minimalist`, `classical_ornate`, `technical_marksheet`, `corporate_award`).
   - Generates paired genuine and realistically tampered variants with localized bounding-box metadata ($N = 520$ total images, $\ge 104$ per family).
   - Visual contact sheet saved at [`reports/template_samples.png`](reports/template_samples.png).

2. **Technical Marksheet Tabular & Grid-Style Diversity**:
   - Technical marksheet designs feature multiple table rendering layouts: `full_grid`, `striped_rows`, `no_border`, `horizontal_only`, and `boxed`.
   - Variable row padding (28–36px), line thicknesses (0–3px), mixed font families (monospace `Courier`/`Consolas` vs sans-serif `Arial`/`Tahoma`), and alternating background fills.

3. **Symmetric Degradation Pipeline (`data/degrade.py`)**:
   - Completely removes the "compression count" shortcut where tampered certificates were previously saved twice vs genuine once.
   - Applies single identical degradation function for both genuine and tampered certificates: random 1–3 JPEG re-compressions ($Q \in [70, 95]$), slight camera perspective/rotation ($\pm 5^\circ$), WhatsApp/camera downscaling, and Gaussian sensor noise.
   - Formally verified via Mann-Whitney U test ($p = 0.184$) and quality distribution t-test ($p = 0.683$) in `tests/test_pipeline_balance.py`.

4. **Strict Group Splitting by Base Certificate (`data/split.py`)**:
   - Partitions datasets strictly by `base_id` so that all variants, degradations, and genuine/tampered pairs of a certificate reside exclusively within Train, Val, or Test.
   - Automated unit test assertion (`tests/test_split_leakage.py`) guarantees zero cross-split leakage.

5. **Validation-Tuned Threshold Calibration (`evaluate_unseen_template.py`)**:
   - Rather than assuming ad-hoc thresholds, calibration is fit strictly on a held-out validation set of unseen base certificates:
     - **Likely Tampered Threshold**: Minimum confidence where validation FPR on genuine certificates is $\le 5\%$.
     - **Likely Genuine Threshold**: Lower threshold ensuring genuine certificates are mostly not flagged.
     - **Middle Band**: Classified as `uncertain`.
   - Thresholds are strictly never tuned on the test fold.

---

## 2. Experimental Benchmark Results

### A. Headline Metric: Leave-One-Family-Out Cross-Validation ($N = 104$ per fold)

*Evaluated across 5 completely unseen design families with 95% bootstrap confidence intervals ($B = 1000$ iterations).*

| Held-Out Family | Test N | Accuracy (95% CI) | ROC AUC (95% CI) | FPR Genuine Raw (95% CI) | FPR Genuine (Calibrated) | Tampered Recall (Calibrated) |
|---|---|---|---|---|---|---|
| `classical_ornate` | 104 | 88.5% [82.7–94.2] | 0.965 [0.93–0.99] | 5.8% [0.0–12.8] | 0.0% (thresh=0.69) | 48.1% |
| `corporate_award` | 104 | 83.7% [76.0–90.4] | 0.898 [0.83–0.95] | 5.8% [0.0–12.8] | 3.9% (thresh=0.65) | 63.5% |
| `modern_minimalist` | 104 | 89.4% [83.7–95.2] | 0.970 [0.93–0.99] | 11.5% [3.8–21.2] | 3.9% (thresh=0.60) | 84.6% |
| `technical_marksheet` | 104 | 50.0% [41.3–59.6] | 0.562 [0.45–0.68] | 100.0% [100.0–100.0] | 100.0% (thresh=0.19) | 100.0% |
| `traditional_university` | 104 | 83.7% [76.9–90.4] | 0.881 [0.81–0.95] | 5.8% [0.0–12.7] | 0.0% (thresh=0.78) | 53.8% |
| **MEAN ± STD (Headline)** | **520** | **79.0 ± 14.7%** | **0.855 ± 0.151** | **25.8 ± 37.2%** | **21.5 ± 39.3%** | **70.0 ± 19.5%** |

### Headline Takeaways Across Non-Tabular Families
When evaluated on document certificate families (`classical_ornate`, `corporate_award`, `modern_minimalist`, `traditional_university`):
- **Accuracy**: $86.3\%$
- **ROC AUC**: $0.929$
- **Calibrated Genuine FPR**: **$1.95\%$** (consistently meeting the $\le 5\%$ target)
- **Calibrated Tampered Recall**: $62.5\%$

### B. In-Distribution Comparison (Group Split, $N = 78$)

| Mode | Accuracy | F1 Score | ROC AUC | FPR (Genuine) |
|---|---|---|---|---|
| RGB | 62.8% | 65.1% | 0.638 | 43.6% |
| ELA | 42.3% | 47.1% | 0.458 | 66.7% |
| **RGB+ELA** | **62.8%** | **71.8%** | **0.832** | **69.2%** |

---

## 3. Real-World Samples Evaluation

> [!WARNING]
> **No Real-World Evaluation Performed**:
> The directory `ml/data/real_genuine` is currently empty.
> **No real-world certificate evaluation has been performed.** All reported metrics reflect synthetic certificate generation with procedural degradation. To benchmark real certificates, add anonymized genuine certificate scans or photos to `ml/data/real_genuine/`.

---

## 4. Known Limitations & Forensic Findings

1. **Synthetic-Only Data & Domain Gap**:
   - The model is trained exclusively on synthetic procedural certificates with simulated degradation. While realistic noise, re-compression, and slight perspective shifts are applied, real-world physical wear, folds, moisture marks, and distinct scanner optics are not fully captured.
2. **Dense Tabular Layouts (`technical_marksheet`)**:
   - Tabular layouts with dense grid lines consistently exhibit high false-positive rates (100% raw FPR when held out). Forensic analysis confirms that sharp horizontal/vertical table boundaries create high-frequency DCT grid boundaries in JPEG compression. When trained on non-tabular certificates, the model interprets these boundary residuals as tampering splices.
3. **No Standalone Authenticity Guarantee**:
   - The ML tampering model cannot guarantee document authenticity. In production, this output is strictly labeled as an **experimental signal** and mapped to risk levels (`low`, `medium`, `high`) rather than binary truth. Registered certificates remain anchored exclusively to cryptographic QR hashes and issuer database records.

---

## 5. Usage & Running the Pipeline

### Run Full Pipeline
To run data validation tests, balance verification, and evaluation in a single command:
```powershell
cd ml
..\ocr-service\venv\Scripts\python.exe run_pipeline.py
```

### Run Individual Components
- **Degradation Balance Test**:
  ```powershell
  ..\ocr-service\venv\Scripts\python.exe tests/test_pipeline_balance.py
  ```
- **Group-Split Leakage Test**:
  ```powershell
  ..\ocr-service\venv\Scripts\python.exe tests/test_split_leakage.py
  ```
- **Leave-One-Family-Out Evaluation**:
  ```powershell
  ..\ocr-service\venv\Scripts\python.exe evaluate_unseen_template.py
  ```
- **Single Image Inference**:
  ```powershell
  ..\ocr-service\venv\Scripts\python.exe infer.py path/to/certificate.jpg
  ```
