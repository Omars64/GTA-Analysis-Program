import { useRef, useState } from "react";
import catalog from "../data/vehicle-catalog.json";

const knownFamilies = ["Banshee", "Comet", "Dominator", "Sultan", "Elegy"];
const catalogById = new Map(catalog.map((row) => [row[0], row]));
const garageVehicles = catalog.map(([id, name, manufacturer, type, seats]) => {
  const base = catalogById.get(id.replace(/\d+$/, ""));
  const family =
    knownFamilies.find((candidate) => name.includes(candidate)) ||
    (base?.[2] === manufacturer ? base[1] : name);
  return {
    id,
    name,
    brand: manufacturer || "Unbranded",
    type,
    seats,
    family,
  };
});
const manufacturers = [
  ...new Set(garageVehicles.map((vehicle) => vehicle.brand)),
].sort();
const normalizeGarage = (name) =>
  name.trim().replace(/\s+/g, " ").toLocaleLowerCase();
const pageSize = 5;

export default function GarageManager({
  garages,
  setGarages,
  openGarage,
  notify,
  saveAssignment,
}) {
  const [manufacturer, setManufacturer] = useState("");
  const [model, setModel] = useState("");
  const [submodel, setSubmodel] = useState("");
  const [garageName, setGarageName] = useState("");
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const pending = useRef(null);
  const models = [
    ...new Set(
      garageVehicles
        .filter((vehicle) => vehicle.brand === manufacturer)
        .map((vehicle) => vehicle.family),
    ),
  ].sort();
  const submodels = garageVehicles.filter(
    (vehicle) => vehicle.brand === manufacturer && vehicle.family === model,
  );
  const selected = submodels.find((vehicle) => vehicle.id === submodel);
  const pages = Math.max(1, Math.ceil(garages.length / pageSize));

  async function saveVehicle(event) {
    event.preventDefault();
    const name = garageName.trim().replace(/\s+/g, " ");
    if (!selected || !name) {
      setError("Select a model and submodel, then enter a garage name.");
      return;
    }
    if (busy) return;
    const signature = selected.id + "|" + normalizeGarage(name);
    if (pending.current?.signature !== signature)
      pending.current = { signature, requestId: crypto.randomUUID() };
    if (saveAssignment) {
      setBusy(true);
      setError("");
      try {
        await saveAssignment({
          garageName: name,
          modelId: selected.id,
          requestId: pending.current.requestId,
        });
        pending.current = null;
        setSubmodel("");
        notify(`${selected.name} added to ${name}.`);
      } catch (error) {
        setError(
          error.response?.data?.error ||
            "Could not save the assignment. Retry checks the same request.",
        );
      } finally {
        setBusy(false);
      }
      return;
    }
    const entry = { ...selected, instanceId: crypto.randomUUID() };
    setGarages((previous) => {
      const existing = previous.find(
        (garage) => normalizeGarage(garage.name) === normalizeGarage(name),
      );
      if (existing)
        return previous.map((garage) =>
          garage.id === existing.id
            ? { ...garage, vehicles: [...garage.vehicles, entry] }
            : garage,
        );
      return [
        ...previous,
        { id: crypto.randomUUID(), name, vehicles: [entry] },
      ];
    });
    setPage(1);
    setError("");
    notify(`${selected.name} added to ${name}.`);
  }

  return (
    <>
      <section className="poc-panel">
        <h2>Add a vehicle to a garage</h2>
        <p>Choose the model and its variant, then name where you keep it.</p>
        <form onSubmit={saveVehicle} className="poc-garage-form">
          <label>
            Manufacturer
            <select
              required
              disabled={busy}
              value={manufacturer}
              onChange={(event) => {
                setManufacturer(event.target.value);
                setModel("");
                setSubmodel("");
                setError("");
              }}
            >
              <option value="">Choose manufacturer</option>
              {manufacturers.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            Model
            <select
              required
              disabled={!manufacturer || busy}
              value={model}
              onChange={(event) => {
                setModel(event.target.value);
                setSubmodel("");
                setError("");
              }}
            >
              <option value="">
                {manufacturer ? "Choose model" : "Select a manufacturer first"}
              </option>
              {models.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            Submodel / variant
            <select
              required
              disabled={!model || busy}
              value={submodel}
              onChange={(event) => setSubmodel(event.target.value)}
            >
              <option value="">
                {model ? "Choose submodel" : "Select a model first"}
              </option>
              {submodels.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicle.name}
                  {submodels.filter(
                    (candidate) => candidate.name === vehicle.name,
                  ).length > 1
                    ? ` · ${vehicle.id}`
                    : ""}
                </option>
              ))}
            </select>
          </label>
          <label>
            Garage name
            <input
              required
              disabled={busy}
              maxLength={80}
              list="poc-garage-names"
              value={garageName}
              onChange={(event) => setGarageName(event.target.value)}
              placeholder="e.g. Eclipse Towers"
            />
            <datalist id="poc-garage-names">
              {garages.map((garage) => (
                <option value={garage.name} key={garage.id} />
              ))}
            </datalist>
          </label>
          {selected && (
            <p className="poc-garage-selection" role="status">
              {selected.brand} · {selected.name} · {selected.type}
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <button
            className="poc-primary"
            disabled={busy || !selected || !garageName.trim()}
          >
            {busy ? "Saving…" : "Add to garage"}
          </button>
        </form>
      </section>
      <section className="poc-panel poc-garages">
        <div className="poc-heading">
          <h2>My garages</h2>
          <span>
            {garages.length} garages ·{" "}
            {garages.reduce(
              (total, garage) => total + garage.vehicles.length,
              0,
            )}{" "}
            vehicles
          </span>
        </div>
        {garages.length ? (
          <ul className="poc-garage-list">
            {garages
              .slice((page - 1) * pageSize, page * pageSize)
              .map((garage) => (
                <li key={garage.id}>
                  <button
                    onClick={() => openGarage(garage.id)}
                    aria-label={`Open garage ${garage.name}`}
                  >
                    <span>
                      <strong>{garage.name}</strong>
                      <small>
                        {garage.vehicles.length} vehicle
                        {garage.vehicles.length === 1 ? "" : "s"}
                      </small>
                    </span>
                    <span aria-hidden="true">View vehicles →</span>
                  </button>
                </li>
              ))}
          </ul>
        ) : (
          <div className="poc-empty">
            <h3>Your garage list starts here</h3>
            <p>Add a vehicle above to create your first garage.</p>
          </div>
        )}
        {garages.length > pageSize && (
          <nav className="poc-pagination" aria-label="Garage list pages">
            <button
              disabled={page === 1}
              onClick={() => setPage((value) => value - 1)}
            >
              Previous garages
            </button>
            <span>
              Page {page} of {pages}
            </span>
            <button
              disabled={page === pages}
              onClick={() => setPage((value) => value + 1)}
            >
              Next garages
            </button>
          </nav>
        )}
        <p className="poc-end">End of garage list page {page}</p>
      </section>
    </>
  );
}

export function GarageContents({ garage }) {
  const [page, setPage] = useState(1);
  if (!garage) return <p>This garage is unavailable.</p>;
  const pages = Math.max(1, Math.ceil(garage.vehicles.length / pageSize));
  return (
    <>
      <p>
        {garage.vehicles.length} stored vehicle
        {garage.vehicles.length === 1 ? "" : "s"} · {garage.name}
      </p>
      <ul className="poc-stored-vehicles">
        {garage.vehicles
          .slice((page - 1) * pageSize, page * pageSize)
          .map((vehicle) => (
            <li key={vehicle.instanceId}>
              <strong>{vehicle.name}</strong>
              <span>
                {vehicle.brand} · {vehicle.type}
              </span>
              <small>Model ID · {vehicle.id}</small>
            </li>
          ))}
      </ul>
      <nav className="poc-pagination" aria-label="Stored vehicle pages">
        <button
          disabled={page <= 1}
          onClick={() => setPage((value) => value - 1)}
        >
          Previous vehicles
        </button>
        <span>
          Page {page} of {pages}
          <small>
            {(page - 1) * pageSize + 1}–
            {Math.min(page * pageSize, garage.vehicles.length)} of{" "}
            {garage.vehicles.length}
          </small>
        </span>
        <button
          disabled={page >= pages}
          onClick={() => setPage((value) => value + 1)}
        >
          Next vehicles
        </button>
      </nav>
      <p className="poc-end">End of stored vehicles page {page}</p>
    </>
  );
}
