"""
Unit test asserting zero data leakage across base certificates.
Fails loudly if any base_id appears in more than one split.
"""

import unittest
import sys
import os
sys.path.append(os.path.join(os.path.dirname(__file__), "..", "data"))
from split import split_manifest_by_base, verify_no_leakage


class TestSplitLeakage(unittest.TestCase):

    def test_split_by_base_certificate_leakage(self):
        # Create a mock manifest with multiple variants and degradations per base_id
        mock_manifest = []
        for b in range(50):
            base_id = f"base_{b:04d}"
            # 2 genuine variants + 2 tampered variants for each base_id
            for v in range(4):
                mock_manifest.append({
                    "image_id": f"{base_id}_var_{v}",
                    "base_id": base_id,
                    "label": 0 if v < 2 else 1,
                    "seed": b * 10 + v
                })

        splits = split_manifest_by_base(mock_manifest, train_size=0.7, val_size=0.15, test_size=0.15, random_state=42)
        
        train_bases = set(item["base_id"] for item in splits["train"])
        val_bases = set(item["base_id"] for item in splits["val"])
        test_bases = set(item["base_id"] for item in splits["test"])

        # Assert no overlap
        self.assertEqual(len(train_bases.intersection(val_bases)), 0)
        self.assertEqual(len(train_bases.intersection(test_bases)), 0)
        self.assertEqual(len(val_bases.intersection(test_bases)), 0)
        
        # Total bases must match
        self.assertEqual(len(train_bases) + len(val_bases) + len(test_bases), 50)
        print(f"[OK] Group split test passed: {len(train_bases)} train bases, {len(val_bases)} val bases, {len(test_bases)} test bases. Zero leakage.")


if __name__ == "__main__":
    unittest.main()
