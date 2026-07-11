import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import api from "../api.js";

export default function AdminDashboard() {
  const [institutions, setInstitutions] = useState([]);
  const [stats, setStats] = useState({ institutionCount: 0, certificateCount: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const admin = JSON.parse(localStorage.getItem("trustcert_institution") || "{}");
  const navigate = useNavigate();

  function handleLogout() {
    localStorage.removeItem("trustcert_token");
    localStorage.removeItem("trustcert_institution");
    localStorage.removeItem("trustcert_role");
    navigate("/login");
  }

  useEffect(() => {
    async function load() {
      try {
        const [instRes, statsRes] = await Promise.all([
          api.get("/admin/institutions"),
          api.get("/admin/stats"),
        ]);
        setInstitutions(instRes.data.institutions || []);
        setStats(statsRes.data);
      } catch (err) {
        setError(err.response?.data?.error || "Failed to load admin data");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div className="container">
      <motion.h2
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="page-header-row"
      >
        <span>
          Admin Console <span className="role-badge">{admin.name || "Admin"}</span>
        </span>
        <button className="btn btn-outline" onClick={handleLogout}>Logout</button>
      </motion.h2>

      <div className="stat-row">
        {[
          { label: "Registered Institutions", value: stats.institutionCount },
          { label: "Certificates Issued", value: stats.certificateCount },
        ].map((s, i) => (
          <motion.div
            className="card stat-card"
            key={s.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: i * 0.08 }}
          >
            <span className="stat-value">{s.value}</span>
            <span className="stat-label">{s.label}</span>
          </motion.div>
        ))}
      </div>

      <div className="card">
        <h3>All Institutions</h3>
        {error && <p style={{ color: "var(--coral)" }}>{error}</p>}
        {loading ? (
          <p style={{ color: "var(--text-muted)" }}>Loading...</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Institution ID</th>
                <th>Name</th>
                <th>Type</th>
                <th>Email</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {institutions.map((inst, i) => (
                <motion.tr
                  key={inst._id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.25, delay: i * 0.03 }}
                >
                  <td>{inst.institutionId}</td>
                  <td>{inst.name}</td>
                  <td>{inst.type}</td>
                  <td>{inst.email}</td>
                  <td>{new Date(inst.createdAt).toLocaleDateString()}</td>
                </motion.tr>
              ))}
              {institutions.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ color: "var(--text-muted)" }}>
                    No institutions registered yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
