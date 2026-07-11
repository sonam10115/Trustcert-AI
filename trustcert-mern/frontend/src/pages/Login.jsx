import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import api from "../api.js";

const ROLES = [
  {
    id: "institution",
    label: "Institution",
    accent: "var(--teal)",
    blurb: "Issue and manage certificates for your college or board.",
  },
  {
    id: "admin",
    label: "Admin",
    accent: "var(--amber)",
    blurb: "Oversee every registered institution on the platform.",
  },
];

export default function Login() {
  const [role, setRole] = useState("institution");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [shake, setShake] = useState(0);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const activeRole = ROLES.find((r) => r.id === role);

  function fail(message) {
    setError(message);
    setShake((s) => s + 1);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", { email, password });
      const grantedRole = data.institution.role || "institution";

      if (grantedRole !== role) {
        fail(
          `This account is registered as "${grantedRole}", not "${role}". Switch tabs above and try again.`
        );
        setLoading(false);
        return;
      }

      localStorage.setItem("trustcert_token", data.token);
      localStorage.setItem("trustcert_institution", JSON.stringify(data.institution));
      localStorage.setItem("trustcert_role", grantedRole);
      navigate(grantedRole === "admin" ? "/admin" : "/dashboard");
    } catch (err) {
      fail(err.response?.data?.error || "Login failed. Check your details and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-shell">
      {/* Left: brand / verification-motif panel */}
      <motion.div
        className="auth-visual"
        initial={{ opacity: 0, x: -24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        <div className="auth-visual-grid" aria-hidden="true">
          {Array.from({ length: 48 }).map((_, i) => (
            <motion.span
              key={i}
              className="auth-visual-dot"
              animate={{ opacity: [0.15, 0.55, 0.15] }}
              transition={{
                duration: 3.2,
                repeat: Infinity,
                delay: (i % 8) * 0.18 + Math.floor(i / 8) * 0.1,
                ease: "easeInOut",
              }}
            />
          ))}
        </div>

        <div className="auth-visual-content">
          <motion.div
            className="auth-seal"
            initial={{ scale: 0.6, opacity: 0, rotate: -8 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          >
            <svg viewBox="0 0 80 80" width="56" height="56">
              <circle cx="40" cy="40" r="36" fill="none" stroke="var(--mint)" strokeWidth="3" />
              <motion.path
                d="M24 41 L35 52 L57 28"
                fill="none"
                stroke="var(--mint)"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.7, delay: 0.35, ease: "easeOut" }}
              />
            </svg>
          </motion.div>

          <h1>TrustCert AI</h1>
          <p className="auth-visual-tagline">
            Every certificate, hash-verified and traceable back to its source institution.
          </p>

          <ul className="auth-visual-points">
            <li>Tamper-evident hashing on every record</li>
            <li>QR-based instant verification</li>
            <li>Role-based access for institutions &amp; admins</li>
          </ul>
        </div>
      </motion.div>

      {/* Right: login form */}
      <div className="auth-form-side">
        <motion.div
          className="auth-card"
          initial={{ opacity: 0, y: 18 }}
          animate={{
            opacity: 1,
            y: 0,
            x: shake > 0 ? [0, -8, 8, -6, 6, 0] : 0,
          }}
          transition={{ duration: shake > 0 ? 0.4 : 0.45, ease: "easeOut" }}
          key={shake}
        >
          <span className="auth-eyebrow">Sign in</span>
          <h2>Welcome back</h2>
          <p className="auth-subtext">Choose your role to continue.</p>

          {/* Role toggle -- animated sliding pill (RBAC entry point) */}
          <div className="role-toggle" role="tablist" aria-label="Select login role">
            {ROLES.map((r) => (
              <button
                key={r.id}
                type="button"
                role="tab"
                aria-selected={role === r.id}
                className={`role-toggle-btn ${role === r.id ? "active" : ""}`}
                onClick={() => {
                  setRole(r.id);
                  setError("");
                }}
                style={{ "--role-accent": r.accent }}
              >
                {role === r.id && (
                  <motion.span
                    layoutId="role-pill"
                    className="role-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
                <span className="role-toggle-label">{r.label}</span>
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.p
              key={role}
              className="role-blurb"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.2 }}
              style={{ color: activeRole.accent }}
            >
              {activeRole.blurb}
            </motion.p>
          </AnimatePresence>

          <form onSubmit={handleSubmit}>
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />

            <label htmlFor="password">Password</label>
            <div className="password-field">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            <AnimatePresence>
              {error && (
                <motion.p
                  className="auth-error"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25 }}
                >
                  {error}
                </motion.p>
              )}
            </AnimatePresence>

            <motion.button
              className="btn auth-submit"
              type="submit"
              disabled={loading}
              style={{ background: activeRole.accent }}
              whileHover={{ scale: loading ? 1 : 1.015 }}
              whileTap={{ scale: loading ? 1 : 0.98 }}
            >
              {loading ? (
                <span className="btn-spinner-row">
                  <span className="btn-spinner" /> Signing in...
                </span>
              ) : (
                `Login as ${activeRole.label}`
              )}
            </motion.button>
          </form>

          <p className="auth-footnote">
            New institution? <Link to="/register">Register here</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
