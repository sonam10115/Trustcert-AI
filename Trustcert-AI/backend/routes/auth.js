const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Institution = require("../models/Institution");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || "trustcert-dev-secret-change-me";

// POST /api/auth/register
router.post("/register", async (req, res) => {
  try {
    const {
      institutionId,
      name,
      type,
      email,
      password,
      contactPersonName,
      contactPersonDesignation,
      phone,
      address,
      city,
      state,
      pincode,
      website,
      affiliationBoard,
    } = req.body;

    // Only the fields that truly can't be skipped are required --
    // everything else (address, website, etc.) is optional.
    const requiredFields = { institutionId, name, email, password, contactPersonName, phone };
    const missing = Object.entries(requiredFields)
      .filter(([, value]) => !value || !String(value).trim())
      .map(([key]) => key);

    if (missing.length > 0) {
      return res.status(400).json({ error: `Missing required fields: ${missing.join(", ")}` });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }

    const existing = await Institution.findOne({ $or: [{ email }, { institutionId }] });
    if (existing) {
      return res.status(409).json({ error: "An institution with this email or institution ID already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const institution = await Institution.create({
      institutionId,
      name,
      type,
      email,
      passwordHash,
      contactPersonName,
      contactPersonDesignation,
      phone,
      address,
      city,
      state,
      pincode,
      website,
      affiliationBoard,
    });

    res.status(201).json({
      message: "Institution registered successfully",
      institutionId: institution.institutionId,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: "An institution with this email or institution ID already exists" });
    }
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const institution = await Institution.findOne({ email });
    if (!institution) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const isMatch = await bcrypt.compare(password, institution.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const token = jwt.sign(
      {
        institutionId: institution.institutionId,
        name: institution.name,
        role: institution.role,
      },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      token,
      institution: {
        institutionId: institution.institutionId,
        name: institution.name,
        role: institution.role,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/auth/me
// Lets the frontend re-check "who am I / what role am I" on demand instead
// of trusting whatever is cached in localStorage forever.
router.get("/me", requireAuth, async (req, res) => {
  res.json({ institution: req.institution });
});

module.exports = router;
