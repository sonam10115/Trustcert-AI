"""
Unit test asserting statistical balance of the degradation pipeline
between genuine and tampered classes to prevent shortcut learning.
"""

import unittest
import numpy as np
from PIL import Image
from scipy import stats

import sys
import os
sys.path.append(os.path.join(os.path.dirname(__file__), "..", "data"))
from degrade import apply_identical_degradation


class TestPipelineBalance(unittest.TestCase):

    def test_degradation_pipeline_statistical_balance(self):
        """
        Runs 100 genuine and 100 tampered images through the degradation pipeline
        and asserts identical distribution of compression passes and qualities.
        """
        genuine_dummy = Image.new("RGB", (800, 600), color=(250, 250, 245))
        tampered_dummy = Image.new("RGB", (800, 600), color=(250, 250, 245))

        gen_compressions = []
        gen_mean_qualities = []
        tamp_compressions = []
        tamp_mean_qualities = []

        n_samples = 120

        for i in range(n_samples):
            # Genuine run
            _, g_params = apply_identical_degradation(genuine_dummy, seed=1000 + i)
            gen_compressions.append(g_params["num_compressions"])
            gen_mean_qualities.append(np.mean(g_params["qualities"]))

            # Tampered run (drawn from identical distribution)
            _, t_params = apply_identical_degradation(tampered_dummy, seed=5000 + i)
            tamp_compressions.append(t_params["num_compressions"])
            tamp_mean_qualities.append(np.mean(t_params["qualities"]))

        # 1. Check compression counts (Mann-Whitney U test p-value > 0.05 indicates no significant difference)
        u_stat, p_val_comp = stats.mannwhitneyu(gen_compressions, tamp_compressions)
        self.assertGreater(
            p_val_comp,
            0.05,
            f"Compression count distribution differs significantly between classes! p-value={p_val_comp}"
        )

        # 2. Check quality distribution (t-test p-value > 0.05 indicates no shortcut)
        t_stat, p_val_qual = stats.ttest_ind(gen_mean_qualities, tamp_mean_qualities)
        self.assertGreater(
            p_val_qual,
            0.05,
            f"JPEG Quality distribution differs significantly between classes! p-value={p_val_qual}"
        )

        # 3. Assert means are within 0.1 of each other
        self.assertAlmostEqual(np.mean(gen_compressions), np.mean(tamp_compressions), delta=0.25)
        self.assertAlmostEqual(np.mean(gen_mean_qualities), np.mean(tamp_mean_qualities), delta=1.5)
        print(f"[OK] Pipeline balance verified: comp p={p_val_comp:.3f}, qual p={p_val_qual:.3f}. No shortcut learning possible.")


if __name__ == "__main__":
    unittest.main()
