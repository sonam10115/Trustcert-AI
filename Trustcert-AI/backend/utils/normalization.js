const levenshtein = require("fast-levenshtein");

/**
 * Escapes characters with special meaning in RegExp.
 */
function escapeRegex(string) {
  if (!string || typeof string !== "string") return "";
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Normalizes text: trims, lowercases, collapses whitespace, strips punctuation.
 */
function normalizeText(str) {
  if (!str || typeof str !== "string") return "";
  return str
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normalizes roll number:
 * - uppercase
 * - strips punctuation and internal whitespace
 */
function normalizeRollNumber(roll) {
  if (!roll || typeof roll !== "string") return "";
  return roll
    .toUpperCase()
    .replace(/[^\w\/\-]/g, "")
    .replace(/\s+/g, "");
}

/**
 * Maps ambiguous OCR characters (O/0, I/1/L, S/5, B/8) for fuzzy roll matching.
 */
function canonicalRollNumber(roll) {
  if (!roll) return "";
  const norm = normalizeRollNumber(roll);
  return norm
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1")
    .replace(/S/g, "5")
    .replace(/B/g, "8");
}

/**
 * Computes Levenshtein-based similarity (0 to 1).
 */
function similarityScore(strA, strB) {
  const a = normalizeText(strA);
  const b = normalizeText(strB);
  if (!a && !b) return 1.0;
  if (!a || !b) return 0.0;
  if (a === b) return 1.0;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1.0;
  const dist = levenshtein.get(a, b);
  return Math.max(0, 1 - dist / maxLen);
}

/**
 * Normalizes marks into a numeric value string (e.g. "85%", "85.00" -> "85").
 */
function normalizeMarks(marks) {
  if (marks === undefined || marks === null) return null;
  const str = String(marks);
  const match = str.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const val = parseFloat(match[1]);
  if (isNaN(val)) return null;
  return Number.isInteger(val) ? String(val) : String(val.toFixed(2)).replace(/\.?0+$/, "");
}

/**
 * Normalizes date to YYYY-MM-DD or standard DD/MM/YYYY.
 */
function normalizeDate(dateVal) {
  if (!dateVal) return null;
  if (dateVal instanceof Date) {
    return dateVal.toISOString().split("T")[0];
  }
  const str = String(dateVal).trim().replace(/[-.]/g, "/");
  
  // Try DD/MM/YYYY or YYYY/MM/DD explicitly first to prioritize DD/MM/YYYY (common in certificates)
  const parts = str.split("/");
  if (parts.length === 3) {
    let [p1, p2, p3] = parts;
    if (p1.length === 4) { // YYYY/MM/DD
      return `${p1}-${p2.padStart(2, "0")}-${p3.padStart(2, "0")}`;
    }
    if (p3.length === 4) { // DD/MM/YYYY
      return `${p3}-${p2.padStart(2, "0")}-${p1.padStart(2, "0")}`;
    }
  }

  const parsed = Date.parse(str);
  if (!isNaN(parsed)) {
    return new Date(parsed).toISOString().split("T")[0];
  }
  return normalizeText(str);
}

module.exports = {
  escapeRegex,
  normalizeText,
  normalizeRollNumber,
  canonicalRollNumber,
  similarityScore,
  normalizeMarks,
  normalizeDate,
};
