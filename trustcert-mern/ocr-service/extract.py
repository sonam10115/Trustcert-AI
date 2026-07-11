import os
import platform
import re
import pytesseract
from PIL import Image

from preprocess import preprocess_image, estimate_image_quality

# On Windows, Tesseract usually isn't added to PATH automatically after
# installation, so pytesseract can't find it by default. Point it at the
# default install location if we're on Windows and it exists there.
if platform.system() == "Windows":
    default_path = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
    if os.path.exists(default_path):
        pytesseract.pytesseract.tesseract_cmd = default_path


def extract_text(pil_image: Image.Image) -> str:
    processed = preprocess_image(pil_image)
    # --psm 6 tells Tesseract "treat this as one uniform block of text" so it
    # reads left-to-right, top-to-bottom line by line -- without this, forms
    # with a label column and a value column far apart can get read as two
    # separate blocks (all labels, then all values), scrambling the order.
    return pytesseract.image_to_string(processed, config="--psm 6")


def structure_data(raw_text: str) -> dict:
    """Pull structured fields out of the raw OCR text using simple regex
    patterns. This intentionally stays simple -- the real intelligence
    layer is the Node.js backend's hash comparison and the LLM reasoning
    step, not this extraction."""

    def find(pattern):
        match = re.search(pattern, raw_text, re.IGNORECASE)
        return match.group(1).strip() if match else None

    # [^\S\n]* matches spaces/tabs but NOT newlines, so the value must be on
    # the same line as its label -- this stops the regex from accidentally
    # grabbing the next line's label if OCR order ever gets scrambled.
    roll_number = find(r"Roll\s*No\s*[:\-]?[^\S\n]*([A-Za-z0-9\-\/]+)")
    student_name = find(r"(?<!Roll )Name\s*[:\-]?[^\S\n]*([A-Za-z\s]+?)(?:\n|$)")
    marks = find(r"Marks\s*[:\-]?[^\S\n]*([0-9]{1,3}\s*%?)")
    issue_date = find(r"Date\s*[:\-]?[^\S\n]*([0-9]{1,2}[\-\/][0-9]{1,2}[\-\/][0-9]{2,4})")
# Institution name: prefer an explicit "Institution:" label (works for
    # any name, including short ones like "abvp"). Fall back to the old
    # University/College/Institute suffix heuristic for certificates that
    # don't have that label but do have a formal institution name.
    institution_name = find(r"Institution\s*[:\-]?[^\S\n]*([^\n]+?)(?:\n|$)")
    if not institution_name:
        institution_match = re.search(
            r"([A-Za-z.\s]{3,80}(?:University|College|Institute))", raw_text, re.IGNORECASE
        )
        institution_name = institution_match.group(1).strip() if institution_match else None

    return {
        "institutionName": institution_name,
        "rollNumber": roll_number,
        "studentName": student_name,
        "marks": marks,
        "issueDate": issue_date,
    }