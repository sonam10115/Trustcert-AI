import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import certImage from "../assets/certificate-image.jpg";
import { icons } from "../components/FeatureIcons.jsx";
import { features } from "../data/feature.js";

function useScrollReveal() {
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -80px 0px" },
    );
    const elements = document.querySelectorAll("[data-scroll-reveal]");
    elements.forEach((el) => observer.observe(el));
    return () => elements.forEach((el) => observer.unobserve(el));
  }, []);
}

const capabilities = [
  ["256-bit", "Hash per record"],
  ["2 paths", "QR scan or photo upload"],
  ["0–100", "Explainable trust score"],
  ["RBAC", "Institution & admin roles"],
];

export default function Features() {
  useScrollReveal();
  const navigate = useNavigate();
  const [activeIndex, setActiveIndex] = useState(null);

  return (
    <div
      style={{
        background: "#0a0a0c",
        color: "#eae7e0",
        fontFamily: "var(--font-body)",
      }}
    >
      <style>{`
        @keyframes featFadeUp { from { opacity: 0; transform: translateY(26px); } to { opacity: 1; transform: translateY(0); } }
        [data-scroll-reveal] { opacity: 0; }
        [data-scroll-reveal].is-visible { animation: featFadeUp 0.7s cubic-bezier(0.23,1,0.32,1) forwards; }

        .feat-page-card {
          background: #111114;
          border: 1px solid rgba(234,231,224,0.1);
          border-radius: 14px;
          padding: 26px 24px;
          cursor: pointer;
          transition: transform .25s ease, border-color .25s ease, box-shadow .25s ease, background .25s ease;
        }
        .feat-page-card:hover, .feat-page-card.is-open {
          transform: translateY(-4px);
          border-color: rgba(63,176,131,0.4);
          box-shadow: 0 18px 40px rgba(0,0,0,0.35);
          background: #131317;
        }
        .feat-page-icon-badge {
          width: 42px; height: 42px; border-radius: 10px;
          display: flex; align-items: center; justify-content: center;
          background: linear-gradient(135deg, rgba(63,176,131,0.16), rgba(122,103,184,0.16));
          color: #3fb083;
          border: 1px solid rgba(234,231,224,0.1);
          margin-bottom: 16px;
        }
        .feat-detail {
          overflow: hidden;
          max-height: 0;
          opacity: 0;
          transition: max-height .3s ease, opacity .25s ease, margin-top .25s ease;
        }
        .feat-detail.is-open {
          max-height: 220px;
          opacity: 1;
          margin-top: 12px;
        }
        .feat-eyebrow {
          display: inline-flex; align-items: center; gap: 8px;
          font-family: var(--font-data, monospace); font-size: 11.5px; letter-spacing: 0.1em;
          color: #3fb083; text-transform: uppercase;
        }
        .feat-eyebrow::before {
          content: ""; width: 6px; height: 6px; border-radius: 50%;
          background: #3fb083; box-shadow: 0 0 8px 1px rgba(63,176,131,0.8);
        }
        .feat-cap-item { text-align: center; }
        @media (max-width: 620px) {
          .feat-cap-strip { grid-template-columns: repeat(2, 1fr) !important; }
        }
      `}</style>

      {/* HEADER BAND */}
      <section
        style={{
          position: "relative",
          padding: "100px 32px 70px",
          overflow: "hidden",
        }}
      >
        <img
          src={certImage}
          alt=""
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            opacity: 0.18,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(10,10,12,0.75) 0%, rgba(10,10,12,0.92) 70%, #0a0a0c 100%)",
          }}
        />
        <div style={{ position: "relative", maxWidth: 1100, margin: "0 auto" }}>
          <div
            className="feat-eyebrow"
            style={{ marginBottom: 18 }}
            data-scroll-reveal
            id="feat-eyebrow"
          >
            FEATURES
          </div>
          <h1
            data-scroll-reveal
            id="feat-title"
            style={{
              fontFamily: "var(--font-display)",
              fontWeight: 500,
              fontSize: "clamp(30px, 4.6vw, 48px)",
              lineHeight: 1.12,
              maxWidth: 720,
              margin: 0,
              animationDelay: "0.1s",
            }}
          >
            Everything that makes a certificate provable
          </h1>
          <p
            data-scroll-reveal
            id="feat-sub"
            style={{
              maxWidth: 580,
              fontSize: 16.5,
              lineHeight: 1.75,
              color: "#b7b3a9",
              marginTop: 20,
              animationDelay: "0.2s",
            }}
          >
            Hashing, OCR, QR issuance, trust scoring and role-based access —
            each piece is small and specific on purpose, so the whole system
            stays explainable instead of a black box.
          </p>

          <div
            className="feat-cap-strip"
            data-scroll-reveal
            id="feat-caps"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, auto)",
              gap: 36,
              marginTop: 44,
              paddingTop: 26,
              borderTop: "1px solid rgba(234,231,224,0.12)",
              maxWidth: 640,
              animationDelay: "0.3s",
            }}
          >
            {capabilities.map(([value, label]) => (
              <div key={label} className="feat-cap-item">
                <div
                  style={{
                    fontFamily: "var(--font-data)",
                    fontSize: 19,
                    fontWeight: 600,
                    color: "#eae7e0",
                  }}
                >
                  {value}
                </div>
                <div style={{ fontSize: 11.5, color: "#8f8b81", marginTop: 4 }}>
                  {label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURE GRID */}
      <section
        style={{ maxWidth: 1100, margin: "0 auto", padding: "10px 32px 90px" }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: 22,
          }}
        >
          {features.map((f, i) => {
            const isOpen = activeIndex === i;
            return (
              <div
                key={f.title}
                data-scroll-reveal
                id={`feat-card-${i}`}
                className={`feat-page-card ${isOpen ? "is-open" : ""}`}
                style={{ animationDelay: `${0.05 * (i % 4)}s` }}
                onClick={() => setActiveIndex(isOpen ? null : i)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setActiveIndex(isOpen ? null : i);
                  }
                }}
              >
                <div className="feat-page-icon-badge">{icons[f.icon]}</div>
                <div
                  style={{ fontSize: 16.5, fontWeight: 500, marginBottom: 8 }}
                >
                  {f.title}
                </div>
                <div
                  style={{ fontSize: 14, lineHeight: 1.65, color: "#a19d93" }}
                >
                  {f.body}
                </div>
                <div className={`feat-detail ${isOpen ? "is-open" : ""}`}>
                  <div
                    style={{
                      fontSize: 13.5,
                      lineHeight: 1.7,
                      color: "#8f8b81",
                      borderTop: "1px solid rgba(234,231,224,0.1)",
                      paddingTop: 12,
                    }}
                  >
                    {f.detail}
                  </div>
                </div>
                <div
                  style={{
                    marginTop: 14,
                    fontSize: 12,
                    fontFamily: "var(--font-data)",
                    color: "#3fb083",
                  }}
                >
                  {isOpen ? "− Less detail" : "+ More detail"}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* CTA */}
      <section
        data-scroll-reveal
        id="feat-cta"
        style={{
          maxWidth: 1100,
          margin: "0 auto",
          padding: "0 32px 100px",
          textAlign: "center",
        }}
      >
        <div
          style={{
            border: "1px solid rgba(234,231,224,0.1)",
            borderRadius: 16,
            padding: "48px 32px",
            background:
              "radial-gradient(circle at 30% 20%, rgba(63,176,131,0.1), transparent 55%), radial-gradient(circle at 75% 80%, rgba(122,103,184,0.12), transparent 55%), #111114",
          }}
        >
          <h2
            style={{
              fontFamily: "var(--font-display)",
              fontWeight: 500,
              fontSize: 26,
              margin: "0 0 12px",
            }}
          >
            Try it on a real certificate
          </h2>
          <p
            style={{
              color: "#a19d93",
              fontSize: 14.5,
              maxWidth: 460,
              margin: "0 auto 28px",
            }}
          >
            No login required to verify — scan a QR or upload a photo and see
            the trust score for yourself.
          </p>
          <div
            style={{
              display: "flex",
              gap: 14,
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <button
              onClick={() => navigate("/verify")}
              style={{
                background: "#3fb083",
                color: "#0a0a0c",
                border: "none",
                padding: "13px 24px",
                borderRadius: 8,
                fontSize: 15,
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Verify a certificate
            </button>
            <button
              onClick={() => navigate("/register")}
              style={{
                background: "transparent",
                color: "#eae7e0",
                border: "1px solid rgba(234,231,224,0.3)",
                padding: "13px 24px",
                borderRadius: 8,
                fontSize: 15,
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Issue certificates
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
