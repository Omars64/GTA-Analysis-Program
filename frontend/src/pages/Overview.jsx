import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client.js";
import PageTitle from "../components/PageTitle.jsx";
export default function Overview() {
  const [runs, setRuns] = useState([]);
  const [active, setActive] = useState(null);
  const [garageCount, setGarageCount] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    const config = { signal: controller.signal };
    Promise.all([
      api.get("/run-history", config),
      api.get("/runs/active", config),
      api.get("/garages", config),
    ])
      .then(([history, running, garages]) => {
        setRuns(history.data.runs);
        setActive(running.data.id ? running.data : null);
        setGarageCount(garages.data.garages.length);
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setError(
            error.response?.data?.error || "The overview could not be loaded.",
          );
      });
    return () => controller.abort();
  }, []);
  const latest = runs.find(
    (run) => run.has_report || (!run.status && run.week_start),
  );
  return (
    <div className="dashboard-stack">
      <PageTitle
        title="Your weekly overview"
        purpose="Start a weekly scan, open a saved report, or organize your garage. Each report has a separate date range and run ID. Scans begin when you choose Start scan."
      />
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}
      <section className="poc-brief-hero">
        <p className="poc-kicker">WEEKLY ANALYSIS AND INTELLIGENCE</p>
        <h2>Your next move starts here.</h2>
        <p>See what pays, what’s on sale, and what’s worth your time.</p>
        <div className="poc-actions">
          <Link className="poc-primary" to="/scan">
            {active ? "Continue active scan →" : "Start a weekly scan →"}
          </Link>
          {latest && (
            <Link
              className="poc-secondary"
              to={"/workspace?snapshot=" + encodeURIComponent(latest.id)}
            >
              Open latest saved report
            </Link>
          )}
        </div>
      </section>
      {active && (
        <Link className="poc-active-run" to="/scan">
          Run {active.id.slice(0, 8)} · {active.progress}%
          <strong>Return to scan →</strong>
        </Link>
      )}
      <div className="poc-overview-grid">
        <Link className="poc-panel poc-feature" to="/history">
          <span>REPORT LIBRARY</span>
          <strong>{runs.length} separate runs</strong>
          <p>Filter by week and outcome.</p>
          <b>Open reports →</b>
        </Link>
        <Link className="poc-panel poc-feature" to="/vehicles">
          <span>VEHICLE DIRECTORY</span>
          <strong>Find your next vehicle</strong>
          <p>Search models and compare specifications.</p>
          <b>Browse vehicles →</b>
        </Link>
        <Link className="poc-panel poc-feature" to="/garages">
          <span>MY GARAGES</span>
          <strong>{garageCount} garages</strong>
          <p>Record which variant you own and where you keep it.</p>
          <b>Open garages →</b>
        </Link>
      </div>
    </div>
  );
}
