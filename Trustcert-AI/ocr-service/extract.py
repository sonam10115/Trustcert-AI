import os
import platform
import re
import json
import time
from typing import Dict, Any, Tuple, List, Optional
import pytesseract
import numpy as np
from PIL import Image
from rapidfuzz import fuzz
import cv2

from preprocess import get_preprocessed_variants, preprocess_image
from normalization import (
    normalize_whitespace,
    normalize_roll_number,
    normalize_roll_canonical,
    normalize_name,
    normalize_marks,
    normalize_date,
)

if platform.system() == "Windows":
    default_path = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
    if os.path.exists(default_path):
        pytesseract.pytesseract.tesseract_cmd = default_path

# Synonyms for field labels
SYNONYMS = {
    "rollNumber": [
        "roll no", "roll number", "roll", "enrollment no", "enrollment number",
        "enrolment no", "enrolment number", "registration no", "registration number",
        "reg no", "reg number", "regn no", "seat no", "seat number", "prn",
        "hall ticket no", "candidate code", "student id", "candidate id"
    ],
    "studentName": [
        "name of student", "name of candidate", "candidate name", "student name",
        "candidate", "student", "name", "this is to certify that", "certify that", "awarded to",
        "presented to", "conferred upon", "mr / ms", "mr/ms"
    ],
    "marks": [
        "marks", "marks obtained", "total marks", "percentage", "percent",
        "cgpa", "sgpa", "grade", "score", "overall percentage", "aggregate", "total", "division", "result"
    ],
    "issueDate": [
        "date of issue", "issued on", "date", "dated", "issue date", "passing date",
        "month & year", "convocation date", "date of award", "declared on"
    ],
    "institutionName": [
        "institution", "institution name", "college", "university", "institute",
        "school", "academy", "board of education", "board", "vidyalaya", "mahavidyalaya"
    ]
}

INSTITUTION_KEYWORDS = [
    "university", "college", "institute", "institution", "school",
    "vidyalaya", "mahavidyalaya", "vishwavidyalaya", "academy", "polytechnic",
    "department of", "board of", "board"
]

# Titles / prefixes to strip from student names
NAME_PREFIXES = r"^(?:shri|smt|mr|ms|mrs|miss|dr|prof|kumar|kumari)\.?\s+"


def _get_installed_languages() -> List[str]:
    """Returns list of installed Tesseract languages."""
    try:
        return pytesseract.get_languages()
    except Exception:
        return ["eng"]


def _debug_save_step(image_id: str, step_name: str, data: Any):
    """Saves debugging artifacts if OCR_DEBUG=1 is set."""
    if os.environ.get("OCR_DEBUG", "0") != "1":
        return
    debug_dir = os.path.join(os.path.dirname(__file__), "debug", image_id)
    os.makedirs(debug_dir, exist_ok=True)

    if isinstance(data, np.ndarray):
        cv2.imwrite(os.path.join(debug_dir, f"{step_name}.png"), data)
    elif isinstance(data, Image.Image):
        data.save(os.path.join(debug_dir, f"{step_name}.png"))
    elif isinstance(data, str):
        with open(os.path.join(debug_dir, f"{step_name}.txt"), "w", encoding="utf-8") as f:
            f.write(data)
    elif isinstance(data, (dict, list)):
        with open(os.path.join(debug_dir, f"{step_name}.json"), "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, default=str)


def _fuzzy_match_label(line_prefix: str, label_list: List[str], threshold: int = 80) -> bool:
    """Checks if text fuzzy matches any label in synonym list."""
    prefix_clean = line_prefix.strip().lower()
    if any(h in prefix_clean for h in ["statement of", "certificate of", "controller of", "provisional certificate"]):
        return False
    for lbl in label_list:
        if re.search(r"\b" + re.escape(lbl) + r"\b", prefix_clean):
            return True
        if len(prefix_clean) <= len(lbl) + 6 and fuzz.ratio(prefix_clean, lbl) >= threshold:
            return True
    return False


# ==========================================
# 2. Layout-Aware Parsing & Extraction
# ==========================================

def _group_words_into_lines(ocr_data: Dict[str, Any]) -> List[Dict[str, Any]]:
    """
    Groups pytesseract words into structured lines with bounding boxes and line tokens.
    Handles multi-column / line-level coordinates.
    """
    n_boxes = len(ocr_data.get("text", []))
    lines_dict = {}

    for i in range(n_boxes):
        text = str(ocr_data["text"][i]).strip()
        conf = float(ocr_data["conf"][i]) if str(ocr_data["conf"][i]).isdigit() or isinstance(ocr_data["conf"][i], (int, float)) else -1.0
        if not text or conf < 0:
            continue

        page_num = ocr_data.get("page_num", [1]*n_boxes)[i]
        block_num = ocr_data.get("block_num", [1]*n_boxes)[i]
        par_num = ocr_data.get("par_num", [1]*n_boxes)[i]
        line_num = ocr_data.get("line_num", [1]*n_boxes)[i]
        key = (page_num, block_num, par_num, line_num)

        left = ocr_data["left"][i]
        top = ocr_data["top"][i]
        width = ocr_data["width"][i]
        height = ocr_data["height"][i]

        word_obj = {
            "text": text,
            "conf": conf,
            "bbox": (left, top, width, height),
            "right": left + width,
            "bottom": top + height,
        }

        if key not in lines_dict:
            lines_dict[key] = {
                "words": [],
                "bbox": [left, top, left + width, top + height],
            }
        lines_dict[key]["words"].append(word_obj)
        b = lines_dict[key]["bbox"]
        b[0] = min(b[0], left)
        b[1] = min(b[1], top)
        b[2] = max(b[2], left + width)
        b[3] = max(b[3], top + height)

    sorted_lines = []
    # Sort lines vertically by top coordinate, then left
    for key, val in sorted(lines_dict.items(), key=lambda item: (item[1]["bbox"][1], item[1]["bbox"][0])):
        val["words"].sort(key=lambda w: w["bbox"][0])
        line_text = " ".join(w["text"] for w in val["words"])
        avg_conf = sum(w["conf"] for w in val["words"]) / max(1, len(val["words"]))
        sorted_lines.append({
            "text": line_text,
            "words": val["words"],
            "bbox": val["bbox"], # [x1, y1, x2, y2]
            "conf": round(avg_conf, 2),
        })

    return sorted_lines


def _find_field_in_lines(lines: List[Dict[str, Any]], field_key: str) -> Tuple[Optional[str], float]:
    """
    Finds field by looking for label in line, then reading:
    - Text on the same line to the right of label (or after colon/dash)
    - If empty, text on line immediately below
    """
    labels = SYNONYMS.get(field_key, [])
    for idx, line_obj in enumerate(lines):
        line_text = line_obj["text"]
        words = line_obj["words"]

        # Check colon / delimiter split first
        parts = re.split(r"[:\-–]\s*", line_text, maxsplit=1)
        prefix = parts[0]
        if _fuzzy_match_label(prefix, labels):
            val = parts[1].strip() if len(parts) > 1 else ""
            val_confs = []
            if val:
                # Value is on the same line after delimiter
                # Gather confidences of words following the label
                val_words = val.split()
                for vw in val_words:
                    for w in words:
                        if w["text"] == vw:
                            val_confs.append(w["conf"])
                            break
            elif idx + 1 < len(lines):
                # Check line directly below (e.g. form cell or multi-line header)
                next_line = lines[idx + 1]
                # Only take if next line isn't itself a label
                if not any(_fuzzy_match_label(next_line["text"].split(":")[0], SYNONYMS[k]) for k in SYNONYMS):
                    val = next_line["text"].strip()
                    val_confs = [w["conf"] for w in next_line["words"]]

            if val:
                conf = round(sum(val_confs) / max(1, len(val_confs)), 2) if val_confs else line_obj["conf"]
                return val, conf

        # Also check layout words without explicit delimiter (e.g. table column)
        # Avoid matching certificate titles like 'statement of grades', 'certificate of merit'
        if any(h in line_text.lower() for h in ["statement of", "certificate of", "controller of", "provisional certificate"]):
            continue

        for w_idx, w in enumerate(words):
            for lbl in labels:
                lbl_tokens = lbl.split()
                if len(lbl_tokens) <= len(words) - w_idx:
                    window_text = " ".join(words[w_idx + k]["text"] for k in range(len(lbl_tokens))).lower()
                    if fuzz.ratio(window_text, lbl) >= 85:
                        remainder = words[w_idx + len(lbl_tokens):]
                        if remainder:
                            val = " ".join(rw["text"] for rw in remainder).strip(" :–-")
                            val_confs = [rw["conf"] for rw in remainder]
                            conf = round(sum(val_confs) / max(1, len(val_confs)), 2)
                            return val, conf
                        elif idx + 1 < len(lines):
                            next_line = lines[idx + 1]
                            val = next_line["text"].strip()
                            val_confs = [nw["conf"] for nw in next_line["words"]]
                            conf = round(sum(val_confs) / max(1, len(val_confs)), 2)
                            return val, conf

    return None, 0.0


def _extract_name_phrase_style(raw_text: str) -> Optional[str]:
    """
    Extracts name using certificate phrases:
    'This is to certify that <NAME> son/daughter of ...'
    'Awarded to <NAME> for ...'
    Takes text between phrase and boundary keywords.
    """
    # Regex with stop keywords
    patterns = [
        r"(?:certify that|awarded to|presented to|conferred upon|certifies that)\s+([A-Z][A-Za-z\s.\'\-]+?)(?:\s+(?:son|daughter|s\/o|d\/o|w\/o|bearing|having|of|with|for|who|has|in\b|\n|$))",
        r"(?:Mr\.|Ms\.|Mrs\.|Shri|Smt\.)\s+([A-Z][A-Za-z\s.\'\-]{3,45}?)(?:\s+(?:son|daughter|bearing|having|of|with|has|\n|$))",
    ]
    for pat in patterns:
        m = re.search(pat, raw_text, re.IGNORECASE)
        if m:
            cand = m.group(1).strip()
            # Clean up
            cand = re.sub(NAME_PREFIXES, "", cand, flags=re.IGNORECASE).strip()
            if len(cand) >= 3:
                return cand
    return None


def _clean_institution_name(inst: str) -> Optional[str]:
    if not inst:
        return None
    cleaned = re.sub(r"^[^\w]+|[^\w)]+$", "", inst).strip()
    # Strip any trailing label junk
    cleaned = re.split(r"[:\-–]\s*", cleaned)[0].strip()
    return cleaned if len(cleaned) >= 5 else None


def _find_institution_header(lines: List[Dict[str, Any]], raw_text: str) -> Tuple[Optional[str], float]:
    """Finds the most prominent top line containing university/college keywords."""
    # Check the top 10 lines
    for line_obj in lines[:10]:
        text_lower = line_obj["text"].lower()
        if any(kw in text_lower for kw in INSTITUTION_KEYWORDS):
            # Avoid lines like "College Roll No:" or "University Examination"
            if not any(lbl in text_lower for lbl in ["roll no", "enrollment", "student name", "statement of", "examination", "admit card"]):
                cleaned = _clean_institution_name(line_obj["text"])
                if cleaned:
                    return cleaned, line_obj["conf"]

    # Fallback regex across entire text
    m = re.search(
        r"([A-Za-z.\s]{4,80}(?:University|College|Institute|Vidyalaya|Mahavidyalaya|School|Academy|Board))",
        raw_text, re.IGNORECASE
    )
    if m:
        cleaned = _clean_institution_name(m.group(1))
        if cleaned:
            return cleaned, 75.0

    return None, 0.0


# ==========================================
# 3. Validation & Honest Output
# ==========================================

def _validate_student_name(val: Optional[str], avg_conf: float) -> Tuple[Optional[str], bool, Optional[str]]:
    """
    Validates student name:
    - Must be alphabetic (allow spaces, dots, hyphens, apostrophes)
    - At least 2 tokens
    - Length 3 to 60
    - Average word confidence >= 35
    Returns (cleaned_name, is_valid, reason)
    """
    if not val:
        return None, False, "not found"

    # Strip prefixes
    cleaned = re.sub(NAME_PREFIXES, "", val.strip(), flags=re.IGNORECASE).strip()
    # Remove leading/trailing non-alphabetic characters
    cleaned = re.sub(r"^[^a-zA-Z]+|[^a-zA-Z.]+$", "", cleaned).strip()
    cleaned = normalize_whitespace(cleaned)

    # Clean punctuation except valid name symbols
    cleaned = re.sub(r"[^A-Za-z\s.\'\-]", "", cleaned).strip()

    if len(cleaned) < 3 or len(cleaned) > 60:
        return None, False, "length out of bounds"

    tokens = cleaned.split()
    if len(tokens) < 2:
        # Check single token with dot (e.g., "A. Sharma")
        if not re.search(r"\b[A-Za-z]\.\s*[A-Za-z]{2,}", cleaned):
            return None, False, "must contain at least 2 name tokens"

    # Avoid short abbreviations or 2-letter junk like "Tm PA"
    valid_tokens = []
    for t in tokens:
        # Allow single letter initial with optional dot like 'S.' or 'S'
        if len(t) == 1 or (len(t) == 2 and t.endswith(".")):
            valid_tokens.append(t)
        elif len(t) >= 3:
            valid_tokens.append(t)
        else:
            # Token of length 2 without dot (like 'Tm', 'PA') is suspicious unless standard (like 'Al' or 'De')
            return None, False, "tokens too short or unreadable"

    if len(valid_tokens) < 2:
        return None, False, "must contain at least 2 valid name tokens"

    # Must contain only alphabetic characters, spaces, dots, hyphens, apostrophes
    if not re.match(r"^[A-Za-z\s.\'\-]+$", cleaned):
        return None, False, "invalid characters in name"

    # Confidence check
    if avg_conf > 0 and avg_conf < 35.0:
        return None, False, "low OCR confidence"

    # Title-case for clean representation
    title_name = " ".join(t.capitalize() for t in cleaned.split())
    return title_name, True, None


def _validate_roll_number(val: Optional[str], avg_conf: float) -> Tuple[Optional[str], bool, Optional[str]]:
    """
    Validates roll/registration number:
    - At least 3 alphanumeric characters
    - Plausible pattern (letters, digits, slash, hyphen)
    - Confidence >= 30
    """
    if not val:
        return None, False, "not found"

    cleaned = normalize_whitespace(val)
    # Take the first token matching roll number pattern e.g. "CS-2021-99" from "CS-2021-99 has passed"
    m = re.search(r"([A-Za-z0-9\/\-_]{3,25})", cleaned)
    if not m:
        return None, False, "too short"
    cleaned = normalize_roll_number(m.group(1))
    if not cleaned or len(cleaned) < 3:
        return None, False, "too short"

    # Must have at least 3 alphanumeric characters
    alnum_count = len(re.findall(r"[A-Za-z0-9]", cleaned))
    if alnum_count < 3:
        return None, False, "insufficient alphanumeric characters"

    # Filter out pure garbage dictionary words if they matched label mistakenly
    if cleaned.lower() in ["same", "name", "roll", "none", "null", "date"]:
        return None, False, "invalid roll number token"

    if avg_conf > 0 and avg_conf < 30.0:
        return None, False, "low OCR confidence"

    return cleaned, True, None


def _validate_marks(val: Optional[str], avg_conf: float) -> Tuple[Optional[str], bool, Optional[str]]:
    if not val:
        return None, False, "not found"
    norm = normalize_marks(val)
    if not norm:
        return None, False, "could not parse numeric marks"
    try:
        num = float(norm)
        # Marks usually 0 - 100 or CGPA 0 - 10
        if num < 0 or num > 2000:
            return None, False, "marks value out of plausible range"
    except ValueError:
        return None, False, "unparseable marks"

    return norm, True, None


def _validate_date(val: Optional[str], avg_conf: float) -> Tuple[Optional[str], bool, Optional[str]]:
    if not val:
        return None, False, "not found"
    norm = normalize_date(val)
    if not norm:
        return None, False, "invalid date format"
    return norm, True, None


def _validate_institution(val: Optional[str], avg_conf: float) -> Tuple[Optional[str], bool, Optional[str]]:
    if not val:
        return None, False, "not found"
    cleaned = normalize_whitespace(val)
    cleaned = re.sub(r"[^A-Za-z0-9\s.,&\-'\(\)]", "", cleaned).strip()
    if len(cleaned) < 4:
        return None, False, "too short"
    return cleaned, True, None


def compute_reading_quality(fields: Dict[str, Any], avg_word_conf: float) -> str:
    """
    Computes readingQuality (low/medium/high) honestly:
    - If studentName and rollNumber are both invalid -> 'low'
    - If at least roll or name is valid, and total valid fields >= 3, and avg_word_conf >= 60 -> 'high'
    - If at least one valid key identifier and conf >= 45 -> 'medium'
    - Otherwise 'low'
    """
    roll_valid = fields.get("rollNumber", {}).get("valid", False)
    name_valid = fields.get("studentName", {}).get("valid", False)

    if not roll_valid and not name_valid:
        return "low"

    valid_count = sum(1 for f in fields.values() if f.get("valid", False))

    if (roll_valid or name_valid) and valid_count >= 3 and avg_word_conf >= 60.0:
        return "high"
    if (roll_valid or name_valid) and (valid_count >= 2 or avg_word_conf >= 45.0):
        return "medium"

    return "low"


# ==========================================
# 4. Multi-Variant OCR Runner & Selector
# ==========================================

def _run_ocr_pass(image_np: np.ndarray, psm_mode: str, lang: str = "eng") -> Tuple[str, Dict[str, Any], float]:
    """Executes pytesseract on one image variant with specified psm and language."""
    config = f"--psm {psm_mode}"
    data = pytesseract.image_to_data(image_np, config=config, lang=lang, output_type=pytesseract.Output.DICT)
    words = [str(w).strip() for w in data.get("text", []) if str(w).strip()]
    raw_text = " ".join(words)
    if raw_text:
        try:
            raw_text = pytesseract.image_to_string(image_np, config=config, lang=lang)
        except Exception:
            pass

    confidences = [float(c) for c in data.get("conf", []) if str(c).isdigit() and float(c) >= 0]
    avg_conf = (sum(confidences) / max(1, len(confidences))) if confidences else 0.0

    return raw_text, data, avg_conf


def structure_data_from_layout(raw_text: str, ocr_data: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Extracts and validates all certificate fields using layout lines and synonym matching.
    Returns honest output: invalid/garbage fields are set to None with an explanation.
    """
    if ocr_data:
        lines = _group_words_into_lines(ocr_data)
    else:
        lines = []
        for l in raw_text.splitlines():
            clean_l = l.strip()
            if clean_l:
                lines.append({
                    "text": clean_l,
                    "words": [{"text": w, "conf": 75.0, "bbox": (0, 0, 10, 10)} for w in clean_l.split()],
                    "bbox": [0, 0, 100, 20],
                    "conf": 75.0,
                })

    # 1. Roll Number
    raw_roll, roll_conf = _find_field_in_lines(lines, "rollNumber")
    if not raw_roll:
        # Fallback regex
        m = re.search(r"(?:Roll\s*(?:No|Num|Number)?|Enrollment\s*(?:No|Number)?|Seat\s*No|PRN|Reg(?:\.|istration)?\s*No)[.:\s\-–]+([A-Za-z0-9\/\-_]{3,25})", raw_text, re.IGNORECASE)
        if m:
            raw_roll = m.group(1).strip()
            roll_conf = 70.0
    val_roll, roll_valid, roll_reason = _validate_roll_number(raw_roll, roll_conf)

    # 2. Student Name: Check phrase-style first ('certify that <NAME>...', 'awarded to <NAME>...'), then line labels
    phrase_name = _extract_name_phrase_style(raw_text)
    if phrase_name:
        raw_name = phrase_name
        name_conf = 75.0
    else:
        raw_name, name_conf = _find_field_in_lines(lines, "studentName")
        if not raw_name:
            m = re.search(r"(?:Name(?:\s+of\s+(?:Student|Candidate))?|Candidate(?:\s+Name)?|Student(?:\s+Name)?)\s*[:\-]?[^\S\n]*([A-Za-z\s.\'\-]{3,45})(?:\n|$)", raw_text, re.IGNORECASE)
            if m:
                raw_name = m.group(1).strip()
                name_conf = 70.0
    val_name, name_valid, name_reason = _validate_student_name(raw_name, name_conf)

    # 3. Marks
    raw_marks, marks_conf = _find_field_in_lines(lines, "marks")
    if not raw_marks:
        m = re.search(r"(?:Marks(?:\s+Obtained)?|Percentage|Score|Grade|CGPA|SGPA|Aggregate|Total)\s*[:\-]?[^\S\n]*(\d{1,3}(?:\.\d+)?\s*%?|\d\.\d{1,2})", raw_text, re.IGNORECASE)
        if m:
            raw_marks = m.group(1).strip()
            marks_conf = 70.0
    val_marks, marks_valid, marks_reason = _validate_marks(raw_marks, marks_conf)

    # 4. Issue Date
    raw_date, date_conf = _find_field_in_lines(lines, "issueDate")
    if not raw_date:
        m = re.search(r"(?:Date(?:\s+of\s+Issue)?|Dated|Issued on|Declared on)\s*[:\-]?[^\S\n]*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})", raw_text, re.IGNORECASE)
        if m:
            raw_date = m.group(1).strip()
            date_conf = 70.0
    val_date, date_valid, date_reason = _validate_date(raw_date, date_conf)

    # 5. Institution Name
    raw_inst, inst_conf = _find_institution_header(lines, raw_text)
    val_inst, inst_valid, inst_reason = _validate_institution(raw_inst, inst_conf)

    fields = {
        "rollNumber": {
            "value": val_roll if roll_valid else None,
            "normalized": normalize_roll_number(val_roll) if roll_valid else None,
            "raw": raw_roll,
            "confidence": round(roll_conf / 100.0, 2) if roll_valid else 0.0,
            "valid": roll_valid,
            "reason": roll_reason,
            "canonical": normalize_roll_canonical(val_roll) if roll_valid else None,
        },
        "studentName": {
            "value": val_name if name_valid else None,
            "normalized": normalize_name(val_name) if name_valid else None,
            "raw": raw_name,
            "confidence": round(name_conf / 100.0, 2) if name_valid else 0.0,
            "valid": name_valid,
            "reason": name_reason,
        },
        "marks": {
            "value": val_marks if marks_valid else None,
            "normalized": val_marks if marks_valid else None,
            "raw": raw_marks,
            "confidence": round(marks_conf / 100.0, 2) if marks_valid else 0.0,
            "valid": marks_valid,
            "reason": marks_reason,
        },
        "issueDate": {
            "value": val_date if date_valid else None,
            "normalized": val_date if date_valid else None,
            "raw": raw_date,
            "confidence": round(date_conf / 100.0, 2) if date_valid else 0.0,
            "valid": date_valid,
            "reason": date_reason,
        },
        "institutionName": {
            "value": val_inst if inst_valid else None,
            "normalized": normalize_name(val_inst) if inst_valid else None,
            "raw": raw_inst,
            "confidence": round(inst_conf / 100.0, 2) if inst_valid else 0.0,
            "valid": inst_valid,
            "reason": inst_reason,
        },
    }

    return {
        "institutionName": val_inst if inst_valid else None,
        "rollNumber": val_roll if roll_valid else None,
        "studentName": val_name if name_valid else None,
        "marks": val_marks if marks_valid else None,
        "issueDate": val_date if date_valid else None,
        "fields": fields,
        "rawText": raw_text,
    }


def extract_text_and_data(pil_image: Image.Image) -> Tuple[str, Dict[str, Any], float]:
    """
    Multi-variant preprocessing and multi-PSM evaluation pipeline:
    1. Preprocessing variants: clahe_adaptive, otsu, enhanced_gray, plain_gray
    2. PSM modes: 6, 4, 11
    3. Selects the result with the highest valid field count + highest confidence
    4. Saves debug artifacts if OCR_DEBUG=1
    """
    req_id = f"req_{int(time.time() * 1000)}"
    _debug_save_step(req_id, "00_original_image", pil_image)

    variants = get_preprocessed_variants(pil_image)
    installed_langs = _get_installed_languages()
    lang = "eng+hin" if "hin" in installed_langs else "eng"

    best_structured = None
    best_raw_text = ""
    best_avg_conf = 0.0
    best_score = -1.0

    # Ordered search passes: try common optimal combinations first
    passes = [
        ("enhanced_gray", "6"),
        ("clahe_adaptive", "6"),
        ("otsu", "6"),
        ("enhanced_gray", "4"),
        ("plain_gray", "6"),
        ("enhanced_gray", "11"),
    ]

    for var_name, psm in passes:
        img_np = variants.get(var_name)
        if img_np is None:
            continue

        _debug_save_step(req_id, f"variant_{var_name}", img_np)

        try:
            raw_text, ocr_data, avg_conf = _run_ocr_pass(img_np, psm, lang=lang)
            _debug_save_step(req_id, f"raw_text_{var_name}_psm{psm}", raw_text)
            _debug_save_step(req_id, f"ocr_data_{var_name}_psm{psm}", ocr_data)

            structured = structure_data_from_layout(raw_text, ocr_data)
            fields = structured.get("fields", {})

            # Scoring: reward valid critical fields and high confidence
            valid_fields = sum(1 for f in fields.values() if f.get("valid"))
            has_roll = fields.get("rollNumber", {}).get("valid", False)
            has_name = fields.get("studentName", {}).get("valid", False)

            score = (valid_fields * 2.5) + (2.0 if has_roll else 0.0) + (1.5 if has_name else 0.0) + (avg_conf / 100.0)

            if score > best_score:
                best_score = score
                best_structured = structured
                best_raw_text = raw_text
                best_avg_conf = avg_conf

            # Early exit if we cleanly extracted both key identifiers and high quality
            if has_roll and has_name and valid_fields >= 3:
                break
        except Exception as e:
            continue

    if best_structured is None:
        # Fallback empty structure
        best_structured = structure_data_from_layout("", None)
        best_raw_text = ""
        best_avg_conf = 0.0

    # Honest readingQuality calculation based on validated fields
    quality = compute_reading_quality(best_structured.get("fields", {}), best_avg_conf)
    best_structured["readingQuality"] = quality
    best_structured["ocrConfidence"] = round(best_avg_conf / 100.0, 2)

    _debug_save_step(req_id, "structured_final", best_structured)

    return best_raw_text, best_structured, round(best_avg_conf / 100.0, 2)


# Backwards-compatible structure_data
def structure_data(raw_text: str, ocr_data: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    return structure_data_from_layout(raw_text, ocr_data)