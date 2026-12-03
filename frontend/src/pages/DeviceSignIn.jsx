import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../api/client.js";
export default function DeviceSignIn() {
  const [params] = useSearchParams();
  const ticket = params.get("request") || "";
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [approved, setApproved] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    api
      .get("/auth/device/" + encodeURIComponent(ticket), {
        signal: controller.signal,
      })
      .then(({ data }) => setCode(data.code))
      .catch((error) => {
        if (!controller.signal.aborted)
          setMessage(
            error.response?.data?.error ||
              "This sign-in request is unavailable.",
          );
      });
    return () => controller.abort();
  }, [ticket]);
  async function approve() {
    setBusy(true);
    try {
      await api.post(
        "/auth/device/" + encodeURIComponent(ticket) + "/approve",
        { code },
      );
      setApproved(true);
    } catch (error) {
      setMessage(error.response?.data?.error || "Unable to approve sign-in.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="poc-app">
      <section className="poc-signin poc-panel">
        <img src="/icons/gta-intel-192.png" alt="GTA Intel" />
        <h1>
          {approved
            ? "Android sign-in approved"
            : "Sign in to GTA Intel on Android"}
        </h1>
        {approved ? (
          <>
            <p>Return to the GTA Intel app to continue.</p>
            <a className="poc-primary" href="gtaintel://auth/return">
              Return to GTA Intel
            </a>
          </>
        ) : (
          <>
            <p>
              Check that this code matches the one shown in your Android app.
            </p>
            <strong className="device-code">{code || "Loading…"}</strong>
            <button
              className="poc-primary"
              disabled={!code || busy}
              onClick={approve}
            >
              Approve this Android sign-in
            </button>
          </>
        )}
        {message && <p role="alert">{message}</p>}
      </section>
    </main>
  );
}
