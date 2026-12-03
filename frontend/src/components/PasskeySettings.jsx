import { useEffect, useState } from "react";
import api from "../api/client.js";
import {
  passkeysSupported,
  passkeyError,
  registerPasskey,
} from "../api/passkeys.js";

export default function PasskeySettings() {
  const [items, setItems] = useState([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function refresh() {
    try {
      setItems((await api.get("/auth/passkeys")).data.items);
    } catch (error) {
      setMessage(
        error.response?.data?.error || "Passkeys could not be loaded.",
      );
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  async function add(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await registerPasskey(name.trim());
      await refresh();
      setName("");
      setMessage(
        "Passkey registered. You can use your device unlock to sign in.",
      );
    } catch (error) {
      setMessage(passkeyError(error));
    } finally {
      setBusy(false);
    }
  }
  async function remove(id) {
    setBusy(true);
    setMessage("");
    try {
      await api.delete("/auth/passkeys/" + encodeURIComponent(id));
      await refresh();
      setMessage("Passkey removed.");
    } catch (error) {
      setMessage(
        error.response?.data?.error || "Could not remove this passkey.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <p>
        Use Windows Hello, fingerprint, face recognition, or your device screen
        lock. Your device chooses the supported verification method.
      </p>
      <p className="muted-note">
        Sign in again before adding or removing a passkey if your last sign-in
        was more than five minutes ago.
      </p>
      {window.GTADevice ? (
        <button
          className="secondary-btn"
          onClick={() => window.GTADevice.openPasskeySettings()}
        >
          Set up passkeys in the system browser
        </button>
      ) : passkeysSupported() ? (
        <form onSubmit={add}>
          <label>
            Passkey name
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              placeholder="e.g. My Windows laptop"
              required
            />
          </label>
          <button className="primary-btn" disabled={busy || !name.trim()}>
            Add a passkey
          </button>
        </form>
      ) : (
        <p>
          This browser does not support passkeys. Open GTA Intel in a supported
          browser over HTTPS.
        </p>
      )}
      <ul className="poc-stored-vehicles">
        {items.map((item) => (
          <li key={item.id}>
            <strong>{item.name}</strong>
            <small>
              Added {new Date(item.created_at).toLocaleDateString()}
            </small>
            <button
              className="secondary-btn"
              disabled={busy}
              onClick={() => remove(item.id)}
            >
              Remove {item.name}
            </button>
          </li>
        ))}
      </ul>
      {!items.length && <p>No passkeys registered for this address.</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
