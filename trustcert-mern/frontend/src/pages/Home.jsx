import { useEffect, useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import * as THREE from "three";
import certImage from "../assets/certificate-image.jpg";
import { icons } from "../components/FeatureIcons.jsx";
import { features } from "../data/feature.js";

// Intersection Observer Hook for scroll animations
function useScrollReveal() {
  const [visibleItems, setVisibleItems] = useState({});

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisibleItems((prev) => ({
              ...prev,
              [entry.target.id]: true,
            }));
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -100px 0px" },
    );

    const elements = document.querySelectorAll("[data-scroll-reveal]");
    elements.forEach((el) => observer.observe(el));

    return () => {
      elements.forEach((el) => observer.unobserve(el));
    };
  }, []);

  return visibleItems;
}

function HeroField() {
  const mountRef = useRef(null);

  useEffect(() => {
    const mount = mountRef.current;
    const width = mount.clientWidth;
    const height = mount.clientHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.z = 14;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);

    const green = new THREE.Color("#3fb083");
    const violet = new THREE.Color("#7a67b8");

    const group = new THREE.Group();
    const count = 46;
    const meshes = [];

    for (let i = 0; i < count; i++) {
      const size = 0.14 + Math.random() * 0.22;
      const geo = new THREE.OctahedronGeometry(size, 0);
      const color = Math.random() > 0.55 ? green : violet;
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.18 + Math.random() * 0.22,
        wireframe: Math.random() > 0.5,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 8,
      );
      mesh.userData = {
        spin: (Math.random() - 0.5) * 0.006,
        driftY: 0.15 + Math.random() * 0.25,
        phase: Math.random() * Math.PI * 2,
      };
      meshes.push(mesh);
      group.add(mesh);
    }
    scene.add(group);

    let mouseX = 0;
    let mouseY = 0;
    const onMove = (e) => {
      const rect = mount.getBoundingClientRect();
      mouseX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      mouseY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    mount.addEventListener("mousemove", onMove);

    let raf;
    const clock = new THREE.Clock();
    const animate = () => {
      const t = clock.getElapsedTime();
      meshes.forEach((m) => {
        m.rotation.x += m.userData.spin;
        m.rotation.y += m.userData.spin * 1.4;
        m.position.y +=
          Math.sin(t * m.userData.driftY + m.userData.phase) * 0.0009;
      });
      group.rotation.y += (mouseX * 0.25 - group.rotation.y) * 0.02;
      group.rotation.x += (mouseY * 0.12 - group.rotation.x) * 0.02;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    animate();

    const onResize = () => {
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      mount.removeEventListener("mousemove", onMove);
      meshes.forEach((m) => {
        m.geometry.dispose();
        m.material.dispose();
      });
      renderer.dispose();
      if (mount.contains(renderer.domElement))
        mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div
      ref={mountRef}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    />
  );
}

const steps = [
  {
    n: "01",
    title: "Institution issues",
    body: "College uploads roll no, name, marks, issue date in bulk. Each record gets a SHA-256 hash.",
  },
  {
    n: "02",
    title: "QR is generated",
    body: "A small QR image encodes the certificate ID, institution ID and hash — printed onto the college's own template.",
  },
  {
    n: "03",
    title: "Verifier scans or uploads",
    body: "Employer scans the QR, or uploads a photo if there's no QR to work with.",
  },
  {
    n: "04",
    title: "Result comes back",
    body: "Genuine or tampered, with a trust score and plain-language reasons — in seconds.",
  },
];

// ---------- Feature icons now come from ../components/FeatureIcons.jsx,
// and feature copy from ../data/features.js (shared with the /features page).

export default function Home() {
  const [scanning, setScanning] = useState(true);
  const visibleItems = useScrollReveal();
  const navigate = useNavigate();

  useEffect(() => {
    const id = setInterval(() => setScanning((s) => !s), 3600);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      style={{
        background: "#0a0a0c",
        color: "#eae7e0",
        fontFamily: "var(--font-body)",
        overflow: "hidden",
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Inter:wght@400;500&family=JetBrains+Mono:wght@400;500&display=swap');
        :root{ --font-display:'Fraunces', serif; --font-body:'Inter', sans-serif; --font-data:'JetBrains Mono', monospace; }

        @keyframes fadeInUp { from { opacity: 0; transform: translateY(30px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideInLeft { from { opacity: 0; transform: translateX(-30px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes scaleIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }

        [data-scroll-reveal] { opacity: 0; animation: fadeInUp 0.8s cubic-bezier(0.23, 1, 0.320, 1) forwards; }
        .hero-content { animation: slideInLeft 0.9s cubic-bezier(0.23, 1, 0.320, 1) 0.2s forwards; opacity: 0; }
        .hero-title { animation: fadeInUp 0.8s cubic-bezier(0.23, 1, 0.320, 1) 0.4s forwards; opacity: 0; }
        .hero-description { animation: fadeInUp 0.8s cubic-bezier(0.23, 1, 0.320, 1) 0.6s forwards; opacity: 0; }
        .hero-buttons { animation: fadeInUp 0.8s cubic-bezier(0.23, 1, 0.320, 1) 0.8s forwards; opacity: 0; }

        .step-card { animation: fadeInUp 0.6s cubic-bezier(0.23, 1, 0.320, 1) forwards; }
        .step-card:nth-child(1) { animation-delay: 0s; }
        .step-card:nth-child(2) { animation-delay: 0.15s; }
        .step-card:nth-child(3) { animation-delay: 0.3s; }
        .step-card:nth-child(4) { animation-delay: 0.45s; }

        .feature-card {
          animation: scaleIn 0.7s cubic-bezier(0.23, 1, 0.320, 1) forwards;
          opacity: 0;
          background: #111114;
          border: 1px solid rgba(234,231,224,0.1);
          border-radius: 14px;
          padding: 26px 24px;
          transition: transform .25s ease, border-color .25s ease, box-shadow .25s ease;
        }
        .feature-card:hover {
          transform: translateY(-4px);
          border-color: rgba(63,176,131,0.4);
          box-shadow: 0 18px 40px rgba(0,0,0,0.35);
        }
        .feature-card:nth-child(1) { animation-delay: 0.05s; }
        .feature-card:nth-child(2) { animation-delay: 0.15s; }
        .feature-card:nth-child(3) { animation-delay: 0.25s; }
        .feature-card:nth-child(4) { animation-delay: 0.35s; }
        .feature-card:nth-child(5) { animation-delay: 0.45s; }
        .feature-card:nth-child(6) { animation-delay: 0.55s; }

        .feature-icon-badge {
          width: 42px; height: 42px; border-radius: 10px;
          display: flex; align-items: center; justify-content: center;
          background: linear-gradient(135deg, rgba(63,176,131,0.16), rgba(122,103,184,0.16));
          color: #3fb083;
          border: 1px solid rgba(234,231,224,0.1);
          margin-bottom: 16px;
        }

        .stat-strip-item { animation: fadeInUp 0.7s cubic-bezier(0.23,1,0.320,1) forwards; opacity: 0; }
        .stat-strip-item:nth-child(1) { animation-delay: 0.05s; }
        .stat-strip-item:nth-child(2) { animation-delay: 0.15s; }
        .stat-strip-item:nth-child(3) { animation-delay: 0.25s; }

        .info-card {
          animation: fadeInUp 0.7s cubic-bezier(0.23, 1, 0.320, 1) forwards;
          opacity: 0;
        }
        .info-card:nth-child(1) { animation-delay: 0.1s; }
        .info-card:nth-child(2) { animation-delay: 0.3s; }

        .scan-line{ position:absolute; left:0; right:0; height:2px; background:linear-gradient(90deg, transparent, #3fb083, transparent); box-shadow:0 0 18px 2px rgba(63,176,131,0.7); animation: sweep 3.6s ease-in-out infinite; }
        @keyframes sweep{ 0%{ top:8%; opacity:0; } 8%{ opacity:1;} 92%{ opacity:1;} 100%{ top:92%; opacity:0; } }
        @media (prefers-reduced-motion: reduce){ .scan-line{ animation:none; display:none; } }
        .btn-primary{ transition: transform .15s ease, background .15s ease; }
        .btn-primary:hover{ transform: translateY(-1px); }
        .btn-secondary{ transition: transform .15s ease, border-color .15s ease, background .15s ease; }
        .btn-secondary:hover{ transform: translateY(-1px); border-color: rgba(63,176,131,0.6); background: rgba(63,176,131,0.08); }
        .btn-primary:focus-visible, .btn-secondary:focus-visible{ outline:2px solid #3fb083; outline-offset:2px; }

        .eyebrow-pill {
          display: inline-flex; align-items: center; gap: 8px;
          font-family: var(--font-data); font-size: 11.5px; letter-spacing: 0.1em;
          color: #3fb083; text-transform: uppercase;
        }
        .eyebrow-pill::before {
          content: ""; width: 6px; height: 6px; border-radius: 50%;
          background: #3fb083; box-shadow: 0 0 8px 1px rgba(63,176,131,0.8);
        }
      `}</style>

      {/* HERO */}
      <section
        style={{
          position: "relative",
          minHeight: "88vh",
          display: "flex",
          alignItems: "center",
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
            opacity: 0.55,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(180deg, rgba(10,10,12,0.55) 0%, rgba(10,10,12,0.7) 55%, #0a0a0c 100%)",
          }}
        />
        <HeroField />
        <div className="scan-line" aria-hidden="true" />

        <div
          style={{
            position: "relative",
            maxWidth: 1100,
            margin: "0 auto",
            padding: "0 32px",
            width: "100%",
          }}
          className="hero-content"
        >
          <div className="eyebrow-pill" style={{ marginBottom: 20 }}>
            CERTIFICATE AUTHENTICITY INFRASTRUCTURE
          </div>
          <h1
            style={{
              fontFamily: "var(--font-display)",
              fontWeight: 500,
              fontSize: "clamp(34px, 5.4vw, 62px)",
              lineHeight: 1.08,
              maxWidth: 780,
              margin: 0,
            }}
            className="hero-title"
          >
            Every certificate carries its own proof.
          </h1>
          <p
            style={{
              maxWidth: 560,
              fontSize: 17,
              lineHeight: 1.7,
              color: "#b7b3a9",
              marginTop: 22,
            }}
            className="hero-description"
          >
            A tamper-proof QR layer for colleges that don't have one, and an
            instant genuine-or-tampered check for anyone who receives a
            certificate — no new template, no manual calls to the registrar.
          </p>
          <div
            style={{
              display: "flex",
              gap: 14,
              marginTop: 34,
              flexWrap: "wrap",
            }}
            className="hero-buttons"
          >
            <button
              className="btn-primary"
              onClick={() => navigate("/register")}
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
              Issue certificates
            </button>
            <button
              className="btn-secondary"
              onClick={() => navigate("/verify")}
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
              Verify a certificate
            </button>
          </div>

          <div
            style={{
              display: "flex",
              gap: 40,
              flexWrap: "wrap",
              marginTop: 56,
              paddingTop: 28,
              borderTop: "1px solid rgba(234,231,224,0.12)",
              maxWidth: 640,
            }}
            className="hero-buttons"
          >
            {[
              ["256-bit", "Hash per record"],
              ["< 5s", "Avg. verification time"],
              ["0–100", "Explainable trust score"],
            ].map(([value, label]) => (
              <div key={label}>
                <div
                  style={{
                    fontFamily: "var(--font-data)",
                    fontSize: 22,
                    fontWeight: 600,
                    color: "#eae7e0",
                  }}
                >
                  {value}
                </div>
                <div style={{ fontSize: 12.5, color: "#8f8b81", marginTop: 4 }}>
                  {label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section
        style={{ maxWidth: 1100, margin: "0 auto", padding: "88px 32px" }}
        data-scroll-reveal
        id="how-it-works"
      >
        <h2
          style={{
            fontFamily: "var(--font-display)",
            fontWeight: 500,
            fontSize: 28,
            marginBottom: 8,
          }}
        >
          How a verification happens
        </h2>
        <p
          style={{
            color: "#8f8b81",
            fontSize: 15,
            marginBottom: 48,
            maxWidth: 520,
          }}
        >
          One record, one hash, two ways in — a fixed sequence from issuance to
          result.
        </p>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 28,
          }}
        >
          {steps.map((s) => (
            <div
              key={s.n}
              className="step-card"
              style={{
                borderTop: "1px solid rgba(234,231,224,0.15)",
                paddingTop: 18,
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-data)",
                  fontSize: 12,
                  color: "#7a67b8",
                  marginBottom: 10,
                }}
              >
                {s.n}
              </div>
              <div style={{ fontSize: 16, fontWeight: 500, marginBottom: 8 }}>
                {s.title}
              </div>
              <div style={{ fontSize: 14, lineHeight: 1.65, color: "#a19d93" }}>
                {s.body}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* TWO SIDES */}
      <section
        style={{ maxWidth: 1100, margin: "0 auto", padding: "0 32px 88px" }}
        data-scroll-reveal
        id="two-sides"
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
            gap: 24,
          }}
        >
          <div
            className="info-card"
            style={{
              background: "#111114",
              border: "1px solid rgba(234,231,224,0.1)",
              borderRadius: 12,
              padding: 28,
            }}
          >
            <div
              style={{
                fontSize: 13,
                color: "#3fb083",
                fontFamily: "var(--font-data)",
                marginBottom: 12,
              }}
            >
              FOR INSTITUTIONS
            </div>
            <div style={{ fontSize: 19, fontWeight: 500, marginBottom: 10 }}>
              Keep your certificate, add proof to it
            </div>
            <p style={{ fontSize: 14.5, lineHeight: 1.7, color: "#a19d93" }}>
              Upload your student data once. Get back a QR image per certificate
              — print it onto the template you already use. Nothing about your
              existing design changes.
            </p>
          </div>
          <div
            className="info-card"
            style={{
              background: "#111114",
              border: "1px solid rgba(234,231,224,0.1)",
              borderRadius: 12,
              padding: 28,
            }}
          >
            <div
              style={{
                fontSize: 13,
                color: "#7a67b8",
                fontFamily: "var(--font-data)",
                marginBottom: 12,
              }}
            >
              FOR VERIFIERS
            </div>
            <div style={{ fontSize: 19, fontWeight: 500, marginBottom: 10 }}>
              Scan it, or just upload a photo
            </div>
            <p style={{ fontSize: 14.5, lineHeight: 1.7, color: "#a19d93" }}>
              No QR on hand? Upload a photo of the certificate instead. Either
              way, you get genuine or tampered, with reasons you can act on.
            </p>
          </div>
        </div>
      </section>

      {/* FEATURES — structured like a modern SaaS feature grid:
          eyebrow -> heading -> subheading -> icon card grid */}
      <section
        style={{ maxWidth: 1100, margin: "0 auto", padding: "0 32px 110px" }}
        data-scroll-reveal
        id="features"
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 24,
            flexWrap: "wrap",
            marginBottom: 48,
          }}
        >
          <div style={{ maxWidth: 620 }}>
            <div className="eyebrow-pill" style={{ marginBottom: 14 }}>
              FEATURES
            </div>
            <h2
              style={{
                fontFamily: "var(--font-display)",
                fontWeight: 500,
                fontSize: 30,
                lineHeight: 1.2,
                margin: 0,
              }}
            >
              Built for trust, verified by AI
            </h2>
            <p
              style={{
                color: "#8f8b81",
                fontSize: 15,
                lineHeight: 1.7,
                marginTop: 14,
              }}
            >
              Every certificate is hashed, scanned and scored — so genuine and
              tampered are never a guess.
            </p>
          </div>
          <Link
            to="/features"
            style={{
              fontFamily: "var(--font-data)",
              fontSize: 13,
              color: "#3fb083",
              textDecoration: "none",
              whiteSpace: "nowrap",
              borderBottom: "1px solid rgba(63,176,131,0.4)",
              paddingBottom: 2,
            }}
          >
            View all features →
          </Link>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 22,
          }}
        >
          {features.slice(0, 6).map((f) => (
            <div key={f.title} className="feature-card">
              <div className="feature-icon-badge">{icons[f.icon]}</div>
              <div style={{ fontSize: 16.5, fontWeight: 500, marginBottom: 8 }}>
                {f.title}
              </div>
              <div style={{ fontSize: 14, lineHeight: 1.65, color: "#a19d93" }}>
                {f.body}
              </div>
            </div>
          ))}
        </div>
      </section>

      <footer
        style={{
          borderTop: "1px solid rgba(234,231,224,0.1)",
          padding: "24px 32px",
          fontSize: 12,
          color: "#6f6c64",
          textAlign: "center",
        }}
        data-scroll-reveal
        id="footer"
      >
        Built for Tier-2 and Tier-3 institutions — no template changes, no new
        workflow to learn.
      </footer>
    </div>
  );
}
