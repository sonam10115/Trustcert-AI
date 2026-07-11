const mongoose = require("mongoose");

const verificationLogSchema = new mongoose.Schema(
  {
    certificateId: { type: String, required: true, index: true },
    requestedBy: { type: String, default: "unknown" },
    method: { type: String, enum: ["qr", "ocr"], required: true },
    result: { type: String, enum: ["genuine", "tampered", "not_found"], required: true },
    trustScore: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("VerificationLog", verificationLogSchema);
