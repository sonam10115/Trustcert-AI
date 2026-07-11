import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api.js";

const INITIAL_FORM = {
  institutionId: "",
  name: "",
  type: "College",
  email: "",
  password: "",
  confirmPassword: "",
  contactPersonName: "",
  contactPersonDesignation: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  website: "",
  affiliationBoard: "",
};

export default function InstitutionRegister() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  function updateField(field) {
    return (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    setLoading(true);
    try {
      const { confirmPassword, ...payload } = form;
      const { data } = await api.post("/auth/register", payload);
      setSuccess(data.message + " — redirecting to login...");
      setTimeout(() => navigate("/login"), 1500);
    } catch (err) {
      setError(err.response?.data?.error || "Registration failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container" style={{ maxWidth: 640 }}>
      <div className="card">
        <h2>Register Your Institution</h2>
        <p style={{ color: "var(--text-muted)", fontSize: "0.9rem", marginBottom: "1.25rem" }}>
          One-time setup. Once registered, use these credentials to log in and
          start issuing verifiable certificates.
        </p>

        <form onSubmit={handleSubmit}>
          <h4 style={sectionHeadingStyle}>Institution Details</h4>
          <div style={rowStyle}>
            <div style={{ flex: 1 }}>
              <label>Institution Name *</label>
              <input
                type="text"
                value={form.name}
                onChange={updateField("name")}
                placeholder="Dr. C.V. Raman University"
                required
              />
            </div>
            <div style={{ width: 160 }}>
              <label>Type</label>
              <select value={form.type} onChange={updateField("type")} style={selectStyle}>
                <option>College</option>
                <option>University</option>
                <option>Institute</option>
                <option>School Board</option>
                <option>Other</option>
              </select>
            </div>
          </div>

          <div style={rowStyle}>
            <div style={{ flex: 1 }}>
              <label>Institution ID *</label>
              <input
                type="text"
                value={form.institutionId}
                onChange={updateField("institutionId")}
                placeholder="CVRU-BILASPUR"
                required
              />
            </div>
            <div style={{ flex: 1 }}>
              <label>Affiliation / Board</label>
              <input
                type="text"
                value={form.affiliationBoard}
                onChange={updateField("affiliationBoard")}
                placeholder="UGC / AICTE / State Board name"
              />
            </div>
          </div>

          <label>Website</label>
          <input
            type="text"
            value={form.website}
            onChange={updateField("website")}
            placeholder="https://www.example.edu"
          />

          <h4 style={sectionHeadingStyle}>Address</h4>
          <label>Street Address</label>
          <input type="text" value={form.address} onChange={updateField("address")} />

          <div style={rowStyle}>
            <div style={{ flex: 1 }}>
              <label>City</label>
              <input type="text" value={form.city} onChange={updateField("city")} />
            </div>
            <div style={{ flex: 1 }}>
              <label>State</label>
              <input type="text" value={form.state} onChange={updateField("state")} />
            </div>
            <div style={{ width: 140 }}>
              <label>Pincode</label>
              <input type="text" value={form.pincode} onChange={updateField("pincode")} />
            </div>
          </div>

          <h4 style={sectionHeadingStyle}>Contact Person</h4>
          <div style={rowStyle}>
            <div style={{ flex: 1 }}>
              <label>Full Name *</label>
              <input
                type="text"
                value={form.contactPersonName}
                onChange={updateField("contactPersonName")}
                required
              />
            </div>
            <div style={{ flex: 1 }}>
              <label>Designation</label>
              <input
                type="text"
                value={form.contactPersonDesignation}
                onChange={updateField("contactPersonDesignation")}
                placeholder="Registrar / Admin Officer"
              />
            </div>
          </div>

          <div style={rowStyle}>
            <div style={{ flex: 1 }}>
              <label>Phone *</label>
              <input type="text" value={form.phone} onChange={updateField("phone")} required />
            </div>
          </div>

          <h4 style={sectionHeadingStyle}>Login Credentials</h4>
          <label>Email *</label>
          <input type="email" value={form.email} onChange={updateField("email")} required />

          <div style={rowStyle}>
            <div style={{ flex: 1 }}>
              <label>Password *</label>
              <input
                type="password"
                value={form.password}
                onChange={updateField("password")}
                required
                minLength={8}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label>Confirm Password *</label>
              <input
                type="password"
                value={form.confirmPassword}
                onChange={updateField("confirmPassword")}
                required
                minLength={8}
              />
            </div>
          </div>

          {error && <p style={{ color: "var(--coral)", fontSize: "0.9rem" }}>{error}</p>}
          {success && <p style={{ color: "var(--teal)", fontSize: "0.9rem" }}>{success}</p>}

          <button className="btn" type="submit" disabled={loading} style={{ marginTop: "0.5rem" }}>
            {loading ? "Registering..." : "Register Institution"}
          </button>
        </form>

        <p style={{ marginTop: "1rem", fontSize: "0.9rem" }}>
          Already registered? <Link to="/login">Log in</Link>
        </p>
      </div>
    </div>
  );
}

const sectionHeadingStyle = {
  marginTop: "1.25rem",
  marginBottom: "0.5rem",
  color: "var(--navy)",
  fontSize: "0.95rem",
  borderTop: "1px solid #e5e9f0",
  paddingTop: "1rem",
};

const rowStyle = { display: "flex", gap: "1rem" };

const selectStyle = {
  width: "100%",
  padding: "0.65rem 0.8rem",
  border: "1px solid #d8dee9",
  borderRadius: "8px",
  fontSize: "0.95rem",
  marginBottom: "1rem",
};
