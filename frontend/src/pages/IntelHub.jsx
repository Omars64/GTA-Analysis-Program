import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client.js";
import InfoDialog from "../components/InfoDialog.jsx";
import SavedPlan from "../components/SavedPlan.jsx";
import PageTitle from "../components/PageTitle.jsx";
import Pagination from "../components/Pagination.jsx";

const split = (value) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
const join = (value) => (value || []).join(", ");
const listKeys = ["garage", "wishlist", "businesses", "checklist"];
const reviewMode = import.meta.env.MODE === "review";

function asForm(data) {
  return {
    ...data,
    ...Object.fromEntries(listKeys.map((key) => [key, join(data[key])])),
    notifications: {
      ...data.notifications,
      email_recipients: join(data.notifications?.email_recipients),
    },
  };
}

export default function IntelHub() {
  const [newsPage, setNewsPage] = useState(1);
  const [profile, setProfile] = useState(null);
  const [plan, setPlan] = useState(null);
  const [news, setNews] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendingCrew, setSendingCrew] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    api
      .get("/workspace", options)
      .then(({ data }) => setProfile(asForm(data)))
      .catch((e) => {
        if (!controller.signal.aborted)
          setError(
            e.response?.data?.error || "The profile could not be opened.",
          );
      });
    api
      .get("/plan", options)
      .then(({ data }) => setPlan(data))
      .catch(() => {});
    api
      .get("/news", options)
      .then(({ data }) => setNews(data))
      .catch(() => {});
    return () => controller.abort();
  }, []);
  function patch(key, value) {
    setProfile((current) => ({ ...current, [key]: value }));
  }
  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const payload = {
        ...profile,
        ...Object.fromEntries(
          listKeys.map((key) => [key, split(profile[key])]),
        ),
        notifications: {
          ...profile.notifications,
          email_recipients: split(profile.notifications.email_recipients),
        },
      };
      const { data } = await api.put("/workspace", payload);
      setProfile(asForm(data));
      setMessage("Private profile saved.");
      api
        .get("/plan")
        .then((response) => setPlan(response.data))
        .catch(() => {});
    } catch (e) {
      setError(e.response?.data?.error || e.message);
    } finally {
      setSaving(false);
    }
  }
  async function sendDigest() {
    setSending(true);
    setMessage("");
    setError("");
    try {
      const { data } = await api.post("/notifications/send");
      setMessage(data.message);
    } catch (e) {
      setError(e.response?.data?.error || e.message);
    } finally {
      setSending(false);
    }
  }
  async function sendCrew() {
    setSendingCrew(true);
    setMessage("");
    setError("");
    try {
      await api.post("/crew/send");
      setMessage("Crew plan posted to Discord.");
    } catch (e) {
      setError(e.response?.data?.error || e.message);
    } finally {
      setSendingCrew(false);
    }
  }
  if (!profile)
    return error ? (
      <p role="alert" className="error-banner">
        {error}
      </p>
    ) : (
      <div className="empty-state glass-panel" role="status">
        Loading Intel Hub…
      </div>
    );
  const notifications = profile.notifications || {};
  const crew = profile.crew || {};
  return (
    <div className="dashboard-stack">
      <PageTitle
        title="My plan"
        purpose="Keep a saved checklist for your next session, track your wishlist, manage owned businesses, and organize crew sessions. Open details to see the source of a suggestion."
      />
      <SavedPlan />
      <section className="workspace-heading">
        <div>
          <h2>Profile and suggestions</h2>
        </div>
        <InfoDialog title="About your profile">
          <p>
            Separate list entries with commas. Weekly suggestions use your saved
            profile and the latest report.{" "}
            {reviewMode && "External delivery is disabled in the review."}
          </p>
        </InfoDialog>
      </section>
      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}
      <form onSubmit={save} className="hub-grid">
        <details className="glass-panel review-disclosure">
          <summary>Wishlist, businesses and play style</summary>
          <div className="disclosure-content">
            <Link to="/garages" className="text-button">
              Open my garage list →
            </Link>
            <label>
              Legacy owned-vehicle notes
              <input
                value={profile.garage}
                onChange={(e) => patch("garage", e.target.value)}
                placeholder="Zentorno, Oppressor Mk II"
              />
            </label>
            <label>
              Wishlist
              <input
                value={profile.wishlist}
                onChange={(e) => patch("wishlist", e.target.value)}
                placeholder="Turismo Omaggio, Toreador"
              />
            </label>
            <label>
              Businesses and properties
              <input
                value={profile.businesses}
                onChange={(e) => patch("businesses", e.target.value)}
                placeholder="Agency, Nightclub, Acid Lab"
              />
            </label>
            <div className="settings-two">
              <label>
                Platform
                <select
                  value={profile.platform}
                  onChange={(e) => patch("platform", e.target.value)}
                >
                  <option>PC</option>
                  <option>PlayStation</option>
                  <option>Xbox</option>
                </select>
              </label>
              <label>
                Style
                <select
                  value={profile.play_style}
                  onChange={(e) => patch("play_style", e.target.value)}
                >
                  <option>Solo</option>
                  <option>Crew</option>
                </select>
              </label>
            </div>
            <label>
              Hours available this week
              <input
                type="number"
                min="1"
                max="24"
                value={profile.available_hours}
                onChange={(e) =>
                  patch("available_hours", Number(e.target.value))
                }
              />
            </label>
          </div>
        </details>
        <details className="glass-panel review-disclosure">
          <summary>Weekly suggestions</summary>
          <div className="disclosure-content">
            <div className="report-editor-heading">
              <h3>Weekly checklist</h3>
              <InfoDialog title="Weekly suggestions">
                <p>
                  {plan?.note ||
                    "Scan the latest week to get report-based suggestions."}
                </p>
              </InfoDialog>
            </div>
            {plan?.tasks?.map((task, index) => (
              <div className="category-heading" key={`${task.title}-${index}`}>
                <strong>{task.title}</strong>
                <InfoDialog title={task.title}>
                  <p>{task.details}</p>
                  <p className="muted-note">{task.source}</p>
                </InfoDialog>
              </div>
            ))}
            <label>
              Add checklist items
              <input
                value={profile.checklist}
                onChange={(e) => patch("checklist", e.target.value)}
                placeholder="Buy supplies, claim prize ride"
              />
            </label>
          </div>
        </details>
        <details className="glass-panel review-disclosure">
          <summary>Crew session</summary>
          <div className="disclosure-content">
            <label>
              Session name
              <input
                value={crew.name}
                onChange={(e) =>
                  patch("crew", { ...crew, name: e.target.value })
                }
                placeholder="Thursday heist prep"
              />
            </label>
            <label>
              Date and time
              <input
                type="datetime-local"
                value={crew.date}
                onChange={(e) =>
                  patch("crew", { ...crew, date: e.target.value })
                }
              />
            </label>
            <label>
              Notes
              <textarea
                rows="3"
                value={crew.notes}
                onChange={(e) =>
                  patch("crew", { ...crew, notes: e.target.value })
                }
                placeholder="Activities, roles, time limit"
              />
            </label>
            <label>
              Discord invite URL
              <input
                type="url"
                value={crew.discord_url}
                onChange={(e) =>
                  patch("crew", { ...crew, discord_url: e.target.value })
                }
                placeholder="https://discord.gg/your-server"
              />
            </label>
            <button
              className="secondary-btn"
              type="button"
              onClick={sendCrew}
              disabled={sendingCrew}
            >
              {sendingCrew ? "Posting…" : "Post crew plan to Discord"}
            </button>
          </div>
        </details>
        <details className="glass-panel review-disclosure">
          <summary>Email & Discord delivery</summary>
          <div className="disclosure-content">
            {reviewMode && (
              <p className="muted-note">
                External delivery is disabled in the review.
              </p>
            )}
            <label className="checkbox-line">
              <input
                type="checkbox"
                checked={Boolean(notifications.email_enabled)}
                onChange={(e) =>
                  patch("notifications", {
                    ...notifications,
                    email_enabled: e.target.checked,
                  })
                }
              />{" "}
              Email my weekly PDF digest
            </label>
            <label>
              Recipients
              <input
                value={notifications.email_recipients}
                onChange={(e) =>
                  patch("notifications", {
                    ...notifications,
                    email_recipients: e.target.value,
                  })
                }
                placeholder="you@example.com"
              />
            </label>
            <label className="checkbox-line">
              <input
                type="checkbox"
                checked={Boolean(notifications.discord_enabled)}
                onChange={(e) =>
                  patch("notifications", {
                    ...notifications,
                    discord_enabled: e.target.checked,
                  })
                }
              />{" "}
              Post the weekly link to Discord
            </label>
            <label>
              Discord webhook URL
              <input
                type="url"
                value={notifications.discord_webhook || ""}
                onChange={(e) =>
                  patch("notifications", {
                    ...notifications,
                    discord_webhook: e.target.value,
                  })
                }
                placeholder={
                  notifications.discord_webhook_configured
                    ? "Configured — enter a new URL to replace it"
                    : "https://discord.com/api/webhooks/…"
                }
              />
            </label>
            <button
              className="secondary-btn"
              type="button"
              onClick={sendDigest}
              disabled={sending || reviewMode}
            >
              {sending ? "Sending…" : "Send saved digest now"}
            </button>
          </div>
        </details>
        <div className="hub-actions">
          <button className="primary-btn" type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save profile"}
          </button>
        </div>
        {message && (
          <p className="notice-banner" role="status">
            {message}
          </p>
        )}
      </form>
      <section className="glass-panel hub-card">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">ROCKSTAR NEWSWIRE</span>
            <h3>Official GTA news</h3>
          </div>
          <a
            className="secondary-btn"
            href="https://www.rockstargames.com/newswire"
            target="_blank"
            rel="noreferrer"
          >
            OPEN NEWSWIRE ↗
          </a>
        </div>
        {news?.items?.length ? (
          <div className="news-list">
            {news.items.slice((newsPage - 1) * 5, newsPage * 5).map((item) => (
              <a
                key={item.url}
                href={item.url}
                target="_blank"
                rel="noreferrer"
              >
                <strong>{item.title}</strong>
                <small>{item.date || "Rockstar Newswire"} ↗</small>
              </a>
            ))}
          </div>
        ) : (
          <p className="muted-note">
            Newswire items are unavailable right now; the official link remains
            available above.
          </p>
        )}
        {news?.items?.length > 0 && (
          <Pagination
            page={newsPage}
            total={news.items.length}
            size={5}
            onChange={setNewsPage}
            label="Newswire"
          />
        )}
        {news?.stale && (
          <p className="muted-note">Showing the last cached Newswire index.</p>
        )}
      </section>
      <section className="hub-links">
        <Link to="/vehicles" className="glass-panel feature-link">
          <span className="eyebrow">DATABASE</span>
          <strong>Browse and compare vehicles →</strong>
        </Link>
        <Link to="/history" className="glass-panel feature-link">
          <span className="eyebrow">HISTORY</span>
          <strong>Review discount history and saved scans →</strong>
        </Link>
        <a
          href="https://www.rockstargames.com/account/connections"
          target="_blank"
          rel="noreferrer"
          className="glass-panel feature-link"
        >
          <span className="eyebrow">ACCOUNT</span>
          <strong>Manage official Rockstar account connections ↗</strong>
        </a>
      </section>
    </div>
  );
}
