"""Tamper-detection CNN wrapper. Loads the ResNet18 model fine-tuned on ELA
images (see the separate training pipeline / SKILL for how tamper_detector.pth
is produced) and exposes a single predict function.

Mirrors the existing tesseract-availability pattern in main.py: if the
model file isn't present yet, this degrades gracefully (returns None)
instead of crashing the whole /extract endpoint -- so you can deploy this
code before you've finished training the model, and the OCR part keeps
working either way.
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

_transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
])


def _get_model():
    """Lazy-loads the model once and caches it -- avoids reloading weights
    on every request."""
    global _model, _model_load_attempted

    if _model is not None:
        return _model

    if _model_load_attempted:
        return None  # already tried and failed, don't retry every request

    _model_load_attempted = True

    if not os.path.exists(MODEL_PATH):
        return None

    model = models.resnet18(weights=None)
    model.fc = nn.Linear(model.fc.in_features, 2)  # 0 = genuine, 1 = tampered
    model.load_state_dict(torch.load(MODEL_PATH, map_location="cpu"))
    model.eval()

    _model = model
    return _model


def tamper_model_available() -> bool:
    return _get_model() is not None


def predict_tamper_probability(pil_image: Image.Image) -> Optional[float]:
    """Returns tampered-probability as a 0-100 float, or None if the model
    file isn't deployed yet (caller should treat None as 'signal
    unavailable', not as 'genuine')."""
    model = _get_model()
    if model is None:
        return None

    jpeg_image = convert_to_jpeg_if_needed(pil_image)
    ela_image = compute_ela(jpeg_image)
    tensor = _transform(ela_image).unsqueeze(0)

    with torch.no_grad():
        outputs = model(tensor)
        probabilities = torch.softmax(outputs, dim=1)[0]

    return round(probabilities[1].item() * 100, 2)


def tamper_verdict(tamper_probability: Optional[float]) -> str:
    if tamper_probability is None:
        return "unavailable"
    if tamper_probability > 70:
        return "likely_tampered"
    if tamper_probability > 40:
        return "uncertain"
    return "likely_genuine"
