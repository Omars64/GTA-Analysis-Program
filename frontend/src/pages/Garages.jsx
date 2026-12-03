import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client.js";
import GarageManager, { GarageContents } from "../poc/GarageManager.jsx";
import PageTitle from "../components/PageTitle.jsx";

export default function Garages() {
  const [garages, setGarages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [openId, setOpenId] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    api
      .get("/garages", { signal: controller.signal })
      .then(({ data }) => setGarages(data.garages))
      .catch((error) => {
        if (!controller.signal.aborted)
          setError(
            error.response?.data?.error || "Garages could not be loaded.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);
  async function saveAssignment(payload) {
    const { data } = await api.post("/garages/vehicles", payload);
    setGarages(data.garages);
  }
  return (
    <div className="dashboard-stack">
      <Link className="poc-back" to="/vehicles">
        ← Vehicle directory
      </Link>
      <PageTitle
        title="My garages"
        purpose="Select a manufacturer, model family, and submodel. Type a garage name to add a stored vehicle. Open a garage to see its vehicles. Assignments are saved securely and available across your signed-in devices."
      />
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="notice-banner" role="status">
          {message}
        </p>
      )}
      {loading ? (
        <p role="status">Loading garages…</p>
      ) : (
        !error && (
          <GarageManager
            garages={garages}
            setGarages={setGarages}
            saveAssignment={saveAssignment}
            notify={setMessage}
            openGarage={setOpenId}
          />
        )
      )}
      {openId && (
        <GaragePopup
          garage={garages.find((garage) => garage.id === openId)}
          onClose={() => setOpenId(null)}
        />
      )}
    </div>
  );
}

function GaragePopup({ garage, onClose }) {
  const dialog = useRef(null);
  useEffect(() => {
    const trigger = document.activeElement;
    dialog.current.showModal();
    return () => trigger?.focus();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="vehicle-dialog review-dialog"
      aria-labelledby="garage-popup-title"
      onClose={onClose}
    >
      <div className="vehicle-dialog-heading">
        <h2 id="garage-popup-title">{garage?.name || "Garage"}</h2>
        <button
          autoFocus
          aria-label="Close garage"
          onClick={() => dialog.current.close()}
        >
          ×
        </button>
      </div>
      <GarageContents garage={garage} />
    </dialog>
  );
}
