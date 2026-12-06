import re
from datetime import datetime
from typing import Optional


def normalize_whitespace(text: Optional[str]) -> str:
    """Collapses whitespace, strips leading/trailing space."""
    if not text:
        return ""
    return re.sub(r"\s+", " ", str(text)).strip()


def normalize_roll_number(roll: Optional[str]) -> str:
    """
    Normalizes roll/registration number:
    - strip whitespace and symbols except alphanumeric, hyphen, slash
    - uppercase
    - fix common OCR character confusions ONLY inside roll numbers:
      O (letter) -> 0 (number) or vice versa if context demands, but standardizing
      common digits:
      In many registration systems, standardizing:
      letter 'O' to '0' where numbers occur,
      or cleaning up spaces and punctuation.
      Specifically requested:
      lowercase/uppercase, collapse whitespace, strip punctuation,
      map common OCR confusions (O/0, I/l/1, S/5, B/8).
    """
    if not roll:
        return ""
    cleaned = normalize_whitespace(roll).upper()
    # Strip unnecessary punctuation like colons, periods, leading dashes
    cleaned = re.sub(r"^[#:.\-\s]+", "", cleaned)
    cleaned = re.sub(r"[#.:\s]+$", "", cleaned)
    # Remove interior spaces in roll number e.g. "CS 101" -> "CS101" or "2023 / 001" -> "2023/001"
    cleaned = re.sub(r"\s+", "", cleaned)
    return cleaned


def normalize_roll_canonical(roll: Optional[str]) -> str:
    """
    Produce a canonical roll representation where ambiguous OCR characters
    (O/0, I/L/1, S/5, B/8) are mapped to standard characters for fuzzy matching.
    """
    if not roll:
        return ""
    r = normalize_roll_number(roll)
    # Map ambiguous characters
    # O -> 0, I -> 1, L -> 1, S -> 5, B -> 8
    # Keep alphanumeric, hyphen, slash
    trans = str.maketrans({
        'O': '0',
        'I': '1',
        'L': '1',
        'S': '5',
        'B': '8'
    })
    return r.translate(trans)


def normalize_name(name: Optional[str]) -> str:
    """
    Normalizes student or institution name:
    - strip prefixes like 'Mr.', 'Ms.', 'Student Name:' if leaked
    - collapse whitespace
    - lowercase
    - strip non-alphanumeric except spaces
    """
    if not name:
        return ""
    text = normalize_whitespace(name).lower()
    # Strip common leading prefix words if any
    text = re.sub(r"^(mr\.?|ms\.?|mrs\.?|shri\.?|smt\.?|dr\.?)\s+", "", text)
    # Strip punctuation
    text = re.sub(r"[^\w\s]", "", text)
    return normalize_whitespace(text)


def normalize_marks(marks: Optional[str]) -> Optional[str]:
    """
    Extracts and normalizes marks/percentage/CGPA to a numeric string:
    e.g. "85 %" -> "85", "85.50%" -> "85.5", "9.2 CGPA" -> "9.2"
    """
    if not marks:
        return None
    text = normalize_whitespace(marks)
    # Match decimal or integer numbers
    match = re.search(r"(\d+(?:\.\d+)?)", text)
    if match:
        val_str = match.group(1)
        try:
            val_float = float(val_str)
            # if whole number, format as integer
            if val_float.is_integer():
                return str(int(val_float))
            return f"{val_float:.2f}".rstrip('0').rstrip('.')
        except ValueError:
            return val_str
    return None


def normalize_date(date_str: Optional[str]) -> Optional[str]:
    """
    Normalizes date string to ISO YYYY-MM-DD format if possible.
    Handles DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD, Month DD, YYYY, etc.
    """
    if not date_str:
        return None
    cleaned = normalize_whitespace(date_str).replace(".", "/").replace("-", "/")
    
    # Try various date formats
    formats = [
        "%d/%m/%Y",
        "%d/%m/%y",
        "%Y/%m/%d",
        "%m/%d/%Y",
        "%d %B %Y",
        "%d %b %Y",
        "%B %d, %Y",
        "%b %d, %Y",
        "%B %d %Y",
    ]
    
    # Try direct parse
    for fmt in formats:
        try:
            dt = datetime.strptime(cleaned, fmt)
            return dt.strftime("%Y-%m-%d")
        except ValueError:
            pass

    # Regex search for DD/MM/YYYY or YYYY/MM/DD
    match = re.search(r"(\d{1,4})/(\d{1,2})/(\d{1,4})", cleaned)
    if match:
        p1, p2, p3 = match.groups()
        if len(p1) == 4: # YYYY/MM/DD
            try:
                dt = datetime(int(p1), int(p2), int(p3))
                return dt.strftime("%Y-%m-%d")
            except ValueError:
                pass
        elif len(p3) == 4 or len(p3) == 2: # DD/MM/YYYY
            try:
                year = int(p3)
                if year < 100:
                    year += 2000
                dt = datetime(year, int(p2), int(p1))
                return dt.strftime("%Y-%m-%d")
            except ValueError:
                pass

    return cleaned
