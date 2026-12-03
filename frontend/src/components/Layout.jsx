import { Link, NavLink, useLocation } from "react-router-dom";
import { useContext, useEffect, useRef } from "react";
import { AuthContext } from "./AuthGate.jsx";
const links = [
  ["/workspace", "Overview", "⌂"],
  ["/history", "Reports", "▤"],
  ["/vehicles", "Vehicles", "◇"],
  ["/hub", "My plan", "✓"],
  ["/settings", "Settings", "⚙"],
];
export default function Layout({ children }) {
  const auth = useContext(AuthContext);
  const location = useLocation();
  const main = useRef(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [location.pathname, location.search]);
  function current(path) {
    if (path === "/vehicles" && location.pathname === "/garages") return "page";
    if (
      path === "/history" &&
      (location.pathname === "/scan" || location.search.includes("snapshot="))
    )
      return "page";
    return location.pathname === path && !location.search.includes("snapshot=")
      ? "page"
      : undefined;
  }
  const navigation = links.map(([path, name, icon]) => (
    <Link key={path} to={path} aria-current={current(path)}>
      <span aria-hidden="true">{icon}</span>
      {name}
    </Link>
  ));
  return (
    <div className="poc-app production-workspace review-workspace">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="poc-topbar">
        <Link to="/workspace" className="poc-brand">
          <img src="/icons/gta-intel-192.png" alt="" />
          GTA Intel
        </Link>
        <span className="poc-top-label">GTA ONLINE INTELLIGENCE</span>
        <div>
          <NavLink to="/settings">Settings</NavLink>
          <button onClick={auth?.signOut} disabled={auth?.busy}>
            {auth?.busy ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </header>
      <aside className="poc-sidebar">
        <nav aria-label="Main navigation">{navigation}</nav>
        <div className="poc-side-note">
          GTA Intel
          <br />
          <small>Weekly analysis and intelligence</small>
        </div>
      </aside>
      <main ref={main} tabIndex="-1" className="poc-main" id="main-content">
        {auth?.error && (
          <p className="error-banner" role="alert">
            {auth.error}
          </p>
        )}
        {children}
        <footer className="poc-page-footer">
          End of page<span>GTA Intel · by Omar Solanki</span>
        </footer>
      </main>
      <nav className="poc-bottom-nav" aria-label="Mobile navigation">
        {navigation}
      </nav>
    </div>
  );
}
