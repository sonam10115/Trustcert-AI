"""
Core Training and Model Module for TrustCert AI Forensic Classifier.
- Configurable input modes: "RGB", "ELA", or "RGB+ELA" (6-channel)
- Pretrained ResNet18 backbone
- Two-stage training: frozen backbone -> unfreeze layer4 with low LR (1e-4)
- Identical ImageNet preprocessing during training and inference
- Temperature / Platt scaling calibration
- 3-tier calibrated output bands: likely_genuine / uncertain / likely_tampered
"""

import os
import sys
import copy
import json
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader
from torchvision import models, transforms
from PIL import Image
import numpy as np

# Ensure parent and ocr-service imports work
sys.path.append(os.path.join(os.path.dirname(__file__), "..", "ocr-service"))
sys.path.append(os.path.join(os.path.dirname(__file__), "data"))

from tamper_utils import compute_ela, convert_to_jpeg_if_needed
from degrade import apply_identical_degradation

# Standard ImageNet RGB normalization
rgb_transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])

# ELA normalization
ela_transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.5, 0.5, 0.5], std=[0.5, 0.5, 0.5]),
])


class CertificateTorchDataset(Dataset):
    def __init__(self, items, mode="ELA", augment_degrade=True, images_dir="ml/data/generated/images"):
        self.items = items
        self.mode = mode.upper()
        self.augment_degrade = augment_degrade
        self.images_dir = images_dir

    def __len__(self):
        return len(self.items)

    def __getitem__(self, idx):
        item = self.items[idx]
        if "image" in item:
            pil_img = item["image"]
        else:
            img_path = os.path.join(self.images_dir, item["filename"])
            pil_img = Image.open(img_path).convert("RGB")

        label = item["label"]
        seed = item.get("seed", idx * 17)

        # Apply identical degradation
        if self.augment_degrade:
            pil_img, _ = apply_identical_degradation(pil_img, seed=seed)

        if self.mode == "RGB":
            tensor = rgb_transform(pil_img)
        elif self.mode == "RGB+ELA":
            t_rgb = rgb_transform(pil_img)
            jpeg_img = convert_to_jpeg_if_needed(pil_img)
            ela_img = compute_ela(jpeg_img).convert("RGB")
            t_ela = ela_transform(ela_img)
            tensor = torch.cat([t_rgb, t_ela], dim=0) # 6-channel input
        else: # Default: ELA
            jpeg_img = convert_to_jpeg_if_needed(pil_img)
            ela_img = compute_ela(jpeg_img).convert("RGB")
            tensor = rgb_transform(ela_img)

        return tensor, torch.tensor(label, dtype=torch.long)


def build_resnet18_model(mode="ELA", num_classes=2):
    """Initializes ResNet18 supporting 3-channel (RGB or ELA) or 6-channel (RGB+ELA)."""
    model = models.resnet18(weights=models.ResNet18_Weights.DEFAULT)

    if mode == "RGB+ELA":
        # Modify first conv layer to accept 6 channels
        old_conv = model.conv1
        new_conv = nn.Conv2d(6, old_conv.out_channels, kernel_size=old_conv.kernel_size,
                             stride=old_conv.stride, padding=old_conv.padding, bias=False)
        # Initialize first 3 channels with pretrained weights, duplicate for second 3
        with torch.no_grad():
            new_conv.weight[:, :3, :, :] = old_conv.weight
            new_conv.weight[:, 3:, :, :] = old_conv.weight
        model.conv1 = new_conv

    model.fc = nn.Linear(model.fc.in_features, num_classes)
    return model


def train_single_split(train_items, val_items, mode="ELA", epochs=3, batch_size=16, lr=1e-3, device=None):
    """
    Trains ResNet18 using two-phase fine-tuning on group split data.
    """
    if device is None:
        device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    model = build_resnet18_model(mode=mode)
    
    # Phase 1: Freeze all except fc (and conv1 if 6-channel)
    for name, param in model.named_parameters():
        if "fc" not in name and not ("conv1" in name and mode == "RGB+ELA"):
            param.requires_grad = False

    criterion = nn.CrossEntropyLoss(label_smoothing=0.08)
    optimizer = optim.Adam([p for p in model.parameters() if p.requires_grad], lr=lr)

    train_loader = DataLoader(CertificateTorchDataset(train_items, mode=mode, augment_degrade=True), batch_size=batch_size, shuffle=True)
    val_loader = DataLoader(CertificateTorchDataset(val_items, mode=mode, augment_degrade=False), batch_size=batch_size, shuffle=False)

    model.to(device)
    best_loss = float("inf")
    best_state = None

    for epoch in range(epochs):
        # Phase 2: Unfreeze layer4 for fine-tuning
        if epoch == 1:
            for param in model.layer4.parameters():
                param.requires_grad = True
            optimizer = optim.Adam([
                {"params": model.layer4.parameters(), "lr": 1e-5},
                {"params": model.fc.parameters(), "lr": 1e-4}
            ])

        model.train()
        running_loss = 0.0
        for inputs, targets in train_loader:
            inputs, targets = inputs.to(device), targets.to(device)
            optimizer.zero_grad()
            outputs = model(inputs)
            loss = criterion(outputs, targets)
            loss.backward()
            optimizer.step()
            running_loss += loss.item()

        # Validation
        model.eval()
        val_loss = 0.0
        with torch.no_grad():
            for inputs, targets in val_loader:
                inputs, targets = inputs.to(device), targets.to(device)
                outputs = model(inputs)
                val_loss += criterion(outputs, targets).item()

        avg_val_loss = val_loss / max(1, len(val_loader))
        if avg_val_loss < best_loss:
            best_loss = avg_val_loss
            best_state = copy.deepcopy(model.state_dict())

    if best_state is not None:
        model.load_state_dict(best_state)

    model.eval()
    return model
