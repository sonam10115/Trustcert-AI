import { useEffect, useState } from "react";
import {
  Routes,
  Route,
  Link,
  Navigate,
  useNavigate,
  useLocation,
} from "react-router-dom";
import Home from "./pages/Home.jsx";
import Features from "./pages/Features.jsx";
import Login from "./pages/Login.jsx";
import InstitutionRegister from "./pages/InstitutionRegister.jsx";
import InstitutionDashboard from "./pages/InstitutionDashboard.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import VerifyPage from "./pages/VerifyPage.jsx";
import Logo from "./components/Logo.jsx";

function getSession() {
  const token = localStorage.getItem("trustcert_token");
  const role = localStorage.getItem("trustcert_role");
  return { isLoggedIn: Boolean(token), role };
}

function logout() {
  localStorage.removeItem("trustcert_token");
  localStorage.removeItem("trustcert_institution");
  localStorage.removeItem("trustcert_role");
}

// RBAC gate: pass an allow-list of roles. Logged-out users go to /login,
// logged-in users with the wrong role get bounced to a page they *can* see
// instead of a dead end.
function RequireRole({ roles, children }) {
  const { isLoggedIn, role } = getSession();
  if (!isLoggedIn) return <Navigate to="/login" replace />;
  if (!roles.includes(role)) {
    return <Navigate to={role === "admin" ? "/admin" : "/dashboard"} replace />;
  }
  return children;
}

function Navbar() {
  const { isLoggedIn, role } = getSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the mobile menu on every route change.
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  function handleLogout() {
    logout();
    setMenuOpen(false);
    navigate("/login");
  }

  const isActive = (path) => location.pathname === path;

  const navLinks = (
    <>
      <Link
        to="/features"
        className={isActive("/features") ? "active-link" : ""}
      >
        Features
      </Link>
      <Link to="/verify" className={isActive("/verify") ? "active-link" : ""}>
        Verify a Certificate
      </Link>
      {isLoggedIn && role === "institution" && (
        <Link
          to="/dashboard"
          className={isActive("/dashboard") ? "active-link" : ""}
        >
          Dashboard
        </Link>
      )}
      {isLoggedIn && role === "admin" && (
        <Link to="/admin" className={isActive("/admin") ? "active-link" : ""}>
          Admin Console
        </Link>
      )}
      {!isLoggedIn && (
        <Link
          to="/register"
          className={isActive("/register") ? "active-link" : ""}
        >
          Register Institution
        </Link>
      )}
      {!isLoggedIn ? (
        <Link
          to="/login"
          className={`navbar-cta ${isActive("/login") ? "active-link" : ""}`}
        >
          Login
        </Link>
      ) : (
        <a
          href="#logout"
          className="navbar-cta"
          onClick={(e) => {
            e.preventDefault();
            handleLogout();
          }}
        >
          Logout
        </a>
      )}
    </>
  );

  return (
    <nav className={`navbar ${scrolled ? "navbar-scrolled" : ""}`}>
      <Link to="/" className="navbar-brand" onClick={() => setMenuOpen(false)}>
        <Logo size={28} />
      </Link>

      <div className="navbar-links">{navLinks}</div>

      <button
        type="button"
        className={`navbar-toggle ${menuOpen ? "is-open" : ""}`}
        aria-label="Toggle navigation menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((v) => !v)}
      >
        <span />
        <span />
        <span />
      </button>

      {menuOpen && <div className="navbar-mobile-menu">{navLinks}</div>}
    </nav>
  );
}

export default function App() {
  return (
    <div className="app-shell">
      <Navbar />

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/features" element={<Features />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<InstitutionRegister />} />
        <Route
          path="/dashboard"
          element={
            <RequireRole roles={["institution"]}>
              <InstitutionDashboard />
            </RequireRole>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireRole roles={["admin"]}>
              <AdminDashboard />
            </RequireRole>
          }
        />
        <Route path="/verify" element={<VerifyPage />} />
      </Routes>
    </div>
  );
}
