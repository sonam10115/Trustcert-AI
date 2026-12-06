# Real Genuine Certificates Directory

Place real-world genuine certificate scans or phone photos here (`.jpg`, `.jpeg`, `.png`).

## Anonymization & Ethical Guidelines
1. **Consent**: Only use certificates with explicit owner consent.
2. **Anonymization**: Blur personal details (student full name, personal phone numbers, photos, physical address) using an image editor before copying here.
3. **Evaluation Protocol**:
   - The pipeline will automatically split real certificates by file so the **Real-Only Test Set** is never exposed during training.
   - Genuine False Positive Rate (FPR) and confusion matrix will be computed directly on this set.
4. **Empty Folder**: If left empty, the pipeline proceeds gracefully on synthetic data and logs a clear notice.
