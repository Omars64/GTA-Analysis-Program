import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import InfoDialog from "../components/InfoDialog.jsx";
import {
  brands,
  categories,
  contentForWeek,
  reports as initialReports,
  sources,
  vehicles,
  week,
  weeklyVideo,
} from "./data.js";
import "./poc.css";
import specifications from "./specs.json";
import GarageManager, { GarageContents } from "./GarageManager.jsx";

const navigation = [
  ["home", "Overview", "⌂"],
  ["reports", "Reports", "▤"],
  ["vehicles", "Vehicles", "◇"],
  ["hub", "My plan", "✓"],
  ["settings", "Settings", "⚙"],
];
const help = {
  home: [
    "Your starting point",
    "Check the selected update week, continue an active scan, or open a saved report. The five navigation buttons stay available from every screen.",
  ],
  scan: [
    "Start and track a scan",
    "Choose the week and sources, then start. Progress belongs to one run ID. Running, completed, failed, and cancelled states are distinct. Opening an older report never replaces an active scan. This POC simulates source discovery and extraction.",
  ],
  reports: [
    "Your report library",
    "Each card is one run, with its own week, run ID, time, and outcome. Filter and page through the library. Failed runs open their diagnostic information.",
  ],
  report: [
    "Read one weekly report",
    "The week and run ID identify this report throughout. Choose a category, then page through its items. Review needed means a claim needs confirmation. Correct the report before downloading or requesting delivery. All offers here are illustrative POC fixtures.",
  ],
  vehicles: [
    "Find a vehicle",
    "Search a model or choose its manufacturer. Each page contains six vehicles. Open a vehicle for specifications and its image source. Selections stay available in My plan.",
  ],
  garages: [
    "Organize your stored vehicles",
    "Choose a manufacturer, a model family, and one of its submodels. Type a garage name to create it or reuse an existing garage. Select a garage from the list to see its stored vehicles. Changes are kept in this POC's browser session.",
  ],
  hub: [
    "Your personal plan",
    "Save vehicles and report items, then mark them complete as you play. This POC keeps your plan during this visit. Rockstar links open the official service.",
  ],
  settings: [
    "Set up your experience",
    "Appearance, scan sources, delivery, and accessibility each have their own section. Changes here belong to this POC on this device.",
  ],
};
const queryLink = (screen, extra = {}) =>
  "?" + new URLSearchParams({ screen, ...extra });
function Picture({ item }) {
  const [failed, setFailed] = useState(false);
  return (
    <div
      className={`poc-photo ${item.kind === "vehicle" || item.brand ? "poc-car" : ""}`}
    >
      {item.image && !failed ? (
        <img
          src={item.image}
          alt={item.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="poc-image-needed">
          GTA image awaiting confirmation
        </span>
      )}
    </div>
  );
}
function Pager({ page, total, size, onChange, label = "Results" }) {
  const count = Math.max(1, Math.ceil(total / size));
  function change(next) {
    onChange(next);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  return (
    <nav className="poc-pagination" aria-label={label + " pages"}>
      <button
        disabled={page <= 1}
        onClick={() => change(page - 1)}
        aria-label={label + " previous page"}
      >
        ← Previous
      </button>
      <span aria-live="polite">
        Page {page} of {count}
        <small>
          {total
            ? `${(page - 1) * size + 1}–${Math.min(page * size, total)} of ${total}`
            : "0 results"}
        </small>
      </span>
      <button
        disabled={page >= count}
        onClick={() => change(page + 1)}
        aria-label={label + " next page"}
      >
        Next →
      </button>
    </nav>
  );
}
function Status({ children }) {
  return (
    <span
      className={`poc-status ${/Failed|Review|needed|Cancelled/.test(children) ? "poc-amber" : ""}`}
    >
      {children}
    </span>
  );
}
function External({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children} ↗
    </a>
  );
}
function Title({ screen, title, children }) {
  return (
    <header className="poc-title">
      <div>
        <p className="poc-kicker">
          GTA ONLINE /{" "}
          {screen === "report" ? "WEEKLY INTELLIGENCE" : "YOUR WORKSPACE"}
        </p>
        <div className="poc-title-line">
          <h1>{title}</h1>
          <InfoDialog
            title={help[screen][0]}
            label={"What is " + title + " for?"}
          >
            <p>{help[screen][1]}</p>
          </InfoDialog>
        </div>
      </div>
      {children}
    </header>
  );
}

function useReviewState(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      return (
        JSON.parse(sessionStorage.getItem("gta.poc." + key)) ?? initialValue
      );
    } catch {
      return initialValue;
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem("gta.poc." + key, JSON.stringify(value));
    } catch {
      /* The review remains usable when browser storage is disabled. */
    }
  }, [key, value]);
  return [value, setValue];
}

export default function ReviewApp() {
  const [params, setParams] = useSearchParams();
  const screen = params.get("screen") || "landing";
  const reportId = params.get("run") || "POC-118";
  const [signedIn, setSignedIn] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [notice, setNotice] = useState("");
  const [runState, setRunState] = useState("ready");
  const [step, setStep] = useState(0);
  const [scanWeek, setScanWeek] = useState(week);
  const [runs, setRuns] = useReviewState("runs", initialReports);
  const [runId, setRunId] = useState("POC-119");
  const [tab, setTab] = useState("Bonuses");
  const [itemPage, setItemPage] = useState(1);
  const [reportPage, setReportPage] = useState(1);
  const [reportStatus, setReportStatus] = useState("All outcomes");
  const [reportWeek, setReportWeek] = useState("All weeks");
  const [search, setSearch] = useState("");
  const [brand, setBrand] = useState("");
  const [carPage, setCarPage] = useState(1);
  const [plan, setPlan] = useReviewState("plan", []);
  const [garages, setGarages] = useReviewState("garages", []);
  const [planPage, setPlanPage] = useState(1);
  const [modal, setModal] = useState(null);
  const [correction, setCorrection] = useState("");
  const [revisions, setRevisions] = useReviewState("revisions", {});
  const [theme, setTheme] = useReviewState("theme", "vice");
  const [largeText, setLargeText] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [reportSearch, setReportSearch] = useState("");
  const [emailRecipient, setEmailRecipient] = useState("");
  const [sourceChoices, setSourceChoices] = useState(
    sources.map(([name]) => name),
  );
  const [extraSource, setExtraSource] = useState("");
  const dialog = useRef(null);
  const lastFocus = useRef(null);
  const main = useRef(null);
  const stages = [
    "Discover sources",
    "Read weekly articles",
    "Check dates and duplicates",
    "Separate offers and eligibility",
    "Flag conflicting claims",
    "Prepare report",
  ];
  const go = (next, extra = {}) => setParams({ screen: next, ...extra });

  useEffect(() => {
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
    setNotice("");
  }, [screen, reportId]);
  useEffect(() => {
    setTab("Bonuses");
    setItemPage(1);
    setReportSearch("");
  }, [reportId]);
  useEffect(() => {
    if (runState !== "running") return;
    const timer = setInterval(
      () => setStep((previous) => Math.min(previous + 1, stages.length)),
      950,
    );
    return () => clearInterval(timer);
  }, [runState]);
  useEffect(() => {
    if (runState !== "running" || step < stages.length) return;
    setRunState("completed");
    setRuns((previous) => [
      {
        id: runId,
        week: scanWeek,
        date: "Just now · Kuwait time",
        status: "Completed",
        items: Object.values(contentForWeek(scanWeek)).flat().length,
      },
      ...previous,
    ]);
  }, [step, runState, runId, scanWeek]);
  useEffect(() => {
    if (modal) {
      lastFocus.current = document.activeElement;
      dialog.current?.showModal();
    } else if (dialog.current?.open) dialog.current.close();
  }, [modal]);

  function addPlan(item) {
    setPlan((previous) =>
      previous.some((row) => row.name === item.name)
        ? previous
        : [...previous, { ...item, done: false }],
    );
    setNotice(item.name + " saved to My plan.");
  }
  function startScan() {
    setStep(0);
    setRunState("running");
    setRunId("POC-" + (Number(runs[0].id.split("-")[1]) + 1));
  }
  function finishRun(status) {
    setRunState(status.toLowerCase());
    setRuns((previous) => [
      {
        id: runId,
        week: scanWeek,
        date: "Just now · Kuwait time",
        status,
        items: 0,
      },
      ...previous,
    ]);
  }
  function downloadJson() {
    const content = JSON.stringify(
      {
        sample: true,
        run: reportId,
        week: selectedRun.week,
        categories: reportSections,
        correction: revisions[reportId] || null,
      },
      null,
      2,
    );
    if (window.GTAReview?.saveReportJson) {
      window.GTAReview.saveReportJson(content);
      return;
    }
    const file = new Blob([content], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `GTA-Intel-${reportId}-sample.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Sample JSON downloaded.");
  }
  const selectedRun = runs.find((run) => run.id === reportId) || runs[0];
  const vehicleSpec =
    modal?.type === "vehicle"
      ? specifications[`${modal.item.brand} ${modal.item.name}`.toLowerCase()]
      : null;
  const visibleRuns = runs.filter(
    (run) =>
      (reportStatus === "All outcomes" || run.status === reportStatus) &&
      (reportWeek === "All weeks" || run.week === reportWeek),
  );
  const carResults = vehicles.filter(
    (car) =>
      (!brand || car.brand === brand) &&
      `${car.brand} ${car.name}`
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
  const reportSections = contentForWeek(selectedRun.week);
  const rows = reportSections[tab].filter((item) =>
    `${item.name} ${item.detail}`
      .toLowerCase()
      .includes(reportSearch.toLowerCase().trim()),
  );
  const navScreen =
    screen === "garages"
      ? "vehicles"
      : ["report", "scan"].includes(screen)
        ? "reports"
        : screen;

  const videoCard = (
    <section className="poc-panel poc-video">
      <div className="poc-video-symbol" aria-hidden="true">
        ▶
      </div>
      <div>
        <h3>Weekly video briefing</h3>
        <Status>Current-week video awaiting verification</Status>
        <p>
          Videos are matched to the report week before they appear as current.
        </p>
        <External href={weeklyVideo.channel}>
          GRAVESIGHT · Latest uploads
        </External>
        <details>
          <summary>View the verified previous briefing</summary>
          <p>
            {weeklyVideo.title} · {weeklyVideo.period}
          </p>
          <External href={weeklyVideo.url}>
            Watch the previous update on YouTube
          </External>
        </details>
      </div>
    </section>
  );

  return (
    <div
      className={`poc-app ${theme === "los" ? "poc-los" : ""} ${largeText ? "poc-large" : ""} ${reduceMotion ? "poc-still" : ""}`}
    >
      <div className="poc-review-bar">
        DESIGN REVIEW <span>Interactive POC · Illustrative weekly data</span>
      </div>
      {["landing", "signin"].includes(screen) ? (
        <div className="poc-public">
          <header className="poc-public-header">
            <Link to={queryLink("landing")} className="poc-brand">
              <img src="/icons/gta-intel-192.png" alt="" />
              GTA Intel
            </Link>
            <span>Weekly intelligence, clearly.</span>
          </header>
          {screen === "landing" ? (
            <>
              <section className="poc-landing">
                <div>
                  <p className="poc-kicker">LOS SANTOS, IN FOCUS</p>
                  <h1>
                    A better week
                    <br />
                    starts here.
                  </h1>
                  <p>
                    Your bonuses, your garage, your next move.
                    <br />
                    One clear briefing for GTA Online.
                  </p>
                  <button
                    className="poc-primary"
                    onClick={() => go(signedIn ? "home" : "signin")}
                  >
                    Open GTA Intel →
                  </button>
                </div>
              </section>
              <div className="poc-public-features">
                {[
                  [
                    "One week. One report.",
                    "Bonuses, discounts, vehicles and missions, clearly divided.",
                  ],
                  [
                    "Your next move, saved.",
                    "Build a short plan and return to it from any screen.",
                  ],
                  [
                    "Every claim has a source.",
                    "See dates, eligibility and conflicting claims before you act.",
                  ],
                ].map(([title, body]) => (
                  <article key={title}>
                    <h2>{title}</h2>
                    <p>{body}</p>
                  </article>
                ))}
              </div>
            </>
          ) : (
            <section className="poc-signin poc-panel">
              <img src="/icons/gta-intel-192.png" alt="GTA Intel" />
              <h1>GTA Intelligence</h1>
              <p>Open your weekly workspace.</p>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  setSignedIn(true);
                  go("home");
                }}
              >
                <label>
                  Password
                  <div className="poc-password">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      defaultValue="review-preview"
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </label>
                <small>
                  POC access · Any entry opens this isolated review.
                </small>
                <button className="poc-primary">Sign in →</button>
              </form>
              <Link to={queryLink("landing")}>← Back home</Link>
            </section>
          )}
        </div>
      ) : (
        <>
          <header className="poc-topbar">
            <Link to={queryLink("home")} className="poc-brand">
              <img src="/icons/gta-intel-192.png" alt="" />
              GTA Intel
            </Link>
            <span className="poc-top-label">GTA ONLINE INTELLIGENCE</span>
            <div>
              <Link to={queryLink("settings")} aria-label="Open settings">
                Settings
              </Link>
              <button
                onClick={() => {
                  setSignedIn(false);
                  setRunState("ready");
                  setStep(0);
                  go("signin");
                }}
              >
                Sign out
              </button>
            </div>
          </header>
          <aside className="poc-sidebar">
            <nav aria-label="Main navigation">
              {navigation.map(([id, label, icon]) => (
                <Link
                  key={id}
                  to={queryLink(id)}
                  aria-current={navScreen === id ? "page" : undefined}
                >
                  <span aria-hidden="true">{icon}</span>
                  {label}
                </Link>
              ))}
            </nav>
            <div className="poc-side-note">
              GTA Intel
              <br />
              <small>3.2 usability POC</small>
            </div>
          </aside>
          <main ref={main} tabIndex="-1" className="poc-main">
            {runState === "running" && screen !== "scan" && (
              <Link className="poc-active-run" to={queryLink("scan")}>
                Scan {runId} in progress ·{" "}
                {Math.round((step / stages.length) * 100)}%{" "}
                <strong>Return to scan →</strong>
              </Link>
            )}
            {notice && (
              <div className="poc-toast" role="status">
                {notice}
                <button
                  aria-label="Dismiss notification"
                  onClick={() => setNotice("")}
                >
                  ×
                </button>
              </div>
            )}
            {screen === "home" && (
              <>
                <Title screen="home" title="Your weekly overview">
                  <Status>Review workspace</Status>
                </Title>
                <section className="poc-brief-hero">
                  <p className="poc-kicker">SELECTED UPDATE WEEK</p>
                  <h2>{week}</h2>
                  <p>
                    See what pays, what’s on sale, and what’s worth your time.
                  </p>
                  <div className="poc-actions">
                    <Link className="poc-primary" to={queryLink("scan")}>
                      {runState === "running"
                        ? "Continue active scan →"
                        : "Start a weekly scan →"}
                    </Link>
                    <Link
                      className="poc-secondary"
                      to={queryLink("report", {
                        run: runs.find((run) => run.status === "Completed").id,
                      })}
                    >
                      Open sample report
                    </Link>
                  </div>
                </section>
                <div className="poc-overview-grid">
                  <Link
                    className="poc-panel poc-feature"
                    to={queryLink("reports")}
                  >
                    <span>REPORT LIBRARY</span>
                    <strong>{runs.length} separate runs</strong>
                    <p>Filter by week and outcome.</p>
                    <b>Open reports →</b>
                  </Link>
                  <Link
                    className="poc-panel poc-feature"
                    to={queryLink("vehicles")}
                  >
                    <span>VEHICLE DIRECTORY</span>
                    <strong>Find your next vehicle</strong>
                    <p>Search models and manufacturers.</p>
                    <b>Browse vehicles →</b>
                  </Link>
                  <Link className="poc-panel poc-feature" to={queryLink("hub")}>
                    <span>MY PLAN</span>
                    <strong>{plan.length} saved items</strong>
                    <p>A focused checklist for your next session.</p>
                    <b>Open my plan →</b>
                  </Link>
                </div>
                {videoCard}
              </>
            )}
            {screen === "scan" && (
              <>
                <Title screen="scan" title="Weekly scan">
                  <Link className="poc-secondary" to={queryLink("reports")}>
                    Report library
                  </Link>
                </Title>
                <div className="poc-scan-grid">
                  <section className="poc-panel">
                    <h2>1. Choose your update</h2>
                    <label>
                      Update week
                      <select
                        value={scanWeek}
                        disabled={runState === "running"}
                        onChange={(event) => setScanWeek(event.target.value)}
                      >
                        <option>{week}</option>
                        <option>26 November–2 December 2026</option>
                      </select>
                    </label>
                    <h3>Sources to check</h3>
                    {sources.map(([name, url]) => (
                      <label className="poc-check" key={name}>
                        <input
                          type="checkbox"
                          checked={sourceChoices.includes(name)}
                          disabled={runState === "running"}
                          onChange={(event) =>
                            setSourceChoices((previous) =>
                              event.target.checked
                                ? [...previous, name]
                                : previous.filter((item) => item !== name),
                            )
                          }
                        />
                        <span>
                          {name}
                          <small>{new URL(url).hostname}</small>
                        </span>
                      </label>
                    ))}
                    <label>
                      Additional source URL <small>optional</small>
                      <input
                        type="url"
                        value={extraSource}
                        disabled={runState === "running"}
                        onChange={(event) => setExtraSource(event.target.value)}
                        placeholder="https://…"
                      />
                    </label>
                    <button
                      className="poc-primary"
                      disabled={!sourceChoices.length || runState === "running"}
                      onClick={startScan}
                    >
                      {runState === "running"
                        ? "Scan in progress"
                        : "Start scan"}
                    </button>
                  </section>
                  <section className="poc-panel">
                    <div className="poc-heading">
                      <h2>2. Follow this run</h2>
                      <Status>
                        {runState === "ready" ? "Ready" : runState}
                      </Status>
                    </div>
                    <p className="poc-run-id">
                      {runId} · {scanWeek}
                    </p>
                    <progress aria-label="Scan progress" max={6} value={step} />
                    <ol className="poc-steps">
                      {stages.map((title, index) => (
                        <li
                          key={title}
                          className={
                            step > index
                              ? "done"
                              : step === index && runState === "running"
                                ? "active"
                                : ""
                          }
                        >
                          <span>{step > index ? "✓" : index + 1}</span>
                          {title}
                        </li>
                      ))}
                    </ol>
                    {runState === "running" && (
                      <div className="poc-actions">
                        <button onClick={() => finishRun("Cancelled")}>
                          Cancel run
                        </button>
                        <button onClick={() => finishRun("Failed")}>
                          Preview source failure
                        </button>
                      </div>
                    )}
                    {runState === "completed" && (
                      <div className="poc-complete">
                        <h3>Run complete</h3>
                        <p>
                          Your report is ready. Review flagged claims before
                          exporting.
                        </p>
                        <Link
                          className="poc-primary"
                          to={queryLink("report", { run: runId })}
                        >
                          Open this report →
                        </Link>
                      </div>
                    )}
                    {["failed", "cancelled"].includes(runState) && (
                      <div className="poc-alert">
                        <h3>
                          {runState === "failed"
                            ? "Source request failed"
                            : "Run cancelled"}
                        </h3>
                        <p>
                          {runState === "failed"
                            ? "The source did not respond. Your previous reports are available in the library."
                            : "This run ended before a report was created."}
                        </p>
                        <button onClick={startScan}>Retry as a new run</button>
                      </div>
                    )}
                    <small className="poc-muted">
                      POC simulation · Run progress continues as you navigate.
                    </small>
                  </section>
                </div>
              </>
            )}
            {screen === "reports" && (
              <>
                <Title screen="reports" title="Report library">
                  <Link className="poc-primary" to={queryLink("scan")}>
                    New scan +
                  </Link>
                </Title>
                <div className="poc-panel poc-filters">
                  <label>
                    Week
                    <select
                      value={reportWeek}
                      onChange={(event) => {
                        setReportWeek(event.target.value);
                        setReportPage(1);
                      }}
                    >
                      <option>All weeks</option>
                      {[...new Set(runs.map((run) => run.week))].map(
                        (value) => (
                          <option key={value}>{value}</option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    Outcome
                    <select
                      value={reportStatus}
                      onChange={(event) => {
                        setReportStatus(event.target.value);
                        setReportPage(1);
                      }}
                    >
                      <option>All outcomes</option>
                      <option>Completed</option>
                      <option>Failed</option>
                      <option>Cancelled</option>
                    </select>
                  </label>
                  <span>{visibleRuns.length} runs</span>
                </div>
                <div className="poc-library">
                  {visibleRuns
                    .slice((reportPage - 1) * 5, reportPage * 5)
                    .map((run) => (
                      <article className="poc-panel poc-run-card" key={run.id}>
                        <div>
                          <div className="poc-heading">
                            <h2>{run.week}</h2>
                            <Status>{run.status}</Status>
                          </div>
                          <p>
                            {run.id} <span>· {run.date}</span>
                          </p>
                          <small>
                            {run.status === "Completed"
                              ? `${run.items} items · 3 source references · 2 claims need review`
                              : "No report generated"}
                          </small>
                        </div>
                        {run.status === "Completed" ? (
                          <Link
                            className="poc-secondary"
                            to={queryLink("report", { run: run.id })}
                          >
                            Open report →
                          </Link>
                        ) : (
                          <button
                            onClick={() => setModal({ type: "run", run })}
                          >
                            View run details
                          </button>
                        )}
                      </article>
                    ))}
                </div>
                {!visibleRuns.length && (
                  <div className="poc-panel poc-empty">
                    <h2>No runs match these filters</h2>
                    <button
                      onClick={() => {
                        setReportStatus("All outcomes");
                        setReportWeek("All weeks");
                      }}
                    >
                      Clear filters
                    </button>
                  </div>
                )}
                <Pager
                  page={reportPage}
                  size={5}
                  total={visibleRuns.length}
                  onChange={setReportPage}
                  label="Report library"
                />
                <p className="poc-end">
                  End of this page · Every run stays with its own update week.
                </p>
              </>
            )}
            {screen === "report" &&
              !runs.some(
                (run) => run.id === reportId && run.status === "Completed",
              ) && (
                <section className="poc-panel poc-empty">
                  <h1>Report unavailable</h1>
                  <p>
                    This run has no completed report in this review session.
                  </p>
                  <Link className="poc-primary" to={queryLink("reports")}>
                    Open report library
                  </Link>
                </section>
              )}
            {screen === "report" &&
              runs.some(
                (run) => run.id === reportId && run.status === "Completed",
              ) && (
                <>
                  <Link className="poc-back" to={queryLink("reports")}>
                    ← Report library
                  </Link>
                  <Title screen="report" title="Weekly report">
                    <button
                      className="poc-secondary"
                      onClick={() => setModal({ type: "sources" })}
                    >
                      Sources & dates
                    </button>
                  </Title>
                  <section className="poc-panel poc-report-identity">
                    <div>
                      <p className="poc-kicker">UPDATE PERIOD</p>
                      <h2>{selectedRun.week}</h2>
                      <p>
                        {reportId} · {selectedRun.date} · Revision{" "}
                        {revisions[reportId] ? 2 : 1}
                      </p>
                    </div>
                    <Status>
                      {revisions[reportId]
                        ? "Edited · Review saved"
                        : "Claims need review"}
                    </Status>
                  </section>
                  <div className="poc-report-actions">
                    <button
                      onClick={() => {
                        setCorrection(revisions[reportId] || "");
                        setModal({ type: "edit" });
                      }}
                    >
                      Edit report
                    </button>
                    <button
                      onClick={() =>
                        window.GTAReview?.printReport
                          ? window.GTAReview.printReport()
                          : window.print()
                      }
                    >
                      Print / Save PDF
                    </button>
                    <button onClick={downloadJson}>Download JSON</button>
                    <button onClick={() => setModal({ type: "email" })}>
                      Email PDF
                    </button>
                  </div>
                  {selectedRun.week === week && (
                    <div className="poc-alert">
                      <strong>Review before you rely on it</strong>
                      <p>
                        The Prize Ride name differs across the sample sources.
                        Keep the claim flagged until its vehicle and date match.
                      </p>
                      <button onClick={() => setModal({ type: "conflict" })}>
                        Review the conflicting claim →
                      </button>
                      {revisions[reportId] && (
                        <p>Saved correction · {revisions[reportId]}</p>
                      )}
                    </div>
                  )}
                  <section aria-label="Report categories">
                    <label className="poc-report-search">
                      Find specifics in this category
                      <input
                        type="search"
                        value={reportSearch}
                        onChange={(event) => {
                          setReportSearch(event.target.value);
                          setItemPage(1);
                        }}
                        placeholder="Search names, rewards, or requirements…"
                      />
                    </label>
                    <nav
                      className="poc-category-tabs"
                      aria-label="Choose report category"
                    >
                      {Object.entries(reportSections).map(([name, entries]) => (
                        <button
                          key={name}
                          aria-pressed={tab === name}
                          onClick={() => {
                            setTab(name);
                            setItemPage(1);
                            setReportSearch("");
                          }}
                        >
                          {name}
                          <span>{entries.length}</span>
                        </button>
                      ))}
                    </nav>
                    <div className="poc-heading poc-section-heading">
                      <h2>{tab}</h2>
                      <span>
                        {rows.length} entries · {selectedRun.week}
                      </span>
                    </div>
                    {!rows.length && (
                      <div className="poc-panel poc-empty">
                        No matching entries in this category.
                      </div>
                    )}
                    <div className="poc-item-grid">
                      {rows
                        .slice((itemPage - 1) * 4, itemPage * 4)
                        .map((item, index) => (
                          <article
                            key={item.name + index}
                            className="poc-panel poc-item"
                          >
                            <Picture item={item} />
                            <div className="poc-item-copy">
                              <div className="poc-heading">
                                <span className="poc-kicker">{tab}</span>
                                <InfoDialog
                                  title={item.name}
                                  label={"Details about " + item.name}
                                >
                                  <p>{item.detail}</p>
                                  <p>Update period · {selectedRun.week}</p>
                                  <p>{item.status} · Illustrative POC claim</p>
                                  {item.credit && <p>{item.credit}</p>}
                                  <External href={item.source || sources[2][1]}>
                                    Read image or report source
                                  </External>
                                </InfoDialog>
                              </div>
                              <h3>{item.name}</h3>
                              <p>{item.detail}</p>
                              <Status>{item.status}</Status>
                              <button
                                className="poc-save"
                                onClick={() => addPlan(item)}
                              >
                                {plan.some((row) => row.name === item.name)
                                  ? "✓ Saved to My plan"
                                  : "+ Save to My plan"}
                              </button>
                            </div>
                          </article>
                        ))}
                    </div>
                    <Pager
                      page={itemPage}
                      size={4}
                      total={rows.length}
                      onChange={setItemPage}
                      label={tab}
                    />
                    <p className="poc-end">
                      End of {tab.toLowerCase()} page {itemPage} · Choose
                      another category above.
                    </p>
                  </section>
                  <section className="poc-print-report">
                    <h1>GTA Intel · Sample weekly report</h1>
                    <p>
                      {reportId} · {selectedRun.week} · Revision{" "}
                      {revisions[reportId] ? 2 : 1}
                    </p>
                    {revisions[reportId] && (
                      <p>Correction · {revisions[reportId]}</p>
                    )}
                    {Object.entries(reportSections).map(([name, items]) => (
                      <section key={name}>
                        <h2>{name}</h2>
                        {items.map((item, index) => (
                          <article key={item.name + index}>
                            <h3>{item.name}</h3>
                            <p>
                              {item.detail} · {item.status}
                            </p>
                          </article>
                        ))}
                      </section>
                    ))}
                  </section>
                  {videoCard}
                </>
              )}
            {screen === "garages" && (
              <>
                <Link className="poc-back" to={queryLink("vehicles")}>
                  ← Vehicle directory
                </Link>
                <Title screen="garages" title="My garages" />
                <GarageManager
                  garages={garages}
                  setGarages={setGarages}
                  openGarage={(garageId) =>
                    setModal({ type: "garage", garageId })
                  }
                  notify={setNotice}
                />
              </>
            )}
            {screen === "vehicles" && (
              <>
                <Title screen="vehicles" title="Vehicle directory">
                  <Link className="poc-secondary" to={queryLink("garages")}>
                    My garages · {garages.length}
                  </Link>
                </Title>
                <div className="poc-panel poc-filters">
                  <label>
                    Find a model
                    <input
                      type="search"
                      value={search}
                      placeholder="e.g. Zentorno, Adder"
                      onChange={(event) => {
                        setSearch(event.target.value);
                        setCarPage(1);
                      }}
                    />
                  </label>
                  <label>
                    Manufacturer
                    <select
                      value={brand}
                      onChange={(event) => {
                        setBrand(event.target.value);
                        setCarPage(1);
                      }}
                    >
                      <option value="">All manufacturers</option>
                      {brands.map((name) => (
                        <option key={name}>{name}</option>
                      ))}
                    </select>
                  </label>
                  <button
                    onClick={() => {
                      setSearch("");
                      setBrand("");
                      setCarPage(1);
                    }}
                  >
                    Clear
                  </button>
                </div>
                <div className="poc-heading poc-section-heading">
                  <h2>{brand || "All vehicles"}</h2>
                  <span>{carResults.length} matches</span>
                </div>
                <div className="poc-item-grid poc-vehicle-grid">
                  {carResults
                    .slice((carPage - 1) * 6, carPage * 6)
                    .map((car) => (
                      <article className="poc-panel poc-item" key={car.id}>
                        <button
                          className="poc-photo-button"
                          aria-label={"Open " + car.name}
                          onClick={() =>
                            setModal({ type: "vehicle", item: car })
                          }
                        >
                          <Picture item={car} />
                        </button>
                        <div className="poc-item-copy">
                          <span className="poc-kicker">
                            {car.brand} / {car.type}
                          </span>
                          <h3>{car.name}</h3>
                          <div className="poc-actions">
                            <button
                              onClick={() =>
                                setModal({ type: "vehicle", item: car })
                              }
                            >
                              View details
                            </button>
                            <button
                              aria-label={"Save " + car.name}
                              onClick={() => addPlan(car)}
                            >
                              {plan.some((item) => item.name === car.name)
                                ? "Saved ✓"
                                : "Save +"}
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                </div>
                {!carResults.length && (
                  <div className="poc-panel poc-empty">
                    <h2>No matching vehicles</h2>
                    <p>Try a shorter model name or another manufacturer.</p>
                  </div>
                )}
                <Pager
                  page={carPage}
                  total={carResults.length}
                  size={6}
                  onChange={setCarPage}
                  label="Vehicles"
                />
                <p className="poc-end">End of vehicle page {carPage}</p>
              </>
            )}
            {screen === "hub" && (
              <>
                <Title screen="hub" title="My plan">
                  <Status>
                    {plan.filter((item) => item.done).length} of {plan.length}{" "}
                    done
                  </Status>
                </Title>
                <div className="poc-panel">
                  <h2>Your next session, in order</h2>
                  <p>
                    Save an item from a report or the vehicle directory to keep
                    it here.
                  </p>
                  {!plan.length && (
                    <div className="poc-empty">
                      <h3>A fresh start</h3>
                      <p>Your checklist is empty.</p>
                      <Link className="poc-primary" to={queryLink("report")}>
                        Explore a weekly report →
                      </Link>
                    </div>
                  )}
                  {plan.slice((planPage - 1) * 5, planPage * 5).map((item) => (
                    <label
                      className={`poc-plan-row ${item.done ? "poc-done" : ""}`}
                      key={item.name}
                    >
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={(event) =>
                          setPlan((previous) =>
                            previous.map((row) =>
                              row.name === item.name
                                ? { ...row, done: event.target.checked }
                                : row,
                            ),
                          )
                        }
                      />
                      <span>
                        <strong>{item.name}</strong>
                        <small>
                          {item.detail || [item.brand, item.type].join(" · ")}
                        </small>
                      </span>
                    </label>
                  ))}
                  {plan.length > 0 && (
                    <Pager
                      page={planPage}
                      total={plan.length}
                      size={5}
                      onChange={setPlanPage}
                      label="My plan"
                    />
                  )}
                </div>
                <div className="poc-overview-grid">
                  <article className="poc-panel">
                    <h2>Rockstar account</h2>
                    <p>Manage your official connections with Rockstar.</p>
                    <External href="https://www.rockstargames.com/account/connections">
                      Open account connections
                    </External>
                  </article>
                  <article className="poc-panel">
                    <h2>Official news</h2>
                    <p>Read announcements at their original source.</p>
                    <External href="https://www.rockstargames.com/newswire">
                      Rockstar Newswire
                    </External>
                  </article>
                </div>
                {videoCard}
              </>
            )}
            {screen === "settings" && (
              <>
                <Title screen="settings" title="Settings" />
                <div className="poc-settings">
                  <details open className="poc-panel">
                    <summary>Appearance</summary>
                    <label>
                      App theme
                      <select
                        value={theme}
                        onChange={(event) => setTheme(event.target.value)}
                      >
                        <option value="vice">GTA VI · Vice City</option>
                        <option value="los">GTA V · Los Santos</option>
                      </select>
                    </label>
                    <p>Changes apply immediately throughout this POC.</p>
                  </details>
                  <details className="poc-panel">
                    <summary>Scan sources</summary>
                    <p>Choose which articles a scan checks.</p>
                    {sources.map(([name, url]) => (
                      <label className="poc-check" key={name}>
                        <input
                          type="checkbox"
                          checked={sourceChoices.includes(name)}
                          onChange={(event) =>
                            setSourceChoices((previous) =>
                              event.target.checked
                                ? [...previous, name]
                                : previous.filter((item) => item !== name),
                            )
                          }
                        />
                        <span>
                          {name}
                          <small>{new URL(url).hostname}</small>
                        </span>
                      </label>
                    ))}
                    <label>
                      Additional source URL
                      <input
                        type="url"
                        value={extraSource}
                        onChange={(event) => setExtraSource(event.target.value)}
                        placeholder="https://…"
                      />
                    </label>
                  </details>
                  <details className="poc-panel">
                    <summary>Email & delivery</summary>
                    <p>
                      Preview the destination used when you choose Email PDF.
                    </p>
                    <label>
                      Recipient email
                      <input
                        type="email"
                        value={emailRecipient}
                        onChange={(event) =>
                          setEmailRecipient(event.target.value)
                        }
                        placeholder="you@example.com"
                      />
                    </label>
                    <button
                      onClick={() =>
                        setNotice(
                          "Delivery preference preview saved for review.",
                        )
                      }
                    >
                      Save delivery preview
                    </button>
                  </details>
                  <details className="poc-panel">
                    <summary>Accessibility & motion</summary>
                    <label className="poc-check">
                      <input
                        type="checkbox"
                        checked={largeText}
                        onChange={(event) => setLargeText(event.target.checked)}
                      />
                      Larger text
                    </label>
                    <label className="poc-check">
                      <input
                        type="checkbox"
                        checked={reduceMotion}
                        onChange={(event) =>
                          setReduceMotion(event.target.checked)
                        }
                      />
                      Reduce motion
                    </label>
                  </details>
                  <details className="poc-panel">
                    <summary>About & review</summary>
                    <p>GTA Intel · 3.2 usability POC</p>
                    <p>
                      Weekly offers, source conflicts, scan progress, edits and
                      email delivery are simulated for this design review.
                      Vehicle metadata and game images use the existing
                      reference catalog.
                    </p>
                    <button onClick={() => setModal({ type: "feedback" })}>
                      Record a change request
                    </button>
                  </details>
                </div>
              </>
            )}
            <footer className="poc-page-footer">
              End of {screen === "report" ? "weekly report" : screen}{" "}
              <span>GTA Intel · by Omar Solanki</span>
            </footer>
          </main>
          <nav className="poc-bottom-nav" aria-label="Mobile navigation">
            {navigation.map(([id, label, icon]) => (
              <Link
                key={id}
                to={queryLink(id)}
                aria-current={navScreen === id ? "page" : undefined}
              >
                <span aria-hidden="true">{icon}</span>
                {label}
              </Link>
            ))}
          </nav>
        </>
      )}
      <dialog
        className="poc-modal"
        ref={dialog}
        aria-labelledby="poc-modal-title"
        onClose={() => {
          setModal(null);
          lastFocus.current?.focus();
        }}
      >
        <div className="poc-heading">
          <h2 id="poc-modal-title">
            {
              {
                vehicle: modal?.item?.name,
                edit: "Edit this report",
                email: "Email PDF",
                conflict: "A claim needs review",
                sources: "Sources & dates",
                run: "Run details",
                feedback: "Change request",
                garage:
                  garages.find((garage) => garage.id === modal?.garageId)
                    ?.name || "Garage",
              }[modal?.type]
            }
          </h2>
          <button
            autoFocus
            aria-label="Close dialog"
            onClick={() => setModal(null)}
          >
            ×
          </button>
        </div>
        {modal?.type === "garage" && (
          <GarageContents
            key={modal.garageId}
            garage={garages.find((garage) => garage.id === modal.garageId)}
          />
        )}
        {modal?.type === "vehicle" && (
          <>
            <Picture item={modal.item} />
            <dl className="poc-specs">
              {[
                ["Manufacturer", modal.item.brand],
                ["Class", modal.item.type],
                ["Seats", modal.item.seats],
                ["Model ID", modal.item.id],
                ...Object.entries(vehicleSpec?.fields || {}),
                ...Object.entries(vehicleSpec?.performance || {}).map(
                  ([name, value]) => [name, `${value} / 100`],
                ),
                ["Durability", "No verified rating in the reference source"],
              ].map(([key, value]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{value || "Not listed"}</dd>
                </div>
              ))}
            </dl>
            {vehicleSpec?.source_url && (
              <External href={vehicleSpec.source_url}>
                Specification source
              </External>
            )}
            <External href="https://docs.fivem.net/docs/game-references/vehicle-references/vehicle-models/">
              Game vehicle reference
            </External>
            <button
              className="poc-primary"
              onClick={() => {
                addPlan(modal.item);
                setModal(null);
              }}
            >
              Save to My plan
            </button>
          </>
        )}
        {modal?.type === "edit" && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setRevisions((previous) => ({
                ...previous,
                [reportId]: correction,
              }));
              setModal(null);
              setNotice("Revision 2 saved to this sample report.");
            }}
          >
            <p>
              {reportId} · {selectedRun.week}
            </p>
            <label>
              Requested correction
              <textarea
                required
                value={correction}
                onChange={(event) => setCorrection(event.target.value)}
                placeholder="Describe the item, correction, and supporting source…"
              />
            </label>
            <p className="poc-muted">
              This review saves a visible correction note. Production editing
              rules will be connected after approval.
            </p>
            <button className="poc-primary">Save sample revision</button>
          </form>
        )}
        {modal?.type === "email" && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setModal(null);
              setNotice(
                "Email delivery preview complete. No message was sent.",
              );
            }}
          >
            <p>
              {reportId} · Revision {revisions[reportId] ? 2 : 1} ·{" "}
              {selectedRun.week}
            </p>
            <label>
              Send to
              <input
                required
                type="email"
                value={emailRecipient}
                onChange={(event) => setEmailRecipient(event.target.value)}
                placeholder="you@example.com"
              />
            </label>
            <p>Attachment · GTA-Intel-{reportId}.pdf</p>
            <p className="poc-muted">Delivery simulation for this POC.</p>
            <button className="poc-primary">Preview email delivery</button>
          </form>
        )}
        {modal?.type === "sources" && (
          <>
            <p>
              Report {reportId} · Update period {selectedRun.week}
            </p>
            <p>
              Each claim keeps its source, observation date and eligibility.
              Entries for another week remain excluded from the selected report.
            </p>
            {sources.map(([name, url]) => (
              <p key={name}>
                <External href={url}>{name}</External>
              </p>
            ))}
            <Status>POC sample · Claims await live verification</Status>
          </>
        )}
        {modal?.type === "conflict" && (
          <>
            <p>Prize Ride · Source disagreement</p>
            <div className="poc-conflict">
              <div>
                <strong>Sample source A</strong>
                <p>Vapid Clique</p>
              </div>
              <div>
                <strong>Sample source B</strong>
                <p>Clique Wagon</p>
              </div>
            </div>
            <p>
              Keep both source claims visible until a dated game or official
              source confirms the model.
            </p>
            <button
              className="poc-primary"
              onClick={() => {
                setCorrection(
                  "Confirm the Prize Ride model against the dated in-game update.",
                );
                setModal({ type: "edit" });
              }}
            >
              Request a correction
            </button>
          </>
        )}
        {modal?.type === "run" && (
          <>
            <Status>{modal.run.status}</Status>
            <p>
              {modal.run.id} · {modal.run.week}
            </p>
            <p>
              {modal.run.status === "Failed"
                ? "The source timed out at the collection stage. No partial report was published."
                : "Cancelled by the user before extraction finished."}
            </p>
            <Link
              className="poc-primary"
              to={queryLink("scan")}
              onClick={() => setModal(null)}
            >
              Start a fresh scan →
            </Link>
          </>
        )}
        {modal?.type === "feedback" && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const text = new FormData(event.currentTarget).get("feedback");
              const file = new Blob([String(text)], { type: "text/plain" });
              const url = URL.createObjectURL(file);
              const link = document.createElement("a");
              link.href = url;
              link.download = "GTA-Intel-POC-change-request.txt";
              link.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
              setModal(null);
              setNotice("Your change request was downloaded.");
            }}
          >
            <label>
              Requested changes
              <textarea
                required
                name="feedback"
                placeholder="Screen, issue, and requested change…"
              />
            </label>
            <button className="poc-primary">Download change request</button>
          </form>
        )}
      </dialog>
    </div>
  );
}
