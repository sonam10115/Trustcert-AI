import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import api from "../api.js";
import QRScanner from "../components/QRScanner.jsx";
import ResultCard from "../components/ResultCard.jsx";

export default function VerifyPage() {
  const [mode, setMode] = useState("qr"); // "qr" | "upload"
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState(null);

  const [ocrStatus, setOcrStatus] = useState({ state: "checking", message: "" });

  const checkOcrStatus = useCallback(async () => {
    setOcrStatus({ state: "checking", message: "" });
    try {
      const { data } = await api.get("/verify/ocr-status");
      if (data.online && data.tesseractAvailable) {
        setOcrStatus({ state: "online", message: data.message });
      } else if (data.online) {
        setOcrStatus({ state: "offline", message: data.message });
      } else {
        setOcrStatus({ state: "offline", message: data.message });
      }
    } catch (err) {
      setOcrStatus({
        state: "offline",
        message: "Couldn't reach the backend to check OCR status.",
      });
    }
  }, []);

  useEffect(() => {
    if (mode === "upload") checkOcrStatus();
  }, [mode, checkOcrStatus]);

  async function handleQRScan(decodedText) {
    setError("");
    setResult(null);
    setLoading(true);
    try {
      const payload = JSON.parse(decodedText); // { certificateId, institutionId, hash }
      const { data } = await api.post("/verify/qr", payload);
      setResult(data);
    } catch (err) {
      if (err.response?.data?.status === "unregistered") {
        setResult(err.response.data);
      } else {
        setError(err.response?.data?.error || err.response?.data?.message || "Could not verify this QR code");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleUploadVerify(e) {
    e.preventDefault();
    if (!file) return;
    setError("");
    setResult(null);
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("certificateImage", file);
      const { data } = await api.post("/verify/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.error || "Verification failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container" style={{ maxWidth: 520 }}>
      <h2>Verify a Certificate</h2>

      <div className="tabs">
        <button
          className={`tab-btn ${mode === "qr" ? "active" : ""}`}
          onClick={() => { setMode("qr"); setResult(null); setError(""); }}
        >
          Scan QR
        </button>
        <button
          className={`tab-btn ${mode === "upload" ? "active" : ""}`}
          onClick={() => { setMode("upload"); setResult(null); setError(""); }}
        >
          Upload Image (no QR)
        </button>
      </div>

      <div className="card">
        {mode === "qr" ? (
          <QRScanner onScan={handleQRScan} />
        ) : (
          <>
            <AnimatePresence mode="wait">
              <motion.div
                key={ocrStatus.state}
                className={`ocr-status ${ocrStatus.state}`}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.2 }}
              >
                <span className="ocr-status-dot" />
                {ocrStatus.state === "checking" && "Checking OCR service…"}
                {ocrStatus.state === "online" && "OCR service is online"}
                {ocrStatus.state === "offline" && (ocrStatus.message || "OCR service is offline")}
                {ocrStatus.state === "offline" && (
                  <button type="button" className="ocr-status-retry" onClick={checkOcrStatus}>
                    Retry
                  </button>
                )}
              </motion.div>
            </AnimatePresence>

            <form onSubmit={handleUploadVerify}>
              <label>Certificate photo</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setFile(e.target.files[0])}
                required
              />
              <button
                className="btn"
                type="submit"
                disabled={loading || ocrStatus.state === "offline"}
                title={ocrStatus.state === "offline" ? "OCR service is offline -- fix that first" : ""}
              >
                {loading ? "Verifying..." : "Verify Certificate"}
              </button>
            </form>
          </>
        )}

        {loading && mode === "qr" && <p>Verifying...</p>}
        {error && <p style={{ color: "var(--coral)" }}>{error}</p>}
        <ResultCard result={result} />
      </div>
    </div>
  );
}
