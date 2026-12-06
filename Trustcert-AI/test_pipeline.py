import os
import sys
import glob
import requests
from tabulate import tabulate

"""
Runs certificate images through the full TrustCert verification pipeline.
Expects:
- Backend running at http://localhost:5000 (or BACKEND_URL)
- OCR service running at http://localhost:8000
"""

BACKEND_URL = os.environ.get("BACKEND_URL", "http://localhost:5000")

def test_pipeline_on_folder(folder_path="test_images"):
    if not os.path.exists(folder_path):
        print(f"Directory '{folder_path}' does not exist. Creating it with instructions...")
        os.makedirs(folder_path, exist_ok=True)
        print(f"Place certificate test images in '{folder_path}' and rerun this script.")
        return

    image_paths = glob.glob(os.path.join(folder_path, "*.*"))
    image_paths = [p for p in image_paths if p.lower().endswith((".png", ".jpg", ".jpeg"))]

    if not image_paths:
        print(f"No images found in '{folder_path}'. Add test certificate photos and rerun.")
        return

    results = []
    print(f"Testing {len(image_paths)} images against {BACKEND_URL}/api/verify/upload ...\n")

    for path in image_paths:
        filename = os.path.basename(path)
        try:
            with open(path, "rb") as f:
                res = requests.post(
                    f"{BACKEND_URL}/api/verify/upload",
                    files={"certificateImage": (filename, f, "image/jpeg")},
                    timeout=25,
                )
            
            data = res.json()
            status = data.get("status", "error")
            trust_score = data.get("trustScore", "N/A")
            reading_quality = data.get("readingQuality", "N/A")
            risk_level = data.get("riskLevel", "N/A")
            tamper_prob = data.get("tamperProbability", "N/A")
            
            reasons = data.get("reasons", [])
            primary_reason = reasons[0] if reasons else data.get("message", "N/A")

            results.append([
                filename,
                status,
                f"{trust_score}/100" if trust_score != "N/A" and trust_score is not None else "None",
                reading_quality,
                risk_level,
                f"{tamper_prob}%" if tamper_prob != "N/A" and tamper_prob is not None else "N/A",
                primary_reason[:45] + ("..." if len(primary_reason) > 45 else "")
            ])
        except Exception as e:
            results.append([filename, "EXCEPTION", "N/A", "N/A", "N/A", "N/A", str(e)[:45]])

    headers = ["Image File", "Status", "Trust Score", "Reading Quality", "Risk Level", "Tamper Risk", "Primary Reason"]
    print(tabulate(results, headers=headers, tablefmt="grid"))

if __name__ == "__main__":
    folder = sys.argv[1] if len(sys.argv) > 1 else "test_images"
    test_pipeline_on_folder(folder)
