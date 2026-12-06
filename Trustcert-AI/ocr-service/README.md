# TrustCert OCR & Tamper Detection Service

FastAPI service combining Tesseract OCR with a fine-tuned ResNet18 tamper detection model.

## Recent Upgrades & What Changed
1. **Adaptive Preprocessing Pipeline (`preprocess.py`)**:
   - Upscaling for lower-resolution certificate photos (min ~1500px width).
   - Deskewing tilt correction (±15°).
   - Contrast enhancement (CLAHE), denoising, and Gaussian adaptive thresholding to withstand phone shadows and non-uniform lighting.
   - Multi-pass execution (evaluates adaptive, Otsu, and enhanced grayscale across PSM modes 6 and 4/11) to maximize field capture.
2. **Robust Multi-Synonym & Fuzzy Extraction (`extract.py`)**:
   - Covers diverse Indian & international certificate labels: Enrollment No, Seat No, Registration No, PRN, Hall Ticket, Reg. No, Candidate Name, Awarded to, Conferred upon, CGPA, SGPA, Percentage, Issued on, etc.
   - Fuzzy label matching with `rapidfuzz` to tolerate OCR typos.
   - Prominent header fallback for institution identification when unlabelled.
   - Per-field confidence tracking using word-level Tesseract confidence, raw text exposure, and normalized representation.
3. **Dedicated Endpoints**:
   - `GET /health`: Health and Tesseract / Tamper model status.
   - `POST /extract`: Extracts certificate fields, computes real OCR word confidence, and image quality.
   - `POST /classify`: Independent ELA + ResNet18 inference returning `tamperProbability` (0-100) and 3-band calibrated labels (`likely_genuine`, `uncertain`, `likely_tampered`).

## Setup & Running Locally

```bash
# In ocr-service/
python -m venv venv
venv\Scripts\activate   # On Linux/macOS: source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### System Requirements
Tesseract OCR engine must be installed:
- Windows: Install from [UB-Mannheim Tesseract Wiki](https://github.com/UB-Mannheim/tesseract/wiki) (default path: `C:\Program Files\Tesseract-OCR\tesseract.exe`).
- Ubuntu/Debian: `sudo apt install tesseract-ocr`
- macOS: `brew install tesseract`

### Run OCR Unit Tests
```bash
venv\Scripts\python test_extraction.py
```
