import cv2
import numpy as np
from PIL import Image


def preprocess_image(pil_image: Image.Image) -> np.ndarray:
    """Clean up a certificate photo before OCR: grayscale, denoise, and
    threshold so Tesseract has an easier time reading it."""
    img = np.array(pil_image.convert("RGB"))
    img = cv2.cvtColor(img, cv2.COLOR_RGB2BGR)

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    denoised = cv2.fastNlMeansDenoising(gray, h=10)
    _, thresholded = cv2.threshold(denoised, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)

    return thresholded


def estimate_image_quality(pil_image: Image.Image) -> float:
    """Very rough quality signal (0-1) based on image sharpness (variance of
    Laplacian). Blurry / low-res uploads score lower."""
    gray = cv2.cvtColor(np.array(pil_image.convert("RGB")), cv2.COLOR_RGB2GRAY)
    variance = cv2.Laplacian(gray, cv2.CV_64F).var()
    score = min(variance / 500.0, 1.0)
    return round(float(score), 2)
