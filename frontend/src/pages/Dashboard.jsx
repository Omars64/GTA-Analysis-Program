import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import api from "../api/client.js";
import useScan from "../hooks/useScan.js";
import ProgressPipeline from "../components/ProgressPipeline.jsx";
import LogPanel from "../components/LogPanel.jsx";
import VehicleCard from "../components/VehicleCard.jsx";
import ResultSections from "../components/ResultSections.jsx";
import ReportEditor from "../components/ReportEditor.jsx";
import InfoDialog from "../components/InfoDialog.jsx";
import PageTitle from "../components/PageTitle.jsx";
import Pagination from "../components/Pagination.jsx";
import WeeklyVideo from "../components/WeeklyVideo.jsx";

export default function Dashboard({ scanOnly = false, reportOnly = false }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const snapshotId = searchParams.get("snapshot");
  const [manualUrl, setManualUrl] = useState("");
  const [settings, setSettings] = useState({
    output_directory: "",
    generate_pdf: true,
    save_json: true,
  });
  const [capabilities, setCapabilities] = useState(null);
  const [result, setResult] = useState(null);
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState(null);
  const [asking, setAsking] = useState(false);
  const [reportTab, setReportTab] = useState("categories");
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [vehiclePage, setVehiclePage] = useState(1);
  const {
    job,
    logs,
    running,
    starting,
    recovering,
    reconnecting,
    start,
    cancel,
    error,
    setError,
  } = useScan();

  useEffect(() => {
    const controller = new AbortController();
    const config = { signal: controller.signal };
    Promise.all([
      api.get("/settings", config),
      api.get("/capabilities", config),
    ])
      .then(([settingsResponse, capabilitiesResponse]) => {
        setSettings(settingsResponse.data);
        setCapabilities(capabilitiesResponse.data);
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setError(e.response?.data?.error || e.message);
      });
    return () => controller.abort();
  }, [setError]);

  useEffect(() => {
    const controller = new AbortController();
    setAnswer(null);
    setReportTab("categories");
    setArchiveLoading(Boolean(snapshotId));
    if (!snapshotId) {
      setResult(null);
      return () => controller.abort();
    }
    setResult(null);
    api
      .get(`/history/${encodeURIComponent(snapshotId)}`, {
        signal: controller.signal,
      })
      .then((r) => setResult(r.data?.week_start ? r.data : null))
      .catch((e) => {
        if (!controller.signal.aborted) {
          setResult(null);
          setError(e.response?.data?.error || e.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setArchiveLoading(false);
      });
    return () => controller.abort();
  }, [snapshotId, setError]);

  useEffect(() => {
    if (job?.status === "completed" && job.result && !snapshotId)
      setResult(job.result);
  }, [job?.status, job?.result, snapshotId]);

  async function startRun() {
    setAnswer(null);
    setResult(null);
    setSearchParams({});
    await start({
      manualUrl: manualUrl.trim() || null,
      outputDirectory: settings.output_directory,
      generatePdf: settings.generate_pdf,
      saveJson: settings.save_json,
      sendEmail: false,
    });
  }

  async function browseFolder() {
    try {
      const { data } = await api.post("/system/select-output-directory");
      if (data.output_directory)
        setSettings((s) => ({ ...s, output_directory: data.output_directory }));
    } catch (e) {
      setError(
        e.response?.data?.error ||
          "Native folder picker is unavailable. Enter the path manually.",
      );
    }
  }

  async function askWeekly(e) {
    e.preventDefault();
    if (!query.trim()) return;
    setAsking(true);
    try {
      setAnswer(
        (await api.post("/knowledge/query", { query, snapshotId: result?.id }))
          .data,
      );
    } catch (e) {
      setAnswer({ answer: e.response?.data?.error || e.message, matches: [] });
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="dashboard-stack">
      <PageTitle
        title={scanOnly ? "Weekly scan" : "Weekly report"}
        purpose={
          scanOnly
            ? "Start a scan from your configured sources. Progress belongs to one run. You can navigate away and return to the active scan."
            : "Read one saved report, identified by its update period and run ID. Choose a category, check claim sources, and save corrections before exporting."
        }
      >
        <Link to="/history" className="poc-secondary">
          Report library
        </Link>
      </PageTitle>
      {scanOnly && (
        <section className="workspace-heading">
          <div>
            <p className="eyebrow">GTA Online</p>
            <h2>Run controls</h2>
            <p>
              Start a scan to read the configured weekly sources. Completed runs
              open as separate saved reports.
            </p>
          </div>
          <div className="hero-actions">
            {result && (
              <InfoDialog
                title="About this report"
                label="Report sources and confidence"
              >
                <p>
                  {result.row_count ?? result.items?.length ?? 0} items ·{" "}
                  {result.vehicles?.length || 0} vehicles ·{" "}
                  {Math.round((result.overall_confidence || 0) * 100)}% overall
                  confidence
                </p>
                <div className="source-list">
                  {result.sources?.map((source) => (
                    <a
                      key={source.url}
                      href={source.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {source.provider}: {source.label || source.url} ↗
                    </a>
                  ))}
                </div>
              </InfoDialog>
            )}
            <Link to="/history" className="secondary-btn">
              Saved reports
            </Link>
            <button
              className="primary-btn"
              onClick={startRun}
              disabled={running || starting || recovering || !capabilities}
            >
              {starting
                ? "Starting…"
                : recovering
                  ? "Restoring…"
                  : running
                    ? "Scan running…"
                    : "Run weekly scan"}
            </button>
            {running && (
              <button
                className="danger-btn"
                onClick={cancel}
                disabled={job.cancel_requested}
              >
                {job.cancel_requested ? "Cancelling…" : "Cancel scan"}
              </button>
            )}
          </div>
        </section>
      )}

      {scanOnly && (
        <details className="review-disclosure glass-panel">
          <summary>
            Scan options{" "}
            <span>{settings.source_urls?.length || 0} configured sources</span>
          </summary>
          <div className="disclosure-content">
            <div className="source-list">
              {settings.source_urls?.map((url) => (
                <a key={url} href={url} target="_blank" rel="noreferrer">
                  {url}
                </a>
              ))}
            </div>
            <label htmlFor="manual-url">
              Additional article URL <small>optional</small>
            </label>
            <input
              id="manual-url"
              type="url"
              value={manualUrl}
              onChange={(e) => setManualUrl(e.target.value)}
              placeholder="Leave blank for multi-source discovery"
            />
            {capabilities?.cloud ? (
              <p className="muted-note">
                Reports are stored securely and downloaded through your browser.
                No local folder is needed.
              </p>
            ) : (
              <>
                <label htmlFor="output-directory">Output directory</label>
                <div className="input-action">
                  <input
                    id="output-directory"
                    value={settings.output_directory || ""}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        output_directory: e.target.value,
                      }))
                    }
                  />
                  {capabilities?.native_folder_picker && (
                    <button onClick={browseFolder}>Browse</button>
                  )}
                </div>
              </>
            )}
          </div>
        </details>
      )}
      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}

      {scanOnly && job && (
        <details
          className="glass-panel review-disclosure"
          key={running ? "active-scan" : "scan-summary"}
          open={running}
        >
          <summary>
            {running ? "Scan progress" : "Scan log"} <span>{job.message}</span>
          </summary>
          <div className="disclosure-content">
            <ProgressPipeline
              progress={job?.progress || 0}
              stage={job?.stage || "queued"}
              message={job?.message || "Ready for scan"}
            />
            <LogPanel logs={logs} />
            <p className="poc-run-id">
              Run {job.id} · {job.status}
            </p>
            {job.status === "completed" && (
              <Link
                className="poc-primary"
                to={"/workspace?snapshot=" + encodeURIComponent(job.id)}
              >
                Open this completed report →
              </Link>
            )}
            {reconnecting && running && (
              <p className="muted-note" role="status">
                Reconnecting live updates. Status is also checked every five
                seconds.
              </p>
            )}
          </div>
        </details>
      )}

      {archiveLoading && <p role="status">Opening saved report…</p>}
      {!result && !archiveLoading && !running && !starting && (
        <section className="workspace-empty glass-panel">
          <div>
            <h3>Your next briefing starts here</h3>
            <p>
              Start a scan to see weekly bonuses, discounts and featured
              vehicles.
            </p>
            <Link to="/vehicles" className="text-button">
              Browse vehicles →
            </Link>
          </div>
        </section>
      )}
      {!scanOnly && result && (
        <>
          <section className="poc-panel poc-report-identity">
            <div>
              <p className="poc-kicker">UPDATE PERIOD</p>
              <h2>
                {result.week_start} – {result.week_end}
              </h2>
              <p>
                Run {result.id} · Revision {result.revision || 0} ·{" "}
                {new Date(result.generated_at).toLocaleString()}
              </p>
            </div>
            <InfoDialog title="Report evidence">
              <p>
                {result.row_count} items · {result.verified_count || 0} matched
                across sources.
              </p>
              <p>
                {result.week_resolution === "estimated-current-week"
                  ? "The article date could not be confirmed. This date range is estimated."
                  : "The report period was read from the source articles."}
              </p>
              <div className="source-list">
                {result.sources?.map((source) => (
                  <a
                    key={source.url}
                    href={source.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {source.provider} ↗
                  </a>
                ))}
              </div>
            </InfoDialog>
          </section>
          {result.is_current === false && (
            <p className="notice-banner">
              Archived or unconfirmed update period. Check the dates and
              original articles before relying on these offers.
            </p>
          )}
          {!result.extraction_version && (
            <p className="notice-banner">
              This saved report uses the earlier extractor. Run a fresh scan to
              apply the latest article filtering.
            </p>
          )}
          <ReportEditor
            key={`editor-${result.id}`}
            report={result}
            onSave={setResult}
            emailConfigured={capabilities?.email_configured}
          />
          {(result.warnings?.length > 0 ||
            result.email_error ||
            result.email_sent) && (
            <section className="notice-banner" aria-label="Report notices">
              {result.warnings?.map((warning, index) => (
                <p key={index}>{warning}</p>
              ))}
              {result.email_error && <p role="alert">{result.email_error}</p>}
              {result.email_sent && (
                <p>Email delivery accepted by the mail server.</p>
              )}
            </section>
          )}
          <section className="glass-panel intelligence-query">
            <div>
              <h3>Find specifics</h3>
            </div>
            <form onSubmit={askWeekly}>
              <input
                aria-label="Question about this report"
                maxLength={1000}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. What is the podium vehicle? Show me this week's cars"
              />
              <button
                className="primary-btn"
                disabled={asking || !query.trim()}
              >
                {asking ? "SEARCHING…" : "SEARCH"}
              </button>
            </form>
            {answer && (
              <div className="answer-box">
                <strong>{answer.answer}</strong>
                {answer.corrected_query && (
                  <small>Searching for: {answer.corrected_query}</small>
                )}
                {answer.matches?.length > 0 && (
                  <ul>
                    {answer.matches.map((match, i) => (
                      <li key={i}>
                        {match.item || match.name}
                        {match.details ? ` — ${match.details}` : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          <div className="report-tabs" aria-label="Report view">
            <button
              aria-pressed={reportTab === "categories"}
              onClick={() => setReportTab("categories")}
            >
              Categories
            </button>
            <button
              aria-pressed={reportTab === "vehicles"}
              onClick={() => setReportTab("vehicles")}
            >
              Featured vehicles <span>{result.vehicles?.length || 0}</span>
            </button>
          </div>
          {reportTab === "categories" ? (
            <ResultSections
              key={`sections-${result.id}`}
              sections={result.sections}
              reportId={result.id}
            />
          ) : result.vehicles?.length ? (
            <>
              <div className="vehicle-grid">
                {result.vehicles
                  .slice((vehiclePage - 1) * 6, vehiclePage * 6)
                  .map((v, i) => (
                    <VehicleCard
                      vehicle={v}
                      reportId={result.id}
                      index={(vehiclePage - 1) * 6 + i}
                      key={`${result.id}-${v.name}-${i}`}
                    />
                  ))}
              </div>
              <Pagination
                page={vehiclePage}
                size={6}
                total={result.vehicles.length}
                onChange={setVehiclePage}
                label="Featured vehicles"
              />
            </>
          ) : (
            <div className="empty-state glass-panel">
              No vehicles were identified in this report.
            </div>
          )}
          <WeeklyVideo reportId={result.id} />
        </>
      )}
    </div>
  );
}
