const mongoose = require("mongoose");

const certificateSchema = new mongoose.Schema(
  {
    certificateId: { type: String, required: true, unique: true, trim: true },
    institutionId: { type: String, required: true, index: true },
    institutionName: { type: String, required: true },
    rollNumber: { type: String, required: true, trim: true },
    studentName: { type: String, required: true, trim: true },
    course: { type: String, trim: true },
    marks: { type: String, trim: true },
    issueDate: { type: String, required: true },
    certificateHash: { type: String, required: true },
    qrCodeDataUrl: { type: String },
  },
  { timestamps: true }
);

// Compound index: fast lookup scoped to one institution at a time
certificateSchema.index({ institutionId: 1, rollNumber: 1 });

module.exports = mongoose.model("Certificate", certificateSchema);
