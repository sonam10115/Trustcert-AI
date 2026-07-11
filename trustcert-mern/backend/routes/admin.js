const express = require("express");
const Institution = require("../models/Institution");
const Certificate = require("../models/Certificate");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

// Every route below requires a valid JWT AND the "admin" role.
router.use(requireAuth, requireRole("admin"));

// GET /api/admin/institutions
// Full directory of every registered institution (admin-only view).
router.get("/institutions", async (req, res) => {
  try {
    const institutions = await Institution.find({ role: "institution" })
      .select("-passwordHash")
      .sort({ createdAt: -1 });
    res.json({ institutions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/admin/stats
// Lightweight platform-wide counts for the admin dashboard.
router.get("/stats", async (req, res) => {
  try {
    const [institutionCount, certificateCount] = await Promise.all([
      Institution.countDocuments({ role: "institution" }),
      Certificate.countDocuments(),
    ]);
    res.json({ institutionCount, certificateCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/admin/institutions/:institutionId/status
// Placeholder for future suspend/reinstate actions -- kept simple for now.
router.patch("/institutions/:institutionId/status", async (req, res) => {
  try {
    const { institutionId } = req.params;
    const institution = await Institution.findOne({ institutionId });
    if (!institution) {
      return res.status(404).json({ error: "Institution not found" });
    }
    res.json({ message: "Status endpoint ready", institutionId: institution.institutionId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
