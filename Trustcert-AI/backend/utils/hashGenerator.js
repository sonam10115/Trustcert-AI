const crypto = require("crypto");

// Combines the certificate's core fields into one string, then hashes it.
// Changing even one character in any field changes the entire hash --
// this is what makes tampering detectable.
function generateCertificateHash({ rollNumber, studentName, marks, issueDate }) {
  const dataString = [rollNumber, studentName, marks, issueDate].join("_");
  return crypto.createHash("sha256").update(dataString).digest("hex");
}

module.exports = { generateCertificateHash };
