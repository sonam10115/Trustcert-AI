# TrustCert OCR Service

Run locally:

```bash
python -m venv venv
source venv/bin/activate   # on Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Also requires the Tesseract OCR engine installed on your system (not just the Python wrapper):
- Ubuntu/Debian: `sudo apt install tesseract-ocr`
- macOS: `brew install tesseract`
- Windows: install from https://github.com/UB-Mannheim/tesseract/wiki

Test it: `POST http://localhost:8000/extract` with a multipart form field named `file`.
