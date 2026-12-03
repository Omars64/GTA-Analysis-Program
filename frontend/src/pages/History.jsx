import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client.js";
import PageTitle from "../components/PageTitle.jsx";
import Pagination from "../components/Pagination.jsx";
export default function History() {
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [page, setPage] = useState(1);
  const [period, setPeriod] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState(null);
  const dialog = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    api
      .get("/run-history", { signal: controller.signal })
      .then(({ data }) => setRuns(data.runs))
      .catch((error) => {
        if (!controller.signal.aborted)
          setError(
            error.response?.data?.error || "Reports could not be loaded.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [retry]);
  useEffect(() => {
    if (selected) dialog.current.showModal();
  }, [selected]);
  const week = (run) =>
    run.week_start
      ? run.week_start + " – " + run.week_end
      : "No report generated";
  const weeks = [...new Set(runs.filter((run) => run.week_start).map(week))];
  const filtered = runs.filter(
    (run) =>
      (!period || week(run) === period) &&
      (!status || (run.status || "completed") === status),
  );
  return (
    <div className="dashboard-stack">
      <PageTitle
        title="Report library"
        purpose="Each card is one run, identified by its date, outcome, and run ID. Open a completed report or inspect why a run ended. Page through five runs at a time."
      >
        <Link className="poc-primary" to="/scan">
          New scan +
        </Link>
      </PageTitle>
      <div className="poc-panel poc-filters">
        <label>
          Update week
          <select
            value={period}
            onChange={(event) => {
              setPeriod(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All weeks</option>
            {weeks.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label>
          Outcome
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All outcomes</option>
            {["completed", "failed", "cancelled", "queued", "running"].map(
              (value) => (
                <option key={value}>{value}</option>
              ),
            )}
          </select>
        </label>
        <span>{filtered.length} runs</span>
      </div>
      {error && (
        <p role="alert" className="error-banner">
          {error}
          <button onClick={() => setRetry((value) => value + 1)}>Retry</button>
        </p>
      )}
      {loading && <p role="status">Loading report library…</p>}
      <div className="poc-library">
        {filtered.slice((page - 1) * 5, page * 5).map((run) => (
          <article key={run.id} className="poc-panel poc-run-card">
            <div>
              <div className="poc-heading">
                <h2>{week(run)}</h2>
                <span
                  className={
                    "poc-status " + (run.status === "failed" ? "poc-amber" : "")
                  }
                >
                  {run.status || "completed"}
                </span>
              </div>
              <p>
                Run {run.id.slice(0, 8)} ·{" "}
                {run.created_at
                  ? new Date(run.created_at).toLocaleString()
                  : "Imported report"}
              </p>
              <small>
                {run.has_report || !run.status
                  ? `${run.row_count} report items`
                  : run.message}
              </small>
            </div>
            {run.has_report || !run.status ? (
              <Link
                className="poc-secondary"
                to={"/workspace?snapshot=" + encodeURIComponent(run.id)}
              >
                Open report →
              </Link>
            ) : ["queued", "running"].includes(run.status) ? (
              <Link className="poc-secondary" to="/scan">
                Continue scan
              </Link>
            ) : (
              <button onClick={() => setSelected(run)}>View run details</button>
            )}
          </article>
        ))}
      </div>
      {!loading && !error && !filtered.length && (
        <div className="poc-panel poc-empty">No runs match these filters.</div>
      )}
      <Pagination
        page={page}
        total={filtered.length}
        size={5}
        onChange={setPage}
        label="Report library"
      />
      <p className="poc-end">End of report library page {page}</p>
      <dialog
        ref={dialog}
        className="vehicle-dialog review-dialog"
        aria-labelledby="run-dialog-title"
        onClose={() => setSelected(null)}
      >
        <div className="vehicle-dialog-heading">
          <h2 id="run-dialog-title">Run details</h2>
          <button
            autoFocus
            aria-label="Close run details"
            onClick={() => dialog.current.close()}
          >
            ×
          </button>
        </div>
        {selected && (
          <>
            <p>
              Run {selected.id} · {selected.status}
            </p>
            <p>
              {selected.error ||
                selected.message ||
                "This run ended before a report was generated."}
            </p>
            <Link className="poc-primary" to="/scan">
              Start a new scan
            </Link>
          </>
        )}
      </dialog>
    </div>
  );
}
