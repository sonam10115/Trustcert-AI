"""
Real genuine certificates support module.
Handles loading real certificate images from data/real_genuine/,
splitting by certificate between training and held-out real-only test sets,
and reporting genuine false positive rates.
"""

import os
import glob
from PIL import Image


def load_real_genuine_certificates(real_dir="ml/data/real_genuine"):
    """
    Loads all real genuine certificates from real_dir.
    If folder does not exist or is empty, prints clear notice and returns empty list.
    """
    if not os.path.exists(real_dir):
        os.makedirs(real_dir, exist_ok=True)

    extensions = ("*.jpg", "*.jpeg", "*.png")
    image_paths = []
    for ext in extensions:
        image_paths.extend(glob.glob(os.path.join(real_dir, ext)))

    if not image_paths:
        print(f"[Notice] Real genuine certificates folder '{real_dir}' is currently empty.")
        print("To test on real-world certificates, add anonymized genuine certificate scans/photos.")
        return []

    samples = []
    for p in image_paths:
        fname = os.path.basename(p)
        base_name = os.path.splitext(fname)[0]
        try:
            img = Image.open(p).convert("RGB")
            samples.append({
                "image_path": p,
                "base_id": f"real_{base_name}",
                "label": 0, # genuine
                "is_real": True,
                "image": img
            })
        except Exception as e:
            print(f"Skipping unreadable image {p}: {e}")

    print(f"Loaded {len(samples)} real genuine certificates from {real_dir}.")
    return samples


def split_real_genuine_samples(samples, train_ratio=0.5, seed=42):
    """
    Splits real certificates strictly by certificate so none leak into the real-only test set.
    """
    if not samples:
        return [], []

    import random
    rng = random.Random(seed)
    shuffled = list(samples)
    rng.shuffle(shuffled)

    split_pt = int(len(shuffled) * train_ratio)
    train_real = shuffled[:split_pt]
    test_real = shuffled[split_pt:]

    print(f"Real certificates split: {len(train_real)} for mixed training, {len(test_real)} for held-out real test set.")
    return train_real, test_real
