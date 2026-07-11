from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
import io
import pytesseract

from extract import extract_text, structure_data
from preprocess import estimate_image_quality

app = FastAPI(title="TrustCert OCR Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def _tesseract_available() -> bool:
    try:
        pytesseract.get_tesseract_version()
        return True
    except Exception:
        return False


@app.get("/health")
async def health():
    # Reports whether the underlying Tesseract *engine* (not just the pytesseract
    # wrapper) is actually installed -- this is the #1 cause of "OCR not working"
    # even when the FastAPI process itself is up and reachable.
    return {
        "status": "ok",
        "service": "trustcert-ocr",
        "tesseract_available": _tesseract_available(),
    }


@app.post("/extract")
async def extract_certificate_data(file: UploadFile = File(...)):
    contents = await file.read()
    try:
        pil_image = Image.open(io.BytesIO(contents))
    except Exception:
        raise HTTPException(status_code=400, detail="Uploaded file is not a valid image")

    try:
        raw_text = extract_text(pil_image)
    except pytesseract.TesseractNotFoundError:
        raise HTTPException(
            status_code=503,
            detail=(
                "Tesseract OCR engine is not installed on this machine. "
                "Install it (see ocr-service/README.md) and restart the service."
            ),
        )
    except Exception as err:
        raise HTTPException(status_code=500, detail=f"OCR extraction failed: {err}")

    structured = structure_data(raw_text)
    structured["imageQuality"] = estimate_image_quality(pil_image)
    # Simple proxy for OCR confidence: did we manage to find the key fields?
    found_fields = sum(1 for k in ("rollNumber", "studentName", "issueDate") if structured.get(k))
    structured["ocrConfidence"] = round(found_fields / 3, 2)

    return structured
