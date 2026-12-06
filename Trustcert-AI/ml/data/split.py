"""
Data Splitting by Base Certificate.
Enforces strict grouping: all variants derived from one base certificate
(genuine + tampered + degradations) go EXCLUSIVELY into train, val, or test.
Includes automated leakage check that fails loudly if any base_id appears in multiple splits.
"""

import json
from sklearn.model_selection import GroupShuffleSplit


def split_manifest_by_base(manifest: list, train_size=0.70, val_size=0.15, test_size=0.15, random_state=42) -> dict:
    """
    Splits records grouped by 'base_id'. Never leaks variants of the same base.
    """
    base_ids = [item["base_id"] for item in manifest]
    
    # First split: Train vs Temp (Val + Test)
    gss1 = GroupShuffleSplit(n_splits=1, train_size=train_size, random_state=random_state)
    train_idx, temp_idx = next(gss1.split(manifest, groups=base_ids))

    train_data = [manifest[i] for i in train_idx]
    temp_data = [manifest[i] for i in temp_idx]
    temp_base_ids = [item["base_id"] for item in temp_data]

    # Second split: Val vs Test
    if test_size <= 0:
        val_data = temp_data
        test_data = []
    elif val_size <= 0:
        val_data = []
        test_data = temp_data
    else:
        relative_val_size = val_size / (val_size + test_size)
        gss2 = GroupShuffleSplit(n_splits=1, train_size=relative_val_size, random_state=random_state)
        val_sub_idx, test_sub_idx = next(gss2.split(temp_data, groups=temp_base_ids))
        val_data = [temp_data[i] for i in val_sub_idx]
        test_data = [temp_data[i] for i in test_sub_idx]

    # Run automated leakage check
    verify_no_leakage(train_data, val_data, test_data)

    splits = {
        "train": train_data,
        "val": val_data,
        "test": test_data,
    }
    return splits


def verify_no_leakage(train_data: list, val_data: list, test_data: list):
    """
    Asserts zero intersection between base_ids in train, val, and test splits.
    Fails loudly if any leakage is discovered.
    """
    train_bases = set(item["base_id"] for item in train_data)
    val_bases = set(item["base_id"] for item in val_data)
    test_bases = set(item["base_id"] for item in test_data)

    overlap_train_val = train_bases.intersection(val_bases)
    overlap_train_test = train_bases.intersection(test_bases)
    overlap_val_test = val_bases.intersection(test_bases)

    if overlap_train_val:
        raise ValueError(f"LEAKAGE DETECTED between Train and Val: {len(overlap_train_val)} base_ids overlap!")
    if overlap_train_test:
        raise ValueError(f"LEAKAGE DETECTED between Train and Test: {len(overlap_train_test)} base_ids overlap!")
    if overlap_val_test:
        raise ValueError(f"LEAKAGE DETECTED between Val and Test: {len(overlap_val_test)} base_ids overlap!")

    print(f"[OK] Zero base_id leakage verified across splits: Train({len(train_bases)} bases), Val({len(val_bases)} bases), Test({len(test_bases)} bases).")
    return True
