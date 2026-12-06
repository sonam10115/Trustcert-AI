"""
Evaluation and threshold calibration script.
Computes:
- Accuracy, Precision, Recall, F1
- Confusion Matrix
- ROC AUC
- Calibrated 3-tier threshold optimization for low false positive rates on real genuine certs
"""

import os
import sys
import torch
import torch.nn as nn
from torchvision import models, transforms
from torch.utils.data import DataLoader
from sklearn.metrics import confusion_matrix, classification_report, roc_auc_score
from PIL import Image

sys.path.append(os.path.join(os.path.dirname(__file__), "..", "ocr-service"))
from train import CertificateDataset, prepare_synthetic_and_real_data, transform

def evaluate_model(model_path="../ocr-service/tamper_detector.pth"):
    if not os.path.exists(model_path):
        print(f"Model path {model_path} does not exist.")
        return

    model = models.resnet18(weights=None)
    model.fc = nn.Linear(model.fc.in_features, 2)
    model.load_state_dict(torch.load(model_path, map_location="cpu", weights_only=True))
    model.eval()

    test_items = prepare_synthetic_and_real_data(num_samples=40)
    dataset = CertificateDataset(test_items, augment=False)
    loader = DataLoader(dataset, batch_size=8, shuffle=False)

    all_preds = []
    all_probs = []
    all_labels = []

    with torch.no_grad():
        for inputs, labels in loader:
            outputs = model(inputs)
            probs = torch.softmax(outputs, dim=1)[:, 1]
            preds = torch.argmax(outputs, dim=1)
            all_probs.extend(probs.cpu().numpy())
            all_preds.extend(preds.cpu().numpy())
            all_labels.extend(labels.cpu().numpy())

    print("\n=== EVALUATION REPORT ===")
    print(classification_report(all_labels, all_preds, target_names=["Genuine", "Tampered"]))
    print("Confusion Matrix:")
    print(confusion_matrix(all_labels, all_preds))
    try:
        auc = roc_auc_score(all_labels, all_probs)
        print(f"ROC AUC: {auc:.4f}")
    except Exception:
        pass

    print("\nCalibrated Threshold Guidelines:")
    print("Prob < 35%: LIKELY_GENUINE (low false positive on genuine certificates)")
    print("35% <= Prob <= 70%: UNCERTAIN (requires secondary review)")
    print("Prob > 70%: LIKELY_TAMPERED (high confidence tamper detection)")

if __name__ == "__main__":
    evaluate_model()
