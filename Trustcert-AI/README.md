# TrustCert AI — Certificate Authenticity Verification System

Full MERN-stack project: React (Vite) frontend, Node.js/Express + MongoDB backend, and a Python FastAPI microservice with Tesseract OCR + fine-tuned ResNet18 forensic tamper analysis.

---

## Key Upgrades & Features
- **Intelligent Fault-Tolerant OCR**: Deskewing, Gaussian adaptive thresholding, multi-pass PSM selection, and `rapidfuzz` fuzzy label matching (tolerant to real certificate variations like Seat No, PRN, Enrollment No, Reg No, CGPA, etc.).
- **Smart DB Lookup**: Roll number primary key search with canonical character mapping (`O/0`, `I/1/L`, `S/5`, `B/8`). Missing institution name no longer triggers a 422 failure.
- **Field-Level Fuzzy Verification**: Compares extracted fields individually against database records instead of comparing raw noisy OCR strings with rigid SHA-256 hashes.
- **3-Tier Decision Pipeline**: Classifies certificates as `genuine`, `needs_review` (uncertain/blurry), or `tampered` (pinpointing exact mismatched fields). If unreadable, returns helpful guidance and required fields instead of a 422 error.
- **ResNet18 Tampering Classifier**: Heavy domain-gap augmentations (`albumentations`), calibrated 3-tier verdicts (`likely_genuine` < 35%, `uncertain` 35–70%, `likely_tampered` > 70%), and supporting forensic weight (≤ 0.15) so it never overrides verified database records.
- **Vercel Multi-Service Deployment**: Root `vercel.json` exposes `frontend` (Vite) and a lightweight `gateway` (`/api/*` proxy), while `backend` (Express) and `ocr-service` (FastAPI container) stay strictly internal via Vercel service bindings (`BACKEND_URL` and `OCR_SERVICE_URL`). No API keys or backend URLs are exposed in client code.

---

## Folder Structure

```text
Trustcert-AI/
├── backend/              Node.js + Express + MongoDB (Mongoose)
│   ├── models/           Institution, Certificate, VerificationLog
│   ├── routes/           auth, certificate (issuance), verify (QR + OCR), admin
│   ├── middleware/       JWT auth
│   ├── utils/            normalization, hash generator, trust score calculator, seedAdmin
│   ├── server.js         Express app (supports both local server & Vercel serverless)
│   └── .env.example      Backend environment variable template
├── gateway/              Lightweight Express proxy for `/api/*` forwarding server-side to `backend` via `BACKEND_URL`
│   └── server.js
├── frontend/             React (Vite)
│   ├── src/
│   │   ├── pages/        Home, Features, Login, Register, InstitutionDashboard, AdminDashboard, VerifyPage
│   │   ├── components/   QRScanner, ResultCard, Logo, FeatureIcons
│   │   └── api.js        Axios client calling same-origin "/api"
│   ├── vercel.json       Standalone SPA rewrite fallback
│   └── .env.example      Frontend environment variable template
├── ocr-service/          Python FastAPI + Tesseract OCR + ResNet18 Forensic Model
│   ├── main.py, extract.py, preprocess.py, tamper_model.py, tamper_utils.py, normalization.py
│   └── test_extraction.py
├── ml/                   PyTorch training, evaluation, and inference pipelines
│   ├── train.py, train_patches.py, evaluate.py, evaluate_unseen_template.py, infer.py, dataset.py
│   ├── data/             Dataset generation & degradation scripts
│   └── tests/            Pipeline balance and split leakage tests
└── test_pipeline.py      End-to-end verification test script
```

---

## Local Development Setup

### 1. Backend Setup

```bash
cd backend
cp .env.example .env      # edit MONGODB_URI, JWT_SECRET, FRONTEND_ORIGIN, OCR_SERVICE_URL
npm install
npm run dev               # starts on http://localhost:5000
```

To run verification unit tests:
```bash
node test_verification.js
```

### 2. OCR & Forensics Service Setup

```bash
cd ocr-service
python -m venv venv
venv\Scripts\activate     # On Linux/macOS: source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

To run OCR extraction & normalization unit tests:
```bash
venv\Scripts\python test_extraction.py
```

### 3. Frontend Setup

```bash
cd frontend
cp .env.example .env      # optional; defaults to "/api" via Vite proxy / Vercel rewrites
npm install
npm run dev               # starts on http://localhost:5173
```

### 4. End-to-End Pipeline Evaluation Script

Test real certificate photos against the full running stack:
```bash
python test_pipeline.py path/to/folder_of_photos
```

---

## Hosting on Vercel (Multi-Service Project)

The repository root `vercel.json` configures all four services in a single Vercel project so neither `backend` nor `ocr-service` (nor any API keys/secrets) is exposed publicly:

- **`frontend`** (`Trustcert-AI/frontend`, Vite) — **public** via `/assets/(.*)` and SPA fallback `/(.*)` → `/index.html`.
- **`gateway`** (`Trustcert-AI/gateway`, Express) — **public** at `/api/(.*)` only; forwards `/api/*` requests server-side to `backend` using the internal `BACKEND_URL` service binding and attaches `x-internal-api-key`.
- **`backend`** (`Trustcert-AI/backend`, Express) — **internal only** (no public rewrite); binds to `ocr-service` via `OCR_SERVICE_URL`.
- **`ocr-service`** (`Trustcert-AI/ocr-service`, FastAPI via `Dockerfile.vercel` container runtime with `tesseract-ocr` and CPU-only PyTorch) — **internal only** (no public rewrite); called only by `backend` via `OCR_SERVICE_URL`.

### Local Multi-Service Testing
From the repository root (the folder containing `vercel.json`):
```bash
vercel dev
```
This runs `frontend`, `gateway`, `backend`, and `ocr-service` together and injects `BACKEND_URL` and `OCR_SERVICE_URL` automatically.

### Required Vercel Project Environment Variables
Set these in your Vercel Project Settings (do **not** manually set `BACKEND_URL` or `OCR_SERVICE_URL`, as Vercel injects them from service bindings; and never prefix secrets with `VITE_`):
- `MONGODB_URI` — your MongoDB Atlas connection string
- `JWT_SECRET` — a strong random secret
- `INTERNAL_API_KEY` *(recommended)* — server-side secret verified between `gateway` and `backend`
- `FRONTEND_ORIGIN` *(optional)* — additional allowed CORS origins (same-origin requests on your Vercel domain are allowed automatically)
