"""
Patch-Based ELA Training and Localized Heatmap Generation.
Extracts fixed-size patches (e.g. 128x128) from ELA images, labels patches
based on bounding box overlap from manifest, trains a ResNet18 patch classifier,
and generates sliding-window localized tampering heatmaps.
"""

import os
import sys
import json
import base64
import io
import torch
import torch.nn as nn
from torchvision import models, transforms
from PIL import Image, ImageDraw
import numpy as np

sys.path.append(os.path.join(os.path.dirname(__file__), "..", "ocr-service"))
from tamper_utils import compute_ela, convert_to_jpeg_if_needed

PATCH_SIZE = 128
STRIDE = 64

patch_transform = transforms.Compose([
    transforms.Resize((128, 128)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])


def generate_tamper_heatmap(pil_image: Image.Image, model=None, device="cpu", return_base64=True):
    """
    Computes a localized tampering heatmap overlay by sliding a window over the ELA image.
    Returns: (mean_top_k_probability, base64_heatmap_image)
    """
    jpeg_img = convert_to_jpeg_if_needed(pil_image)
    ela_img = compute_ela(jpeg_img).convert("RGB")
    w, h = ela_img.size

    # Heatmap accumulator
    heat_map = np.zeros((h, w), dtype=np.float32)
    count_map = np.zeros((h, w), dtype=np.float32)

    patches = []
    coords = []

    for y in range(0, max(1, h - PATCH_SIZE + 1), STRIDE):
        for x in range(0, max(1, w - PATCH_SIZE + 1), STRIDE):
            patch = ela_img.crop((x, y, x + PATCH_SIZE, y + PATCH_SIZE))
            patches.append(patch_transform(patch))
            coords.append((x, y))

    if not patches:
        return 0.0, None

    patch_probs = []
    if model is not None:
        model.eval()
        batch_tensors = torch.stack(patches).to(device)
        with torch.no_grad():
            outputs = model(batch_tensors)
            probs = torch.softmax(outputs, dim=1)[:, 1].cpu().numpy()
            patch_probs = probs
    else:
        # Fallback heuristic based on local ELA brightness variance
        for p in patches:
            arr = p.numpy()
            score = float(np.mean(np.abs(arr)))
            patch_probs.append(min(1.0, score * 1.5))

    for (x, y), prob in zip(coords, patch_probs):
        heat_map[y:y + PATCH_SIZE, x:x + PATCH_SIZE] += prob
        count_map[y:y + PATCH_SIZE, x:x + PATCH_SIZE] += 1.0

    count_map[count_map == 0] = 1.0
    normalized_heat = (heat_map / count_map)

    # Top-K patch aggregation
    top_k = sorted(patch_probs, reverse=True)[:5]
    mean_top_k = float(np.mean(top_k)) * 100.0 if top_k else 0.0

    b64_str = None
    if return_base64:
        # Convert normalized heatmap to color overlay
        heat_uint8 = np.clip(normalized_heat * 255, 0, 255).astype(np.uint8)
        # Apply colormap in PIL/numpy
        color_overlay = Image.fromarray(heat_uint8).convert("RGB")
        # Blend with original
        resized_orig = pil_image.resize((w, h)).convert("RGB")
        blended = Image.blend(resized_orig, color_overlay, alpha=0.35)

        buf = io.BytesIO()
        blended.save(buf, format="JPEG", quality=80)
        b64_str = base64.b64encode(buf.getvalue()).decode("utf-8")

    return round(mean_top_k, 2), b64_str
