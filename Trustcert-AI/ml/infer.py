"""
Standalone inference script for ResNet18 certificate tamper detection.
"""

import os
import sys
import torch
import torch.nn as nn
from torchvision import models, transforms
from PIL import Image

sys.path.append(os.path.join(os.path.dirname(__file__), "..", "ocr-service"))
from tamper_utils import compute_ela, convert_to_jpeg_if_needed

transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])

def predict_single(image_path: str, model_path="../ocr-service/tamper_detector.pth"):
    if not os.path.exists(model_path):
        return {"error": "Model weights not found."}

    model = models.resnet18(weights=None)
    model.fc = nn.Linear(model.fc.in_features, 2)
    model.load_state_dict(torch.load(model_path, map_location="cpu", weights_only=True))
    model.eval()

    img = Image.open(image_path).convert("RGB")
    jpeg_img = convert_to_jpeg_if_needed(img)
    ela_img = compute_ela(jpeg_img).convert("RGB")
    tensor = transform(ela_img).unsqueeze(0)

    with torch.no_grad():
        outputs = model(tensor)
        probs = torch.softmax(outputs, dim=1)[0]

    prob_tampered = round(float(probs[1].item()) * 100, 2)
    
    if prob_tampered > 70:
        verdict = "likely_tampered"
    elif prob_tampered >= 35:
        verdict = "uncertain"
    else:
        verdict = "likely_genuine"

    return {
        "tamperProbability": prob_tampered,
        "verdict": verdict,
    }

if __name__ == "__main__":
    if len(sys.argv) > 1:
        res = predict_single(sys.argv[1])
        print("Inference Result:", res)
    else:
        print("Usage: python infer.py <image_path>")
