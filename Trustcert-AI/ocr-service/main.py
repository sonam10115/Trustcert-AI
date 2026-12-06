from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
import io
import pytesseract

from extract import extract_text_and_data, structure_data
from preprocess import estimate_image_quality
from tamper_model import predict_tamper_probability, tamper_verdict, tamper_model_available

app = FastAPI(title="TrustCert OCR & Forensic Service")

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
    return {
        "status": "ok",
        "service": "trustcert-ocr",
        "tesseract_available": _tesseract_available(),
        "tamper_model_available": tamper_model_available(),
    }


@app.post("/classify")
async def classify_image(file: UploadFile = File(...)):
    """
    Dedicated endpoint for tampering classification.
    Returns {tamperProbability, band, modelVersion, heatmap?: base64}
    """
    contents = await file.read()
    try:
        pil_image = Image.open(io.BytesIO(contents))
    except Exception:
        raise HTTPException(status_code=400, detail="Uploaded file is not a valid image")

    prob = predict_tamper_probability(pil_image)
    verdict = tamper_verdict(prob)

    # Risk level mapping: high if likely_tampered (>70%), medium if uncertain (35-70%), low if likely_genuine (<35%)
    if prob is None:
        risk_level = "medium"
    elif prob > 70:
        risk_level = "high"
    elif prob >= 35:
        risk_level = "medium"
    else:
        risk_level = "low"

    heatmap_b64 = None
    try:
        # Generate localized heatmap overlay for inspection
        import sys
        import os
        ml_path = os.path.join(os.path.dirname(__file__), "..", "ml")
        if ml_path not in sys.path:
            sys.path.append(ml_path)
        from train_patches import generate_tamper_heatmap
        _, heatmap_b64 = generate_tamper_heatmap(pil_image, model=None, return_base64=True)
    except Exception:
        pass

    return {
        "tamperProbability": prob,
        "riskLevel": risk_level,
        "band": verdict,
        "label": verdict, # compatibility
        "signal": "experimental signal",
        "modelVersion": "resnet18-procedural-v2",
        "heatmap": heatmap_b64,
        "modelAvailable": tamper_model_available(),
    }


@app.post("/extract")
async def extract_certificate_data(file: UploadFile = File(...)):
    contents = await file.read()
    try:
        pil_image = Image.open(io.BytesIO(contents))
    except Exception:
        raise HTTPException(status_code=400, detail="Uploaded file is not a valid image")

    try:
        raw_text, structured, ocr_word_confidence = extract_text_and_data(pil_image)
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

    structured["imageQuality"] = estimate_image_quality(pil_image)
    # Use real average confidence calculated across the best OCR pass
    structured["ocrConfidence"] = ocr_word_confidence

    # Tamper/forgery signal (ELA + CNN)
    tamper_probability = predict_tamper_probability(pil_image)
    structured["tamperProbability"] = tamper_probability
    structured["tamperVerdict"] = tamper_verdict(tamper_probability)

    return structured
