"""
TrustCert AI - End-to-End ML Pipeline Runner
Executes the full forensic tampering classifier pipeline:
1. Template generation & balance verification
2. Data splitting with group-leakage assertion
3. Statistical degradation balance test
4. In-distribution vs Leave-One-Family-Out Cross-Validation evaluation
5. Model deployment to ocr-service
"""

import os
import sys
import subprocess

def run_step(step_name, command, cwd):
    print(f"\n=======================================================")
    print(f"RUNNING STEP: {step_name}")
    print(f"=======================================================")
    res = subprocess.run(command, cwd=cwd, shell=True)
    if res.returncode != 0:
        print(f"[ERROR] Step '{step_name}' failed with return code {res.returncode}")
        sys.exit(res.returncode)
    print(f"[OK] Step '{step_name}' completed successfully.")

def main():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    py_exec = sys.executable

    # 1. Run pipeline balance unit test
    run_step("1. Degradation Balance Verification", f'"{py_exec}" tests/test_pipeline_balance.py', cwd=base_dir)

    # 2. Run data split leakage unit test
    run_step("2. Group Split Zero-Leakage Test", f'"{py_exec}" tests/test_split_leakage.py', cwd=base_dir)

    # 3. Run unseen-template evaluation & cross validation
    run_step("3. Leave-One-Family-Out Cross-Validation & Model Training", f'"{py_exec}" evaluate_unseen_template.py', cwd=base_dir)

    print("\n=======================================================")
    print("ALL ML PIPELINE STEPS COMPLETED SUCCESSFULLY!")
    print("Reports available in ml/reports/unseen_template_results.md")
    print("=======================================================\n")

if __name__ == "__main__":
    main()
