const express = require("express");
const QRCode = require("qrcode");
const Certificate = require("../models/Certificate");
const { requireAuth } = require("../middleware/auth");
const { generateCertificateHash } = require("../utils/hashGenerator");

const router = express.Router();

// POST /api/certificates/bulk
// Body: { records: [{ certificateId, rollNumber, studentName, course, marks, issueDate }, ...] }
// Institution must be logged in (JWT) -- every record is stamped with their institutionId.
router.post("/bulk", requireAuth, async (req, res) => {
  try {
    const { records } = req.body;
    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ error: "records must be a non-empty array" });
    }

    const { institutionId, name: institutionName } = req.institution;
    const created = [];

    for (const record of records) {
      const { certificateId, rollNumber, studentName, course, marks, issueDate } = record;
      if (!certificateId || !rollNumber || !studentName || !issueDate) {
        continue; // skip incomplete rows rather than failing the whole batch
      }

      const certificateHash = generateCertificateHash({ rollNumber, studentName, marks, issueDate });

      const qrPayload = JSON.stringify({ certificateId, institutionId, hash: certificateHash });
      const qrCodeDataUrl = await QRCode.toDataURL(qrPayload);

      const doc = await Certificate.findOneAndUpdate(
        { certificateId },
        {
          certificateId,
          institutionId,
          institutionName,
          rollNumber,
          studentName,
          course,
          marks,
          issueDate,
          certificateHash,
          qrCodeDataUrl,
        },
        { upsert: true, new: true }
      );

      created.push(doc);
    }

    res.status(201).json({ message: `${created.length} certificate(s) issued`, certificates: created });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/certificates  -- list only this institution's own certificates
router.get("/", requireAuth, async (req, res) => {
  try {
    const certificates = await Certificate.find({ institutionId: req.institution.institutionId }).sort({
      createdAt: -1,
    });
    res.json({ certificates });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/certificates/:certificateId/qr  -- fetch just the QR image for one certificate
router.get("/:certificateId/qr", requireAuth, async (req, res) => {
  try {
    const cert = await Certificate.findOne({
      certificateId: req.params.certificateId,
      institutionId: req.institution.institutionId,
    });
    if (!cert) return res.status(404).json({ error: "Certificate not found" });
    res.json({ qrCodeDataUrl: cert.qrCodeDataUrl });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
