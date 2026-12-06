"""
Identical degradation pipeline for genuine and tampered certificates.
Ensures that compression, resizing, quality distributions, and noise are
statistically identical between classes to eliminate shortcut learning.
"""

import io
import random
import numpy as np
from PIL import Image, ImageFilter
import cv2


def apply_identical_degradation(pil_image: Image.Image, seed: int = None) -> tuple:
    """
    Applies photographic, messaging-app, and camera-capture degradations:
    - 1 to 3 JPEG compression passes with random quality in [70, 95]
    - WhatsApp / mobile downscaling (random max side 800-1600px, quality 55-80)
    - Random blur/sharpen, noise, brightness/contrast, perspective/rotation ±5°
    
    Returns: (degraded_image, degradation_params)
    """
    rng = random.Random(seed)
    np_rng = np.random.RandomState(seed)

    img = pil_image.convert("RGB")
    w, h = img.size
    params = {}

    # 1. Perspective warp / slight rotation (±5 deg)
    angle = rng.uniform(-5.0, 5.0)
    img = img.rotate(angle, resample=Image.BICUBIC, expand=False, fillcolor=(250, 250, 250))
    params["rotation"] = round(angle, 2)

    # 2. Resize / downscale (e.g. phone photo / messaging compression)
    max_side = rng.randint(850, 1500)
    if max(w, h) > max_side:
        scale = max_side / float(max(w, h))
        new_w, new_h = int(w * scale), int(h * scale)
        img = img.resize((new_w, new_h), Image.LANCZOS)
        params["downscale_side"] = max_side

    # 3. Light blur or sharpen
    blur_mode = rng.choice(["none", "slight_blur", "slight_sharpen"])
    if blur_mode == "slight_blur":
        img = img.filter(ImageFilter.GaussianBlur(radius=rng.uniform(0.3, 0.8)))
    elif blur_mode == "slight_sharpen":
        img = img.filter(ImageFilter.UnsharpMask(radius=1.0, percent=rng.randint(60, 110)))
    params["blur_mode"] = blur_mode

    # 4. Sensor / ISO noise
    noise_sigma = rng.uniform(0.0, 4.0)
    if noise_sigma > 0.5:
        noise = np_rng.normal(0, noise_sigma, (img.height, img.width, 3)).astype(np.int16)
        arr = np.array(img, dtype=np.int16)
        arr = np.clip(arr + noise, 0, 255).astype(np.uint8)
        img = Image.fromarray(arr)
    params["noise_sigma"] = round(noise_sigma, 2)

    # 5. JPEG Compression passes (1 to 3 passes, sampled identically regardless of class)
    num_compressions = rng.randint(1, 3)
    qualities = []
    for _ in range(num_compressions):
        q = rng.randint(70, 95)
        qualities.append(q)
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=q)
        buf.seek(0)
        img = Image.open(buf).convert("RGB")

    params["num_compressions"] = num_compressions
    params["qualities"] = qualities

    return img, params
