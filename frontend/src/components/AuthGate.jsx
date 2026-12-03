import { createContext, useCallback, useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import api from "../api/client.js";
import {
  passkeysSupported,
  passkeyError,
  signInWithPasskey,
} from "../api/passkeys.js";

export const AuthContext = createContext(null);
function resetScanSession() {
  try {
    sessionStorage.removeItem("gta.session-run");
    localStorage.removeItem("gta.last-run.v1");
  } catch {
    /* Storage can be disabled. */
  }
}

export default function AuthGate({ children }) {
  const [session, setSession] = useState(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  const [deviceTicket, setDeviceTicket] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();
  const intended = location.state?.from;
  const target =
    typeof intended === "string" &&
    /^\/(workspace|scan|history|settings|vehicles|garages|hub|device-sign-in)(?:[?#]|$)/.test(
      intended,
    )
      ? intended
      : "/workspace";
  function completeSignIn(data) {
    resetScanSession();
    setDeviceTicket(null);
    navigate(target, { replace: true });
    setSession(data);
    setPassword("");
    setVisible(false);
  }
  useEffect(() => {
    if (!deviceTicket) return;
    let stopped = false,
      timer;
    const deadline = Date.now() + deviceTicket.expires_in * 1000;
    async function poll() {
      if (stopped) return;
      if (Date.now() > deadline) {
        setDeviceTicket(null);
        setError("Android sign-in expired. Try again.");
        return;
      }
      try {
        const { data } = await api.post("/auth/device/claim", {
          id: deviceTicket.id,
          secret: deviceTicket.secret,
        });
        if (data.authenticated) {
          if (!stopped) completeSignIn(data);
          return;
        }
      } catch (error) {
        if (error.response?.status === 400 || error.response?.status === 403) {
          if (!stopped) {
            setDeviceTicket(null);
            setError(error.response.data.error);
          }
          return;
        }
      }
      if (!stopped) timer = setTimeout(poll, 2000);
    }
    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [deviceTicket]);
  async function passkeySignIn() {
    setBusy(true);
    setError("");
    try {
      if (window.GTADevice) {
        const { data } = await api.post("/auth/device/start", {});
        setDeviceTicket(data);
        window.GTADevice.openPasskeyBrowser(data.id);
      } else completeSignIn(await signInWithPasskey());
    } catch (error) {
      setError(passkeyError(error));
    } finally {
      setBusy(false);
    }
  }
  const check = useCallback(async () => {
    setError("");
    try {
      setSession((await api.get("/session")).data);
    } catch (e) {
      setError(
        e.response?.data?.error ||
          "Cannot reach the service. Check the connection and retry.",
      );
    }
  }, []);
  useEffect(() => {
    check();
    const expired = () => {
      resetScanSession();
      setSession({ authenticated: false, required: true });
      setPassword("");
      setVisible(false);
    };
    window.addEventListener("session-expired", expired);
    return () => window.removeEventListener("session-expired", expired);
  }, [check]);
  async function signIn(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/session", { password });
      completeSignIn(data);
    } catch (e) {
      setError(e.response?.data?.error || "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }
  async function signOut() {
    setBusy(true);
    setError("");
    try {
      await api.delete("/session");
      resetScanSession();
      navigate("/", { replace: true });
      setSession({ authenticated: false, required: true });
      setVisible(false);
    } catch {
      setError("Unable to sign out. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  if (session?.authenticated) {
    if (!children) return <Navigate to={target} replace />;
    return (
      <AuthContext.Provider value={{ signOut, busy, error }}>
        {children}
      </AuthContext.Provider>
    );
  }
  if (children && session && !error)
    return (
      <Navigate
        to="/sign-in"
        state={{ from: location.pathname + location.search + location.hash }}
        replace
      />
    );
  return (
    <main className="auth-shell app-shell review-auth">
      <section className="auth-card glass-panel">
        <Link to="/" className="back-link">
          ← Back to home
        </Link>
        <img
          className="signin-logo"
          src="/icons/gta-intel-192.png"
          alt="GTA Intel"
          width="88"
          height="88"
        />
        <h1>GTA Intelligence</h1>
        {session ? (
          <form onSubmit={signIn}>
            <p>Sign in to run scans and access your reports.</p>
            <label htmlFor="app-password">Password</label>
            <div className="password-field">
              <input
                id="app-password"
                type={visible ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                aria-label={visible ? "Hide password" : "Show password"}
                aria-pressed={visible}
                onClick={() => setVisible((v) => !v)}
              >
                {visible ? "Hide" : "Show"}
              </button>
            </div>
            <button className="primary-btn" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
        ) : (
          <p role="status">
            {error ? "Service unavailable." : "Connecting to GTA Intelligence…"}
          </p>
        )}
        {session && (passkeysSupported() || window.GTADevice) && (
          <button
            className="secondary-btn passkey-signin"
            disabled={busy || Boolean(deviceTicket)}
            onClick={passkeySignIn}
          >
            {busy ? "Opening device verification…" : "Sign in with a passkey"}
          </button>
        )}
        {deviceTicket && (
          <section className="notice-banner">
            <p>Complete sign-in in the system browser and check this code.</p>
            <strong className="device-code">{deviceTicket.code}</strong>
            <button onClick={() => setDeviceTicket(null)}>
              Cancel device sign-in
            </button>
          </section>
        )}
        {error && (
          <div className="error-banner" role="alert">
            {error}
          </div>
        )}
        {!session && error && (
          <button className="primary-btn" onClick={check}>
            RETRY CONNECTION
          </button>
        )}
      </section>
    </main>
  );
}
