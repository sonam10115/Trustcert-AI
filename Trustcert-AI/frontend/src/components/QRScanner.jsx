import { useEffect, useRef, useState, useId } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Html5Qrcode } from "html5-qrcode";

// Why the old version showed two scanners / two "Stop Scanning" buttons:
// Html5QrcodeScanner injects its own full UI (video + start/stop buttons)
// straight into the DOM. In React 18 StrictMode (dev), effects run
// mount -> cleanup -> mount again on the SAME component instance without
// the <div> ever leaving the page. Since scanner.clear() is async, the
// second effect's render() call could fire before the first instance had
// finished tearing itself out of that same <div>, so both UIs (and both
// camera streams) stacked on top of each other.
//
// Fix: use the lower-level Html5Qrcode API (no built-in UI at all -- we
// render our own single, animated viewport + one Cancel button), and
// serialize every start/stop through a promise chain stored in a ref so
// a second "start" can never run before the previous "stop" has actually
// finished, no matter how React schedules the effect.
export default function QRScanner({ onScan }) {
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const cameraContainerId = `qr-reader-${rawId}`;
  const uploadContainerId = `qr-upload-${rawId}`;

  const [mode, setMode] = useState("camera"); // "camera" | "upload"

  // ---- Camera mode state ----
  const html5QrRef = useRef(null);
  const opChainRef = useRef(Promise.resolve());
  const stoppedRef = useRef(false);
  const [status, setStatus] = useState("starting"); // starting | scanning | error
  const [errorMsg, setErrorMsg] = useState("");
  const [restartKey, setRestartKey] = useState(0);

  useEffect(() => {
    if (mode !== "camera") return; // switching away stops the previous run's camera (see cleanup below)

    stoppedRef.current = false;
    setStatus("starting");
    setErrorMsg("");

    // Queue this mount's "start" behind whatever the previous mount's
    // "stop" is still doing -- this is what makes double-invoke safe.
    opChainRef.current = opChainRef.current.then(async () => {
      if (stoppedRef.current) return;

      const qr = new Html5Qrcode(cameraContainerId, { verbose: false });
      html5QrRef.current = qr;

      try {
        await qr.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: 220 },
          (decodedText) => {
            if (stoppedRef.current) return;
            stoppedRef.current = true;
            stopCurrentScanner().finally(() => onScan(decodedText));
          },
          () => {
            // per-frame "no QR found yet" noise -- expected, ignore
          },
        );
        if (!stoppedRef.current) setStatus("scanning");
      } catch (err) {
        if (!stoppedRef.current) {
          setStatus("error");
          setErrorMsg(
            err?.message?.toLowerCase().includes("permission")
              ? "Camera permission was denied. Allow camera access and try again."
              : "Couldn't access the camera. Check permissions/device and try again.",
          );
        }
      }
    });

    function stopCurrentScanner() {
      const qr = html5QrRef.current;
      html5QrRef.current = null;
      if (!qr) return Promise.resolve();
      return qr
        .stop()
        .catch(() => {})
        .then(() => qr.clear())
        .catch(() => {});
    }

    return () => {
      stoppedRef.current = true;
      opChainRef.current = opChainRef.current.then(stopCurrentScanner);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey, mode]);

  // ---- Upload-from-folder mode state ----
  const uploadQrRef = useRef(null);
  const [uploadState, setUploadState] = useState("idle"); // idle | scanning | error
  const [uploadError, setUploadError] = useState("");
  const [previewName, setPreviewName] = useState("");

  async function handleFileSelected(e) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (!file) return;

    setUploadState("scanning");
    setUploadError("");
    setPreviewName(file.name);

    // A fresh instance per scan -- keeps this fully independent from
    // whatever the camera mode is doing, no shared state to race on.
    if (!uploadQrRef.current) {
      uploadQrRef.current = new Html5Qrcode(uploadContainerId, {
        verbose: false,
      });
    }

    try {
      const decodedText = await uploadQrRef.current.scanFile(
        file,
        /* showImage= */ true,
      );
      setUploadState("idle");
      onScan(decodedText);
    } catch (err) {
      setUploadState("error");
      setUploadError(
        "Couldn't find a QR code in that image. Try a clearer photo or a different file.",
      );
    }
  }

  useEffect(() => {
    // Release the upload instance's resources when the component goes away.
    return () => {
      try {
        Promise.resolve(uploadQrRef.current?.clear()).catch(() => {});
      } catch {
        // ignore cleanup errors if scanner wasn't initialized
      }
    };
  }, []);

  return (
    <div className="qr-scanner-wrap">
      <div className="tabs qr-mode-toggle">
        <button
          type="button"
          className={`tab-btn ${mode === "camera" ? "active" : ""}`}
          onClick={() => setMode("camera")}
        >
          Use Camera
        </button>
        <button
          type="button"
          className={`tab-btn ${mode === "upload" ? "active" : ""}`}
          onClick={() => setMode("upload")}
        >
          Upload QR Image
        </button>
      </div>

      {mode === "camera" ? (
        <>
          <div className="qr-scanner-viewport">
            <div id={cameraContainerId} className="qr-scanner-video-host" />

            {status === "scanning" && (
              <div className="qr-scanner-frame" aria-hidden="true">
                <span className="qr-corner qr-corner-tl" />
                <span className="qr-corner qr-corner-tr" />
                <span className="qr-corner qr-corner-bl" />
                <span className="qr-corner qr-corner-br" />
                <motion.div
                  className="qr-scan-line"
                  initial={{ top: "6%" }}
                  animate={{ top: ["6%", "94%", "6%"] }}
                  transition={{
                    duration: 2.2,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                />
              </div>
            )}

            <AnimatePresence>
              {status !== "scanning" && (
                <motion.div
                  className="qr-scanner-overlay"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  {status === "starting" && (
                    <>
                      <span className="btn-spinner" />
                      <p>Requesting camera access…</p>
                    </>
                  )}
                  {status === "error" && (
                    <>
                      <p className="qr-scanner-error">{errorMsg}</p>
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => setRestartKey((k) => k + 1)}
                      >
                        Try Again
                      </button>
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {status === "scanning" && (
            <p className="qr-scanner-hint">
              Point the camera at the certificate's QR code
            </p>
          )}
        </>
      ) : (
        <div className="qr-upload-panel">
          <div className="qr-scanner-viewport qr-upload-viewport">
            {/* html5-qrcode paints the chosen image into this div when showImage=true */}
            <div id={uploadContainerId} className="qr-upload-preview-host" />

            {uploadState === "idle" && !previewName && (
              <div className="qr-upload-placeholder">
                <svg
                  width="40"
                  height="40"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M12 16V4m0 0L7 9m5-5l5 5M5 20h14"
                    stroke="var(--text-muted)"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <p>Choose a QR code image from your device</p>
              </div>
            )}

            <AnimatePresence>
              {uploadState === "scanning" && (
                <motion.div
                  className="qr-scanner-overlay"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <span className="btn-spinner" />
                  <p>Reading QR code from image…</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <label className="btn btn-outline qr-upload-btn">
            {previewName
              ? "Choose a Different Image"
              : "Choose Image from Folder"}
            <input
              type="file"
              accept="image/*"
              onChange={handleFileSelected}
              style={{ display: "none" }}
            />
          </label>

          {previewName && uploadState !== "scanning" && (
            <p className="qr-scanner-hint">Selected: {previewName}</p>
          )}
          {uploadState === "error" && (
            <p className="qr-scanner-error-inline">{uploadError}</p>
          )}
        </div>
      )}
    </div>
  );
}
