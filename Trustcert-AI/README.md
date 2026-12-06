# TrustCert AI — Certificate Authenticity Verification System

Full MERN-stack project: React (Vite) frontend, Node.js/Express + MongoDB backend, and a Python FastAPI microservice with Tesseract OCR + fine-tuned ResNet18 forensic tamper analysis.

---

## Key Upgrades & Features
- **Intelligent Fault-Tolerant OCR**: Deskewing, Gaussian adaptive thresholding, multi-pass PSM selection, and `rapidfuzz` fuzzy label matching (tolerant to real certificate variations like Seat No, PRN, Enrollment No, Reg No, CGPA, etc.).
- **Smart DB Lookup**: Roll number primary key search with canonical character mapping (`O/0`, `I/1/L`, `S/5`, `B/8`). Missing institution name no longer triggers a 422 failure.
- **Field-Level Fuzzy Verification**: Compares extracted fields individually against database records instead of comparing raw noisy OCR strings with rigid SHA-256 hashes.
- **3-Tier Decision Pipeline**: Classifies certificates as `genuine`, `needs_review` (uncertain/blurry), or `tampered` (pinpointing exact mismatched fields). If unreadable, returns helpful guidance and required fields instead of a 422 error.
- **ResNet18 Tampering Classifier**: Heavy domain-gap augmentations (`albumentations`), calibrated 3-tier verdicts (`likely_genuine` < 35%, `uncertain` 35–70%, `likely_tampered` > 70%), and supporting forensic weight (≤ 0.15) so it never overrides verified database records.
- **Vercel-Ready Deployment**: Includes SPA rewrite rules (`frontend/vercel.json`), serverless Express entrypoint (`backend/vercel.json` + `backend/server.js`), and multi-origin CORS support.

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
│   ├── vercel.json       Vercel serverless routing configuration
│   └── .env.example      Backend environment variable template
├── frontend/             React (Vite)
│   ├── src/
│   │   ├── pages/        Home, Features, Login, Register, InstitutionDashboard, AdminDashboard, VerifyPage
│   │   ├── components/   QRScanner, ResultCard, Logo, FeatureIcons
│   │   └── api.js        Axios client configured via VITE_API_URL
│   ├── vercel.json       SPA rewrite rules for client-side routing on Vercel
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
cp .env.example .env      # sets VITE_API_URL=http://localhost:5000/api
npm install
npm run dev               # starts on http://localhost:5173
```

### 4. End-to-End Pipeline Evaluation Script

Test real certificate photos against the full running stack:
```bash
python test_pipeline.py path/to/folder_of_photos
```

---

## Hosting on Vercel

### 1. Deploy the Frontend (React + Vite) on Vercel
1. Import the GitHub repository in Vercel and set **Root Directory** to `Trustcert-AI/frontend`.
2. **Framework Preset**: `Vite` (Build Command: `npm run build`, Output Directory: `dist`).
3. Add the environment variable in Vercel Project Settings:
   - `VITE_API_URL` = `https://<your-backend-domain>/api`
4. `frontend/vercel.json` automatically handles React Router client-side rewrites so direct links and page refreshes on `/verify`, `/login`, `/dashboard`, `/admin`, etc. work without 404 errors.

### 2. Deploy the Backend (Express + MongoDB) on Vercel
1. Create a second Vercel project from the same repository and set **Root Directory** to `Trustcert-AI/backend`.
2. `backend/vercel.json` routes all incoming requests to `server.js`, which exports the Express `app` and reuses cached MongoDB connections across serverless invocations.
3. Configure these environment variables in Vercel:
   - `MONGODB_URI` = your MongoDB Atlas connection string
   - `JWT_SECRET` = a strong random secret
   - `FRONTEND_ORIGIN` = your deployed frontend URL (comma-separated if multiple, e.g. `https://trustcert-ai.vercel.app,http://localhost:5173`)
   - `OCR_SERVICE_URL` = URL of your hosted FastAPI OCR service

### 3. Host the OCR & Forensics Service
Because `ocr-service/` relies on Tesseract OCR and PyTorch (`torch` + `torchvision` + `timm`), deploy it on a Python-friendly host such as **Render**, **Railway**, or a **Docker/VM** instance, and point `OCR_SERVICE_URL` in the backend to that service URL.
