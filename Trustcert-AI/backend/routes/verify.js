const express = require("express");
const multer = require("multer");
const axios = require("axios");
const Certificate = require("../models/Certificate");
const VerificationLog = require("../models/VerificationLog");
const {
  escapeRegex,
  normalizeText,
  normalizeRollNumber,
  canonicalRollNumber,
  similarityScore,
} = require("../utils/normalization");
const {
  calculateReadingQuality,
  calculateRegisteredTrustScore,
  calculateUnregisteredRiskLevel,
  evaluateFieldMatches,
  generateReasons,
} = require("../utils/trustScoreCalculator");

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } });

async function logAndCheckFraud({
  certificateId,
  requestedBy,
  method,
  result,
  trustScore,
  tamperProbability = null,
  tamperVerdict = "unavailable",
  details = {},
}) {
  try {
    await VerificationLog.create({
      certificateId,
      requestedBy,
      method,
      result,
      trustScore: typeof trustScore === "number" ? trustScore : 0,
      tamperProbability,
      tamperVerdict,
      details,
    });
  } catch (logErr) {
    console.error("VerificationLog create error:", logErr.message);
  }

  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const recentAttempts = await VerificationLog.find({
    certificateId,
    createdAt: { $gte: oneHourAgo },
  }).lean();

  const distinctRequesters = new Set(recentAttempts.map((a) => a.requestedBy));
  const suspicious = distinctRequesters.size >= 4;

  return {
    suspicious,
    distinctRequesterCount: distinctRequesters.size,
  };
}

// QR verification: remains exact and fast
router.post("/qr", async (req, res) => {
  try {
    const { certificateId, institutionId, hash } = req.body;
    const requestedBy = req.body.requestedBy || req.ip || "unknown";

    if (!certificateId || !institutionId || !hash) {
      return res.status(400).json({ error: "certificateId, institutionId, and hash are required" });
    }

    const record = await Certificate.findOne({ certificateId, institutionId });
    if (!record) {
      await logAndCheckFraud({ certificateId, requestedBy, method: "qr", result: "unregistered", trustScore: null });
      return res.status(404).json({
        status: "unregistered",
        riskLevel: "medium",
        message: "No matching certificate found in registry.",
        reasons: [
          "No record matching this certificate ID and institution exists in the verified database.",
        ],
        disclaimer: "Authenticity cannot be confirmed without an official issuer record in the registry.",
      });
    }

    const isMatch = record.certificateHash === hash;
    const fraudCheck = await logAndCheckFraud({
      certificateId: record.certificateId,
      requestedBy,
      method: "qr",
      result: isMatch ? "genuine" : "tampered",
      trustScore: isMatch ? 100 : 0,
    });

    const trustScore = isMatch
      ? (fraudCheck.suspicious ? 75 : 100)
      : 0;

    const reasons = generateReasons({ dbMatch: isMatch ? 1 : 0 }, {
      method: "qr",
      readingQuality: "high",
      distinctRequesterCount: fraudCheck.distinctRequesterCount,
    });

    res.json({
      status: isMatch ? "genuine" : "tampered",
      trustScore,
      readingQuality: "high",
      reasons,
      certificate: {
        studentName: record.studentName,
        institutionName: record.institutionName,
        course: record.course,
        issueDate: record.issueDate,
      },
      fraudFlag: fraudCheck.suspicious
        ? `Suspicious: verified by ${fraudCheck.distinctRequesterCount} different requesters in the last hour`
        : null,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

function getOcrBaseUrl() {
  const raw = process.env.OCR_SERVICE_URL || "http://127.0.0.1:8000";
  return raw.endsWith("/") ? raw : `${raw}/`;
}

function buildOcrUrl(pathname) {
  return new URL(pathname.replace(/^\/+/, ""), getOcrBaseUrl()).toString();
}

router.get("/ocr-status", async (req, res) => {
  const ocrServiceUrl = getOcrBaseUrl();
  try {
    const { data } = await axios.get(buildOcrUrl("health"), { timeout: 25000 });
    const tesseractOk = data.tesseract_available !== false;
    res.json({
      online: true,
      tesseractAvailable: tesseractOk,
      tamperModelAvailable: !!data.tamper_model_available,
      message: tesseractOk
        ? "OCR service is online"
        : "OCR service is running, but the Tesseract engine isn't installed on that machine",
    });
  } catch (err) {
    res.json({
      online: false,
      tesseractAvailable: false,
      tamperModelAvailable: false,
      message: describeOcrError(err, ocrServiceUrl),
    });
  }
});

function describeOcrError(err, ocrServiceUrl) {
  if (err.code === "ECONNREFUSED") {
    return `OCR service is not running at ${ocrServiceUrl}. Start it via "vercel dev" or "uvicorn main:app --port 8000" inside ocr-service/.`;
  }
  if (err.code === "ENOTFOUND" || err.code === "EAI_AGAIN") {
    return `Can't resolve the OCR service host (${ocrServiceUrl}). Check the Vercel service binding or OCR_SERVICE_URL in backend/.env.`;
  }
  if (err.code === "ECONNABORTED" || err.message?.includes("timeout")) {
    return "OCR service is taking too long to respond (timed out). It may be overloaded or still starting up.";
  }
  if (err.response?.data?.detail) {
    return `OCR service error: ${err.response.data.detail}`;
  }
  return `Could not reach the OCR service (${ocrServiceUrl}). ${err.message}`;
}

/**
 * Intelligent DB lookup strategy:
 * a) rollNumber (normalized) is the primary key; if institutionName is missing, search by roll alone.
 * b) If multiple records match roll, disambiguate with institution fuzzy similarity, then studentName similarity.
 * c) If rollNumber is missing but studentName + institution were found, try fuzzy match and mark lower confidence.
 */
async function findCertificateRecord(extracted) {
  const normRoll = normalizeRollNumber(extracted.rollNumber);
  const canonRoll = canonicalRollNumber(extracted.rollNumber);
  const instName = extracted.institutionName || "";
  const studName = extracted.studentName || "";

  // Strategy A & B: Match by roll number
  if (normRoll) {
    // 1. Direct match with escaped regex or exact match
    const candidates = await Certificate.find({
      rollNumber: new RegExp(`^${escapeRegex(normRoll)}$`, "i"),
    });

    if (candidates.length === 1) {
      return { record: candidates[0], matchType: "roll_exact" };
    }

    if (candidates.length > 1) {
      // Disambiguate using institution similarity, then studentName similarity
      let best = null;
      let highestScore = -1;
      for (const cand of candidates) {
        let score = 0;
        if (instName) {
          score += similarityScore(instName, cand.institutionName) * 2;
        }
        if (studName) {
          score += similarityScore(studName, cand.studentName);
        }
        if (score > highestScore) {
          highestScore = score;
          best = cand;
        }
      }
      return { record: best || candidates[0], matchType: "roll_disambiguated" };
    }

    // 2. Fallback: try canonical roll number match against all certificates if standard exact missed
    const allRecords = await Certificate.find({}).limit(500);
    const fuzzyCandidates = allRecords.filter(
      (c) => canonicalRollNumber(c.rollNumber) === canonRoll
    );

    if (fuzzyCandidates.length === 1) {
      return { record: fuzzyCandidates[0], matchType: "roll_canonical" };
    }
    if (fuzzyCandidates.length > 1) {
      fuzzyCandidates.sort((a, b) => {
        const scoreA = similarityScore(instName, a.institutionName) + similarityScore(studName, a.studentName);
        const scoreB = similarityScore(instName, b.institutionName) + similarityScore(studName, b.studentName);
        return scoreB - scoreA;
      });
      return { record: fuzzyCandidates[0], matchType: "roll_canonical_disambiguated" };
    }
  }

  // Strategy C: Roll is missing, but studentName and institution were found
  if (studName && instName) {
    const candidates = await Certificate.find({
      institutionName: new RegExp(escapeRegex(instName), "i"),
    });

    let bestCand = null;
    let maxSim = 0;
    for (const cand of candidates) {
      const sim = similarityScore(studName, cand.studentName);
      if (sim > maxSim && sim >= 0.82) {
        maxSim = sim;
        bestCand = cand;
      }
    }

    if (bestCand) {
      return { record: bestCand, matchType: "fuzzy_name_institution" };
    }
  }

  return { record: null, matchType: "none" };
}

// Photo upload verification
router.post("/upload", upload.single("certificateImage"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "certificateImage file is required" });
    }
    const requestedBy = req.body.requestedBy || req.ip || "unknown";

    const ocrServiceUrl = getOcrBaseUrl();
    const FormData = require("form-data");
    const form = new FormData();
    form.append("file", req.file.buffer, { filename: req.file.originalname });

    let ocrResponse;
    try {
      ocrResponse = await axios.post(buildOcrUrl("extract"), form, {
        headers: form.getHeaders(),
        timeout: 60000,
      });
    } catch (ocrErr) {
      // Graceful degradation when OCR service is down or fails
      if (
        ocrErr.code === "ECONNREFUSED" ||
        ocrErr.code === "ENOTFOUND" ||
        ocrErr.code === "EAI_AGAIN" ||
        ocrErr.code === "ECONNABORTED"
      ) {
        return res.status(503).json({
          status: "service_unavailable",
          error: describeOcrError(ocrErr, ocrServiceUrl),
        });
      }
      return res.status(502).json({
        status: "service_error",
        error: ocrErr.response?.data?.detail || ocrErr.message,
      });
    }

    const extracted = ocrResponse.data || {};
    const { institutionName, rollNumber, studentName, marks, issueDate } = extracted;
    let { tamperProbability, tamperVerdict } = extracted;
    let tamperBand = extracted.tamperBand || tamperVerdict;
    let modelVersion = extracted.modelVersion || "resnet18-procedural-v2";
    let tamperHeatmap = extracted.heatmap || null;

    // Optional standalone classifier check if not embedded or uncertain
    if (tamperProbability === null || tamperProbability === undefined || !tamperHeatmap) {
      try {
        const classifyForm = new FormData();
        classifyForm.append("file", req.file.buffer, { filename: req.file.originalname });
        const cRes = await axios.post(buildOcrUrl("classify"), classifyForm, {
          headers: classifyForm.getHeaders(),
          timeout: 20000,
        });
        if (cRes.data?.tamperProbability !== null) {
          tamperProbability = cRes.data.tamperProbability;
          tamperVerdict = cRes.data.label;
          tamperBand = cRes.data.band || cRes.data.label;
          modelVersion = cRes.data.modelVersion || modelVersion;
          tamperHeatmap = cRes.data.heatmap || tamperHeatmap;
        }
      } catch (err) {
        // Degrade gracefully without crashing
      }
    }

    // Check if usable identifier exists from validated fields
    const fields = extracted.fields || {};
    const validRoll = fields.rollNumber?.valid ? rollNumber : (rollNumber && rollNumber.length >= 3 ? rollNumber : null);
    const validStudent = fields.studentName?.valid ? studentName : (studentName && studentName.length >= 3 ? studentName : null);
    const validInstitution = fields.institutionName?.valid ? institutionName : (institutionName && institutionName.length >= 4 ? institutionName : null);

    const hasIdentifier = Boolean(validRoll || (validStudent && validInstitution));
    if (!hasIdentifier) {
      const foundFields = [];
      const missingFields = [];
      if (validRoll) foundFields.push("Roll / Registration Number"); else missingFields.push("Roll / Registration Number");
      if (validStudent) foundFields.push("Student Name"); else missingFields.push("Student Name");
      if (validInstitution) foundFields.push("Institution Name"); else missingFields.push("Institution Name");
      if (marks) foundFields.push("Marks / Grade"); else missingFields.push("Marks / Grade");
      if (issueDate) foundFields.push("Issue Date"); else missingFields.push("Issue Date");

      return res.status(200).json({
        status: "unreadable",
        trustScore: 10,
        message: "Could not extract enough identifiable data from the image.",
        foundFields,
        missingFields,
        fields,
        reasons: [
          "Could not detect a clear Roll Number, Registration ID, or Student + Institution combination.",
          "Ensure the certificate is laid flat and well-lit with no camera glare or heavy shadows.",
          "Hold the phone steady and capture the full certificate clearly.",
        ],
        suggestions: [
          "Retake the photo in good lighting, avoiding glare or dark shadows.",
          "Keep the certificate on a flat, contrasting background.",
          "Ensure the roll number and student details are in sharp focus.",
        ],
      });
    }

    const readingQuality = calculateReadingQuality(
      extracted.ocrConfidence ?? 0.8,
      extracted.imageQuality ?? 0.8,
      fields
    );

    // Lookup certificate in DB using only validated fields
    const lookupExtracted = {
      ...extracted,
      rollNumber: validRoll,
      studentName: validStudent,
      institutionName: validInstitution,
    };
    const { record, matchType } = await findCertificateRecord(lookupExtracted);

    if (!record) {
      // Unregistered certificate: never return "genuine" and never return a numeric trustScore.
      // Return status "unregistered", a "riskLevel" from ML tamper probability and rule checks,
      // reasons, and a disclaimer that authenticity cannot be confirmed without an issuer record.
      const riskLevel = calculateUnregisteredRiskLevel(tamperProbability, extracted);

      const unregisteredReasons = [
        "No matching certificate found in the institution registry.",
        `Document reading quality was ${readingQuality}.`,
      ];

      if (tamperVerdict === "likely_tampered" || (typeof tamperProbability === "number" && tamperProbability > 70)) {
        unregisteredReasons.push("Image forensics flagged digital compression anomalies or potential tampering.");
      } else if (tamperVerdict === "uncertain" || (typeof tamperProbability === "number" && tamperProbability >= 35)) {
        unregisteredReasons.push("Image forensics inconclusive / slight compression variations detected.");
      } else if (tamperVerdict === "likely_genuine") {
        unregisteredReasons.push("Image forensics found no obvious digital editing artifacts (experimental signal: low risk).");
      }

      await logAndCheckFraud({
        certificateId: `unknown-${validRoll || "photo"}`,
        requestedBy,
        method: "ocr",
        result: "unregistered",
        trustScore: null,
        tamperProbability,
        tamperVerdict,
      });

      return res.status(200).json({
        status: "unregistered",
        riskLevel,
        readingQuality,
        tamperProbability,
        tamperVerdict,
        tamperBand,
        modelVersion,
        tamperHeatmap,
        reasons: unregisteredReasons,
        disclaimer: "Authenticity cannot be confirmed without an official issuer record in the registry.",
        extractedDetails: {
          rollNumber: validRoll,
          studentName: validStudent,
          institutionName: validInstitution,
          marks: fields.marks?.valid ? marks : null,
          issueDate: fields.issueDate?.valid ? issueDate : null,
        },
        fields,
      });
    }

    // Registered certificate: Field-level comparison and decision logic
    const evaluation = evaluateFieldMatches(extracted, record);
    let finalStatus = evaluation.overallStatus; // "genuine" | "needs_review" | "tampered"

    // If matched only by fuzzy name + institution with no roll number, cap at needs_review unless pristine
    if (matchType === "fuzzy_name_institution" && finalStatus === "genuine") {
      finalStatus = "needs_review";
      evaluation.reasons.unshift("Matched student and institution without roll number -- manual review advised.");
    }

    // Fraud check on verification patterns
    const fraudCheck = await logAndCheckFraud({
      certificateId: record.certificateId,
      requestedBy,
      method: "ocr",
      result: finalStatus,
      trustScore: 0,
      tamperProbability,
      tamperVerdict,
      details: { matchType, fieldResults: evaluation.fieldResults },
    });

    // Registered certificates trustScore reflects ONLY match certainty (95-100 for a full match).
    // Do NOT reduce it for OCR confidence or image quality.
    const trustScore = calculateRegisteredTrustScore({
      dbMatchScore: evaluation.dbMatchScore,
      isFullMatch: evaluation.isFullMatch && finalStatus === "genuine",
      hasSuspiciousReuse: fraudCheck.suspicious,
      tamperProbability,
    });

    const reasons = generateReasons(
      { dbMatch: evaluation.dbMatchScore, tamperScore: tamperProbability !== null ? (100 - tamperProbability) / 100 : null },
      {
        method: "ocr",
        readingQuality,
        fieldReasons: evaluation.reasons,
        distinctRequesterCount: fraudCheck.distinctRequesterCount,
      }
    );

    res.json({
      status: finalStatus,
      trustScore,
      readingQuality,
      tamperProbability,
      tamperVerdict,
      fieldResults: evaluation.fieldResults,
      reasons,
      certificate: {
        studentName: record.studentName,
        institutionName: record.institutionName,
        course: record.course,
        rollNumber: record.rollNumber,
        marks: record.marks,
        issueDate: record.issueDate,
      },
      fraudFlag: fraudCheck.suspicious
        ? `Suspicious: verified by ${fraudCheck.distinctRequesterCount} different requesters in the last hour`
        : null,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;