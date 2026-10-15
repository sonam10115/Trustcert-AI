const mongoose = require("mongoose");

const verificationLogSchema = new mongoose.Schema(
  {
    certificateId: { type: String, required: true, index: true },
    requestedBy: { type: String, default: "unknown" },
    method: { type: String, enum: ["qr", "ocr"], required: true },
    result: { type: String, enum: ["genuine", "tampered", "not_found"], required: true },
    trustScore: { type: Number, default: 0 },
    tamperProbability: { type: Number, default: null },                                    // NAYA
    tamperVerdict: {
      type: String,
      enum: ["likely_genuine", "uncertain", "likely_tampered", "unavailable"],
      default: "unavailable",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("VerificationLog", verificationLogSchema);