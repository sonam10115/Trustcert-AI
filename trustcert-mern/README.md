# TrustCert AI — Certificate Authenticity Verification System

Full MERN-stack project: React frontend, Node.js/Express + MongoDB backend,
and a Python FastAPI microservice for OCR-based fallback verification.

## Folder Structure

```
trustcert-mern/
├── backend/          Node.js + Express + MongoDB (Mongoose)
│   ├── models/        Institution, Certificate, VerificationLog
│   ├── routes/        auth, certificate (issuance), verify (QR + OCR)
│   ├── middleware/     JWT auth
│   └── utils/          hash generator, trust score calculator
├── frontend/          React (Vite)
│   └── src/
│       ├── pages/       Login, Dashboard, Verify
│       └── components/  QRScanner, ResultCard
└── ocr-service/       Python FastAPI + Tesseract OCR
```

## Prerequisites

- Node.js 18+
- MongoDB running locally (or an Atlas connection string)
- Python 3.10+
- Tesseract OCR engine installed on your system (see ocr-service/README.md)

## 1. Backend Setup

```bash
cd backend
cp .env.example .env      # edit MONGODB_URI / JWT_SECRET if needed
npm install
npm run dev                # starts on http://localhost:5000
```

Register your first institution (one-time) by visiting
http://localhost:5173/register once the frontend is running (see step 3
below) and filling out the institution details form.

## 2. OCR Service Setup

````bash
cd ocr-service
python -m venv venv
source venv/bin/activate     # Windows: venv\Scripts\activate
pip install -r requirements.txt

``` python -m venv venv

.\venv\Scripts\Activate.ps1

pip install -r requirements.txt

uvicorn main:app --reload --port 8000   '''

## 3. Frontend Setup

```bash
cd frontend
cp .env.example .env         # edit VITE_API_URL if backend runs elsewhere
npm install
npm run dev                  # starts on http://localhost:5173
````

## Using It

1. Open http://localhost:5173/register and fill in your institution's
   details (name, type, address, contact person, login email/password).
2. Open http://localhost:5173/login and log in with those credentials.
3. Go to Dashboard, upload an Excel file with columns:
   `certificateId, rollNumber, studentName, course, marks, issueDate`
4. Click "Generate Hash + QR & Issue" — each row gets a SHA-256 hash and a QR code.
5. Go to "Verify a Certificate" → "Scan QR" to test the fast path (use the QR
   images shown after issuing), or "Upload Image" to test the OCR fallback
   path (requires ocr-service running).

## Notes

- The frontend does not directly access the database — it always goes
  through the backend's REST API, which is the only thing that talks to MongoDB.
- QR codes only ever encode `{ certificateId, institutionId, hash }` — never
  personal data. Verifiers only ever see the final result, not raw records.
- The `/api/verify/qr` and `/api/verify/upload` endpoints are intentionally
  public (no login required) since employers verifying a certificate aren't
  institution users.
