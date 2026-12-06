"""Tamper-detection CNN wrapper.
Uses PyTorch ResNet18 trained on ELA and texture images.
Follows best practices:
- Identical preprocessing between training and inference (RGB, resize, ImageNet normalization)
- Model.eval() and torch.no_grad()
- Label order: 0 = genuine, 1 = tampered
- Calibrated three-band verdict:
  tamper_probability < 35 -> likely_genuine
  35 <= tamper_probability <= 70 -> uncertain
  tamper_probability > 70 -> likely_tampered
- Degrades gracefully if weights are missing.
"""

import os
from typing import Optional

import torch
import torch.nn as nn
from torchvision import transforms, models
from PIL import Image

from tamper_utils import compute_ela, convert_to_jpeg_if_needed

MODEL_PATH = os.path.join(os.path.dirname(__file__), "tamper_detector.pth")

_model = None
_model_load_attempted = False

# Standard ImageNet normalization for PyTorch pretrained backbones
_transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])


_mode = "ELA"

def _get_model():
    """Lazy-loads the model once and caches it."""
    global _model, _model_load_attempted, _mode

    if _model is not None:
        return _model

    if _model_load_attempted:
        return None

    _model_load_attempted = True

    if not os.path.exists(MODEL_PATH):
        return None

    try:
        loaded = torch.load(MODEL_PATH, map_location="cpu", weights_only=False)
        if isinstance(loaded, dict) and "state_dict" in loaded:
            state_dict = loaded["state_dict"]
            _mode = loaded.get("mode", "ELA")
            input_channels = loaded.get("input_channels", 3)
        else:
            state_dict = loaded
            _mode = "ELA"
            input_channels = 3

        model = models.resnet18(weights=None)
        if input_channels == 6:
            old_conv = model.conv1
            model.conv1 = nn.Conv2d(6, old_conv.out_channels, kernel_size=old_conv.kernel_size,
                                    stride=old_conv.stride, padding=old_conv.padding, bias=False)
        model.fc = nn.Linear(model.fc.in_features, 2)  # 0 = genuine, 1 = tampered
        model.load_state_dict(state_dict)
        model.eval()
        _model = model
        return _model
    except Exception as e:
        # If loading failed, degrade gracefully
        return None


def tamper_model_available() -> bool:
    return _get_model() is not None


def predict_tamper_probability(pil_image: Image.Image) -> Optional[float]:
    """Returns tampered-probability as a 0-100 float, or None if unavailable."""
    model = _get_model()
    if model is None:
        return None

    rgb_img = pil_image.convert("RGB")
    t_rgb = _transform(rgb_img)

    jpeg_image = convert_to_jpeg_if_needed(rgb_img)
    ela_image = compute_ela(jpeg_image).convert("RGB")
    
    ela_transform = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.5, 0.5, 0.5], std=[0.5, 0.5, 0.5]),
    ])
    t_ela = ela_transform(ela_image)

    if _mode == "RGB+ELA":
        tensor = torch.cat([t_rgb, t_ela], dim=0).unsqueeze(0)
    elif _mode == "RGB":
        tensor = t_rgb.unsqueeze(0)
    else: # ELA
        tensor = _transform(ela_image).unsqueeze(0)

    with torch.no_grad():
        outputs = model(tensor)
        probabilities = torch.softmax(outputs, dim=1)[0]

    # Index 1 is tampered
    prob_tampered = probabilities[1].item() * 100.0
    return round(float(prob_tampered), 2)


def tamper_verdict(tamper_probability: Optional[float]) -> str:
    if tamper_probability is None:
        return "unavailable"
    # Calibrated bands to avoid false positives on genuine certificates:
    if tamper_probability > 70:
        return "likely_tampered"
    if tamper_probability >= 35:
        return "uncertain"
    return "likely_genuine"
