const mongoose = require("mongoose");

const institutionSchema = new mongoose.Schema(
  {
    institutionId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    role: {
      type: String,
      enum: ["institution", "admin"],
      default: "institution",
    },
    type: {
      type: String,
      enum: ["College", "University", "Institute", "School Board", "Other"],
      default: "College",
    },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },

    contactPersonName: { type: String, required: true, trim: true },
    contactPersonDesignation: { type: String, trim: true },
    phone: { type: String, required: true, trim: true },

    address: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    pincode: { type: String, trim: true },

    website: { type: String, trim: true },
    affiliationBoard: { type: String, trim: true }, // e.g. UGC, AICTE, State Board name
  },
  { timestamps: true }
);

module.exports = mongoose.model("Institution", institutionSchema);
