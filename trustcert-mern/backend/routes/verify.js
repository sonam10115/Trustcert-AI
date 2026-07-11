const express = require("express");
const multer = require("multer");
const axios = require("axios");
const Certificate = require("../models/Certificate");
const VerificationLog = require("../models/VerificationLog");
const { generateCertificateHash } = require("../utils/hashGenerator");
const { calculateTrustScore } = require("../utils/trustScoreCalculator");

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } });

// Logs the attempt, then checks how many distinct requesters have hit this
// certificate in the last hour -- a simple, honest fraud-pattern signal.
async function logAndCheckFraud({ certificateId, requestedBy, method, result, trustScore }) {
  await VerificationLog.create({ certificateId, requestedBy, method, result, trustScore });

  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const recentAttempts = await VerificationLog.find({
    certificateId,
    createdAt: { $gte: oneHourAgo },
  });

  const distinctRequesters = new Set(recentAttempts.map((a) => a.requestedBy));
  const suspicious = distinctRequesters.size >= 4;

  return {
    suspicious,
    distinctRequesterCount: distinctRequesters.size,
  };
}

// POST /api/verify/qr
// Body: { certificateId, institutionId, hash }  -- this is exactly what's encoded in the QR
router.post("/qr", async (req, res) => {
  try {
    const { certificateId, institutionId, hash } = req.body;
    const requestedBy = req.body.requestedBy || req.ip || "unknown";

    if (!certificateId || !institutionId || !hash) {
      return res.status(400).json({ error: "certificateId, institutionId, and hash are required" });
    }

    const record = await Certificate.findOne({ certificateId, institutionId });
    if (!record) {
      await logAndCheckFraud({ certificateId, requestedBy, method: "qr", result: "not_found", trustScore: 0 });
      return res.status(404).json({ status: "not_found", message: "No matching certificate found" });
    }

    const isMatch = record.certificateHash === hash;
    const trustScore = calculateTrustScore({
      ocrMatch: 1, // no OCR involved on this path
      imageQuality: 1,
      dbMatch: isMatch ? 1 : 0,
      verificationHistory: 1,
    });

    const fraudCheck = await logAndCheckFraud({
      certificateId,
      requestedBy,
      method: "qr",
      result: isMatch ? "genuine" : "tampered",
      trustScore,
    });

    res.json({
      status: isMatch ? "genuine" : "tampered",
      trustScore,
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

// GET /api/verify/ocr-status
// Lets the frontend check, up front, whether the Python OCR microservice is
// actually reachable -- instead of only finding out after a user has already
// picked a file and clicked "Verify".
router.get("/ocr-status", async (req, res) => {
  const ocrServiceUrl = process.env.OCR_SERVICE_URL || "http://127.0.0.1:8000";
  try {
    const { data } = await axios.get(`${ocrServiceUrl}/health`, { timeout: 4000 });
    const tesseractOk = data.tesseract_available !== false; // treat missing key as ok (older service)
    res.json({
      online: true,
      tesseractAvailable: tesseractOk,
      message: tesseractOk
        ? "OCR service is online"
        : "OCR service is running, but the Tesseract engine isn't installed on that machine",
    });
  } catch (err) {
    res.json({
      online: false,
      tesseractAvailable: false,
      message: describeOcrError(err, ocrServiceUrl),
    });
  }
});

// Turns raw axios/network errors into a message a non-developer can act on.
function describeOcrError(err, ocrServiceUrl) {
  if (err.code === "ECONNREFUSED") {
    return `OCR service is not running at ${ocrServiceUrl}. Start it with "uvicorn main:app --port 8000" inside ocr-service/.`;
  }
  if (err.code === "ENOTFOUND" || err.code === "EAI_AGAIN") {
    return `Can't resolve the OCR service host (${ocrServiceUrl}). Check OCR_SERVICE_URL in backend/.env.`;
  }
  if (err.code === "ECONNABORTED" || err.message?.includes("timeout")) {
    return "OCR service is taking too long to respond (timed out). It may be overloaded or still starting up.";
  }
  if (err.response?.data?.detail) {
    return `OCR service error: ${err.response.data.detail}`;
  }
  return `Could not reach the OCR service (${ocrServiceUrl}). ${err.message}`;
}

// POST /api/verify/upload  (multipart/form-data, field name "certificateImage")
// Fallback path when there's no QR: forwards the image to the Python OCR
// service, then matches the extracted data against the database.
router.post("/upload", upload.single("certificateImage"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "certificateImage file is required" });
    }
    const requestedBy = req.body.requestedBy || req.ip || "unknown";

    const ocrServiceUrl = process.env.OCR_SERVICE_URL || "http://127.0.0.1:8000";
    const FormData = require("form-data");
    const form = new FormData();
    form.append("file", req.file.buffer, { filename: req.file.originalname });

    const ocrResponse = await axios.post(`${ocrServiceUrl}/extract`, form, {
      headers: form.getHeaders(),
      timeout: 15000,
    });

    const extracted = ocrResponse.data || {};
    const { institutionName, rollNumber, studentName, marks, issueDate } = extracted;

    if (!institutionName || !rollNumber) {
      return res.status(422).json({ error: "Could not extract enough data from the image" });
    }

    // Institution name isn't directly usable as institutionId, so we match on it.
    const record = await Certificate.findOne({
      institutionName: new RegExp(`^${institutionName}$`, "i"),
      rollNumber,
    });

    if (!record) {
      await logAndCheckFraud({
        certificateId: `unknown-${rollNumber}`,
        requestedBy,
        method: "ocr",
        result: "not_found",
        trustScore: 0,
      });
      return res.status(404).json({ status: "not_found", message: "No matching certificate found" });
    }

    const recomputedHash = generateCertificateHash({
      rollNumber: record.rollNumber,
      studentName: studentName || record.studentName,
      marks: marks || record.marks,
      issueDate: issueDate || record.issueDate,
    });
    const isMatch = recomputedHash === record.certificateHash;

    const trustScore = calculateTrustScore({
      ocrMatch: extracted.ocrConfidence ?? 0.85,
      imageQuality: extracted.imageQuality ?? 0.8,
      dbMatch: isMatch ? 1 : 0,
      verificationHistory: 1,
    });

    const fraudCheck = await logAndCheckFraud({
      certificateId: record.certificateId,
      requestedBy,
      method: "ocr",
      result: isMatch ? "genuine" : "tampered",
      trustScore,
    });

    res.json({
      status: isMatch ? "genuine" : "tampered",
      trustScore,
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
    if (err.code === "ECONNREFUSED" || err.code === "ENOTFOUND" || err.code === "EAI_AGAIN" || err.code === "ECONNABORTED") {
      const ocrServiceUrl = process.env.OCR_SERVICE_URL || "http://127.0.0.1:8000";
      return res.status(503).json({ error: describeOcrError(err, ocrServiceUrl) });
    }
    if (err.response?.data?.detail) {
      // The OCR service itself responded with an error (e.g. bad image, Tesseract missing)
      return res.status(err.response.status || 502).json({ error: `OCR service error: ${err.response.data.detail}` });
    }
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
