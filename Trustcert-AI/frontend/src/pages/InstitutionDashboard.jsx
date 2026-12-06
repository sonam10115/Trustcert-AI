import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import api from "../api.js";

export default function InstitutionDashboard() {
  const [rows, setRows] = useState([]);
  const [issued, setIssued] = useState([]);
  const [existing, setExisting] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const institution = JSON.parse(localStorage.getItem("trustcert_institution") || "{}");
  const navigate = useNavigate();

  function handleLogout() {
    localStorage.removeItem("trustcert_token");
    localStorage.removeItem("trustcert_institution");
    localStorage.removeItem("trustcert_role");
    navigate("/login");
  }

  useEffect(() => {
    loadExisting();
  }, []);

  async function loadExisting() {
    try {
      const { data } = await api.get("/certificates");
      setExisting(data.certificates || []);
    } catch (err) {
      // silently ignore on first load if none exist yet
    }
  }

  function handleFile(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const workbook = XLSX.read(evt.target.result, { type: "binary" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json(sheet);
      // Expected columns: certificateId, rollNumber, studentName, course, marks, issueDate
      setRows(data);
    };
    reader.readAsBinaryString(file);
  }

  async function handleIssue() {
    if (rows.length === 0) return;
    setLoading(true);
    setMessage("");
    try {
      const { data } = await api.post("/certificates/bulk", { records: rows });
      setIssued(data.certificates || []);
      setMessage(data.message);
      loadExisting();
    } catch (err) {
      setMessage(err.response?.data?.error || "Failed to issue certificates");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container">
      <div className="page-header-row">
        <h2>{institution.name || "Institution"} Dashboard</h2>
        <button className="btn btn-outline" onClick={handleLogout}>Logout</button>
      </div>

      <div className="card">
        <h3>Bulk Upload Certificates</h3>
        <p style={{ color: "var(--text-muted)", fontSize: "0.9rem" }}>
          Upload an Excel/CSV file with columns: certificateId, rollNumber, studentName,
          course, marks, issueDate
        </p>
        <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} />

        {rows.length > 0 && (
          <>
            <p>{rows.length} record(s) ready to issue</p>
            <table>
              <thead>
                <tr>
                  <th>Cert ID</th>
                  <th>Roll No</th>
                  <th>Name</th>
                  <th>Marks</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 5).map((r, i) => (
                  <tr key={i}>
                    <td>{r.certificateId}</td>
                    <td>{r.rollNumber}</td>
                    <td>{r.studentName}</td>
                    <td>{r.marks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length > 5 && <p>...and {rows.length - 5} more</p>}
            <button className="btn" onClick={handleIssue} disabled={loading}>
              {loading ? "Issuing..." : "Generate Hash + QR & Issue"}
            </button>
          </>
        )}
        {message && <p style={{ marginTop: "1rem" }}>{message}</p>}
      </div>

      {issued.length > 0 && (
        <div className="card">
          <h3>Newly Issued (with QR codes)</h3>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "1.5rem" }}>
            {issued.map((c) => (
              <div key={c.certificateId} style={{ textAlign: "center" }}>
                <img src={c.qrCodeDataUrl} alt={`QR for ${c.certificateId}`} className="qr-preview" />
                <p style={{ fontSize: "0.8rem", margin: "0.4rem 0 0" }}>{c.certificateId}</p>
                <p style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>{c.studentName}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <h3>All Certificates ({existing.length})</h3>
        <table>
          <thead>
            <tr>
              <th>Cert ID</th>
              <th>Roll No</th>
              <th>Name</th>
              <th>Issued</th>
            </tr>
          </thead>
          <tbody>
            {existing.map((c) => (
              <tr key={c._id}>
                <td>{c.certificateId}</td>
                <td>{c.rollNumber}</td>
                <td>{c.studentName}</td>
                <td>{new Date(c.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
