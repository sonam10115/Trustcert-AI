import os
import cv2
import numpy as np
from PIL import Image


def deskew(image: np.ndarray) -> np.ndarray:
    """Deskews an image if tilted within +-15 degrees."""
    try:
        if len(image.shape) == 3:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        else:
            gray = image

        # Invert colors so text is white on black background
        thresh = cv2.bitwise_not(gray)
        coords = np.column_stack(np.where(thresh > 0))
        if len(coords) < 100:
            return image

        angle = cv2.minAreaRect(coords)[-1]
        # In OpenCV, angle is [-90, 0)
        if angle < -45:
            angle = -(90 + angle)
        else:
            angle = -angle

        # If angle is negligible or unreasonably high (> 20 deg), avoid distorting
        if abs(angle) < 0.5 or abs(angle) > 20:
            return image

        (h, w) = image.shape[:2]
        center = (w // 2, h // 2)
        m = cv2.getRotationMatrix2D(center, angle, 1.0)
        rotated = cv2.warpAffine(
            image, m, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE
        )
        return rotated
    except Exception:
        return image


def remove_shadows_and_normalize(gray: np.ndarray) -> np.ndarray:
    """
    Division normalization with large morphological kernel to cancel out
    uneven background gradients, shadows, stamps, and watermarks.
    """
    try:
        # Use large dilation kernel to estimate the non-uniform background illumination
        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (51, 51))
        bg = cv2.dilate(gray, kernel)
        bg = cv2.medianBlur(bg, 21)
        # Division normalization: gray / bg * 255
        diff = 255 - cv2.absdiff(gray, bg)
        norm = cv2.normalize(diff, None, alpha=0, beta=255, norm_type=cv2.NORM_MINMAX, dtype=cv2.CV_8U)
        return norm
    except Exception:
        return gray


def crop_dark_borders(gray: np.ndarray) -> np.ndarray:
    """Crops uniform dark camera borders if present around the certificate."""
    try:
        h, w = gray.shape[:2]
        # Otsu threshold to find main certificate body
        _, thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        if contours:
            largest = max(contours, key=cv2.contourArea)
            x, y, cw, ch = cv2.boundingRect(largest)
            # Only crop if it takes up at least 60% of original image
            if (cw * ch) >= 0.6 * (w * h):
                # Add small margin
                margin = 10
                x1 = max(0, x - margin)
                y1 = max(0, y - margin)
                x2 = min(w, x + cw + margin)
                y2 = min(h, y + ch + margin)
                return gray[y1:y2, x1:x2]
    except Exception:
        pass
    return gray


def get_preprocessed_variants(pil_image: Image.Image) -> dict:
    """
    Generates multiple preprocessed image variants for robust multi-pass OCR:
    - Upscaled with Lanczos so width is at least ~2000px
    - Deskewed
    - Background normalized (large-kernel division) / CLAHE
    - Inverted if background is predominantly dark
    Variants:
      (a) 'clahe_adaptive': CLAHE + adaptive Gaussian thresholding
      (b) 'otsu': Shadow-normalized + Otsu binarization
      (c) 'enhanced_gray': Shadow-normalized + CLAHE contrast enhancement
      (d) 'plain_gray': Scaled grayscale with mild denoising
    """
    # 1. Resize so width is at least ~2000px (Lanczos interpolation)
    w_orig, h_orig = pil_image.size
    if w_orig < 2000:
        scale = 2000.0 / float(w_orig)
        new_w = 2000
        new_h = int(h_orig * scale)
        # PIL Lanczos resampling
        scaled_pil = pil_image.resize((new_w, new_h), Image.Resampling.LANCZOS)
    elif w_orig > 2600:
        scale = 2400.0 / float(w_orig)
        new_w = 2400
        new_h = int(h_orig * scale)
        scaled_pil = pil_image.resize((new_w, new_h), Image.Resampling.BOX)
    else:
        scaled_pil = pil_image

    img_rgb = np.array(scaled_pil.convert("RGB"))
    gray = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2GRAY)

    # 2. Deskew
    gray = deskew(gray)
    gray = crop_dark_borders(gray)

    # 3. Check if dark background (white text on dark background)
    mean_val = np.mean(gray)
    if mean_val < 100:
        # Invert so text becomes black on white
        gray = cv2.bitwise_not(gray)

    # 4. Shadow removal and illumination normalization
    norm_gray = remove_shadows_and_normalize(gray)
    denoised = cv2.GaussianBlur(norm_gray, (3, 3), 0)

    # Variant (c): enhanced_gray (CLAHE)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    enhanced_gray = clahe.apply(denoised)

    # Variant (a): CLAHE + adaptive threshold
    adaptive = cv2.adaptiveThreshold(
        enhanced_gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 25, 11
    )

    # Variant (b): Otsu threshold
    _, otsu = cv2.threshold(denoised, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)

    # Variant (d): plain grayscale upscaled
    plain_gray = cv2.GaussianBlur(gray, (3, 3), 0)

    return {
        "clahe_adaptive": adaptive,
        "otsu": otsu,
        "enhanced_gray": enhanced_gray,
        "plain_gray": plain_gray,
    }


def preprocess_image(pil_image: Image.Image, variant: str = "enhanced_gray") -> np.ndarray:
    """Backwards-compatible helper returning a single preprocessed variant."""
    variants = get_preprocessed_variants(pil_image)
    if variant in variants:
        return variants[variant]
    return variants["enhanced_gray"]


def estimate_image_quality(pil_image: Image.Image) -> float:
    """Quality signal (0-1) based on image sharpness (variance of
    Laplacian) and minimum dimensions."""
    img_gray = cv2.cvtColor(np.array(pil_image.convert("RGB")), cv2.COLOR_RGB2GRAY)
    variance = cv2.Laplacian(img_gray, cv2.CV_64F).var()
    h, w = img_gray.shape[:2]
    res_factor = min(1.0, (w * h) / (1200 * 800))
    sharpness_score = min(variance / 500.0, 1.0)
    score = (0.7 * sharpness_score) + (0.3 * res_factor)
    return round(float(score), 2)
