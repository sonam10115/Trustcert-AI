// One-off script to create (or update) the platform's admin account.
// Run with: npm run seed:admin
// Reads credentials from environment variables so no password is ever
// hardcoded in source control:
//   ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME (optional)
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });
const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Institution = require("../models/Institution");

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME || "Platform Admin";

  if (!email || !password) {
    console.error("ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env before seeding.");
    process.exit(1);
  }
  if (password.length < 8) {
    console.error("ADMIN_PASSWORD must be at least 8 characters.");
    process.exit(1);
  }

  const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/trustcert";
  await mongoose.connect(MONGODB_URI);

  const passwordHash = await bcrypt.hash(password, 10);
  const existing = await Institution.findOne({ email });

  if (existing) {
    existing.passwordHash = passwordHash;
    existing.role = "admin";
    existing.name = name;
    await existing.save();
    console.log(`Updated existing admin account: ${email}`);
  } else {
    await Institution.create({
      institutionId: `ADMIN-${Date.now()}`,
      name,
      role: "admin",
      email,
      passwordHash,
      contactPersonName: name,
      phone: "0000000000",
    });
    console.log(`Created admin account: ${email}`);
  }

  await mongoose.disconnect();
  process.exit(0);
}

seedAdmin().catch((err) => {
  console.error("Failed to seed admin:", err.message);
  process.exit(1);
});
