import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client.js";
import InfoDialog from "../components/InfoDialog.jsx";
import VehicleCard from "../components/VehicleCard.jsx";
import PageTitle from "../components/PageTitle.jsx";
import {
  vehiclePage,
  withCatalogSpecs,
  cfxReference,
  archiveReference,
} from "../catalog.js";

const specs = [
  "Model ID",
  "Manufacturer",
  "Vehicle Class",
  "Seats",
  "GTA Online Price",
  "Top Speed",
  "Speed",
  "Handling",
];

export default function VehicleBrowser() {
  const [query, setQuery] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [page, setPage] = useState(1);
  const data = useMemo(
    () => vehiclePage(query, manufacturer, page),
    [query, manufacturer, page],
  );
  const [error, setError] = useState("");
  const [selected, setSelected] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [compareBusy, setCompareBusy] = useState(false);
  const [savedMessage, setSavedMessage] = useState("");
  async function saveToPlan(item) {
    try {
      await api.post("/plan/items", {
        title: item.name,
        source: "vehicle:" + item.id,
      });
      setSavedMessage(item.name + " saved to My plan.");
    } catch (error) {
      setError(error.response?.data?.error || "Could not save the vehicle.");
    }
  }

  function toggle(item) {
    setProfiles([]);
    setSelected((current) =>
      current.some((value) => value.id === item.id)
        ? current.filter((value) => value.id !== item.id)
        : [...current, item].slice(0, 3),
    );
  }

  async function compare() {
    setCompareBusy(true);
    setError("");
    try {
      const requests = selected.map((item) =>
        api.get("/vehicles/profile", {
          params: { model: item.id, name: item.name },
          timeout: 20000,
        }),
      );
      const results = await Promise.allSettled(requests);
      setProfiles(
        results.map((result, index) =>
          withCatalogSpecs(result.value?.data || {}, selected[index]),
        ),
      );
      if (results.some((result) => result.status === "rejected"))
        setError(
          "Some extended specs are unavailable. Catalog fields are still shown.",
        );
    } catch (e) {
      setError(
        e.response?.data?.error || "Comparison details could not be loaded.",
      );
    } finally {
      setCompareBusy(false);
    }
  }

  const pages = Math.max(1, Math.ceil(data.total / data.page_size));
  return (
    <div className="dashboard-stack">
      <PageTitle
        title="Vehicle directory"
        purpose="Search a model or choose its manufacturer. Results are paginated. Open a vehicle for sourced specifications or select up to three to compare. Record owned variants in My garages."
      >
        <Link className="poc-secondary" to="/garages">
          My garages →
        </Link>
      </PageTitle>
      <section className="workspace-heading">
        <InfoDialog
          title="Vehicle catalog and photo sources"
          label="About the vehicle directory"
        >
          <p>
            Catalog photos match game model IDs. Additional specifications load
            from GTABase when available.
          </p>
          <div className="source-list">
            <a
              href="https://github.com/DurtyFree/gta-v-data-dumps"
              target="_blank"
              rel="noreferrer"
            >
              Vehicle catalog ↗
            </a>
            <a href={cfxReference} target="_blank" rel="noreferrer">
              Cfx vehicle reference ↗
            </a>
            <a href={archiveReference} target="_blank" rel="noreferrer">
              Vehicle photo archive ↗
            </a>
          </div>
        </InfoDialog>
      </section>
      <div className="glass-panel directory-filters">
        <label>
          Search
          <input
            type="search"
            aria-label="Search vehicles"
            maxLength={120}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Try Zentorno or Ocelot"
          />
        </label>
        <label>
          Manufacturer
          <select
            aria-label="Filter by manufacturer"
            value={manufacturer}
            onChange={(e) => {
              setManufacturer(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All manufacturers</option>
            {data.manufacturers.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <span role="status">{`${data.total} result${data.total === 1 ? "" : "s"}`}</span>
      </div>
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      {savedMessage && (
        <p className="notice-banner" role="status">
          {savedMessage}
        </p>
      )}
      {selected.length > 0 && (
        <section className="glass-panel compare-toolbar">
          <div>
            <strong>{selected.map((item) => item.name).join(" · ")}</strong>
            <small>{selected.length} of 3 selected</small>
          </div>
          <button
            className="primary-btn"
            disabled={compareBusy || selected.length < 2}
            onClick={compare}
          >
            {compareBusy ? "Loading…" : "Compare"}
          </button>
          <button
            className="secondary-btn"
            disabled={compareBusy}
            onClick={() => {
              setSelected([]);
              setProfiles([]);
            }}
          >
            Clear selection
          </button>
        </section>
      )}
      {profiles.length > 0 && (
        <section className="glass-panel comparison">
          <div className="panel-heading">
            <h3>Side-by-side comparison</h3>
            <button className="secondary-btn" onClick={() => setProfiles([])}>
              Close
            </button>
          </div>
          <div className="compare-grid">
            <table>
              <thead>
                <tr>
                  <th scope="col">Specification</th>
                  {profiles.map((profile, index) => (
                    <th scope="col" key={selected[index].id}>
                      {profile.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {specs.map((label) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {profiles.map((profile, index) => (
                      <td key={selected[index].id}>
                        {profile.fields?.[label] ??
                          profile.performance?.[label] ??
                          "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {!data.items.length && (
        <div className="empty-state glass-panel">No matching vehicles.</div>
      )}
      <div className="vehicle-grid browser-grid">
        {data.items.map((item) => {
          const checked = selected.some((vehicle) => vehicle.id === item.id);
          return (
            <div className="browser-card-wrap" key={item.id}>
              <VehicleCard vehicle={item} profileName={item.name} />
              <button className="text-button" onClick={() => saveToPlan(item)}>
                + Save to My plan
              </button>
              <label className="compare-check">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={compareBusy || (!checked && selected.length === 3)}
                  onChange={() => toggle(item)}
                />{" "}
                Compare <span className="sr-only">{item.name}</span>
              </label>
            </div>
          );
        })}
      </div>
      {pages > 1 && (
        <nav className="directory-pagination" aria-label="Vehicle result pages">
          <button
            className="secondary-btn"
            disabled={page === 1}
            onClick={() => setPage((value) => value - 1)}
          >
            Previous
          </button>
          <span>
            Page {page} of {pages}
          </span>
          <button
            className="secondary-btn"
            disabled={page >= pages}
            onClick={() => setPage((value) => value + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
