import { Routes, Route, Link, Navigate, useNavigate, useLocation } from "react-router-dom";
import Login from "./pages/Login.jsx";
import InstitutionRegister from "./pages/InstitutionRegister.jsx";
import InstitutionDashboard from "./pages/InstitutionDashboard.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import VerifyPage from "./pages/VerifyPage.jsx";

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

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <nav className="navbar">
      <strong>TrustCert AI</strong>
      <div>
        <Link to="/verify">Verify a Certificate</Link>
        {isLoggedIn && role === "institution" && <Link to="/dashboard">Dashboard</Link>}
        {isLoggedIn && role === "admin" && <Link to="/admin">Admin Console</Link>}
        {!isLoggedIn && <Link to="/register">Register Institution</Link>}
        {!isLoggedIn ? (
          <Link to="/login" className={location.pathname === "/login" ? "active-link" : ""}>
            Login
          </Link>
        ) : (
          <a href="#logout" onClick={(e) => { e.preventDefault(); handleLogout(); }}>
            Logout
          </a>
        )}
      </div>
    </nav>
  );
}

export default function App() {
  return (
    <div className="app-shell">
      <Navbar />

      <Routes>
        <Route path="/" element={<Navigate to="/verify" replace />} />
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
