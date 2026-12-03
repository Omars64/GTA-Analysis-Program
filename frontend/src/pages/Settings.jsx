import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { version } from "../../package.json";
import api from "../api/client.js";
import {
  applyTheme,
  getTheme,
  applyAccessibility,
  getAccessibility,
} from "../theme.js";
import PasskeySettings from "../components/PasskeySettings.jsx";
import PageTitle from "../components/PageTitle.jsx";

function SettingsSection({ title, children, open = false }) {
  return (
    <details
      className="glass-panel review-disclosure settings-section"
      open={open}
    >
      <summary>{title}</summary>
      <div className="disclosure-content">{children}</div>
    </details>
  );
}

export default function Settings() {
  const [settings, setSettings] = useState(null);
  const [capabilities, setCapabilities] = useState(null);
  const [theme, setTheme] = useState(getTheme);
  const [accessibility, setAccessibility] = useState(getAccessibility);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState(0);
  const [delivery, setDelivery] = useState(null);
  const [deliveryStatus, setDeliveryStatus] = useState("");
  const [savingDelivery, setSavingDelivery] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    Promise.all(
      ["/settings", "/capabilities"].map((path) =>
        api.get(path, { signal: controller.signal }),
      ),
    )
      .then(([preferences, features]) => {
        setSettings(preferences.data);
        setCapabilities(features.data);
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setError(
            e.response?.data?.error || "Could not load scan preferences.",
          );
      });
    return () => controller.abort();
  }, [retry]);

  function readDelivery(data) {
    const notifications = data.notifications || {};
    setDelivery({
      ...notifications,
      email_recipients: (notifications.email_recipients || []).join(", "),
    });
  }

  useEffect(() => {
    const controller = new AbortController();
    api
      .get("/workspace", { signal: controller.signal })
      .then(({ data }) => readDelivery(data))
      .catch(() => {
        if (!controller.signal.aborted)
          setDeliveryStatus("Delivery preferences could not be loaded.");
      });
    return () => controller.abort();
  }, []);

  function update(key, value) {
    setSettings((current) => ({ ...current, [key]: value }));
  }
  function updateAccessibility(key, value) {
    const next = { ...accessibility, [key]: value };
    setAccessibility(next);
    applyAccessibility(next);
  }
  function updateDelivery(key, value) {
    setDelivery((current) => ({ ...current, [key]: value }));
  }

  async function saveDelivery() {
    setSavingDelivery(true);
    setDeliveryStatus("");
    try {
      const notifications = {
        ...delivery,
        email_recipients: delivery.email_recipients
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
      };
      const { data } = await api.put("/workspace", { notifications });
      readDelivery(data);
      setDeliveryStatus("Delivery preferences saved.");
    } catch (e) {
      setDeliveryStatus(
        e.response?.data?.error || "Could not save delivery preferences.",
      );
    } finally {
      setSavingDelivery(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const { data } = await api.put("/settings", settings);
      setSettings(data);
      setMessage("Settings saved.");
    } catch (e) {
      setError(e.response?.data?.error || "Could not save settings.");
    } finally {
      setSaving(false);
    }
  }

  async function browse() {
    try {
      const { data } = await api.post("/system/select-output-directory");
      if (data.output_directory)
        update("output_directory", data.output_directory);
    } catch {
      setError("Folder picker unavailable. Enter the path manually.");
    }
  }

  return (
    <div className="dashboard-stack">
      <PageTitle
        title="Settings"
        purpose="Manage appearance, scan sources, reports, delivery, and device passkeys. Each group controls its own part of GTA Intel."
      />
      <SettingsSection
        title="Security & passkeys"
        open={new URLSearchParams(window.location.search).has("security")}
      >
        <PasskeySettings />
      </SettingsSection>
      <form className="settings-groups" onSubmit={save} noValidate>
        <SettingsSection title="Appearance" open>
          <label>
            App theme
            <select
              value={theme}
              onChange={(event) => {
                applyTheme(event.target.value);
                setTheme(event.target.value);
              }}
            >
              <option value="gta6">GTA VI · Vice City</option>
              <option value="gta5">GTA V · Los Santos</option>
            </select>
          </label>
          <p className="muted-note">
            Applies immediately on this device. Weekly reports cover GTA Online
            in either theme.
          </p>
        </SettingsSection>
        <SettingsSection title="Accessibility">
          <label className="checkbox-line">
            <input
              type="checkbox"
              checked={Boolean(accessibility.largeText)}
              onChange={(event) =>
                updateAccessibility("largeText", event.target.checked)
              }
            />{" "}
            Larger text
          </label>
          <label className="checkbox-line">
            <input
              type="checkbox"
              checked={Boolean(accessibility.reduceMotion)}
              onChange={(event) =>
                updateAccessibility("reduceMotion", event.target.checked)
              }
            />{" "}
            Reduce animation
          </label>
          <p className="muted-note">
            Saved on this device. Your system's reduced-motion preference is
            also respected.
          </p>
        </SettingsSection>
        {settings && (
          <>
            <SettingsSection title="Weekly scan sources">
              <label>
                Source URLs, one per line
                <textarea
                  rows="5"
                  value={(settings.source_urls || []).join("\n")}
                  onChange={(event) =>
                    update("source_urls", event.target.value.split("\n"))
                  }
                />
              </label>
            </SettingsSection>
            <SettingsSection title="Scan reliability">
              <div className="settings-two">
                <label>
                  Source retry attempts
                  <input
                    type="number"
                    min="1"
                    max="3"
                    value={settings.source_retries}
                    onChange={(event) =>
                      update("source_retries", Number(event.target.value))
                    }
                  />
                </label>
                <label>
                  Request timeout in seconds
                  <input
                    type="number"
                    min="5"
                    max="60"
                    value={settings.request_timeout}
                    onChange={(event) =>
                      update("request_timeout", Number(event.target.value))
                    }
                  />
                </label>
              </div>
            </SettingsSection>
            <SettingsSection title="Reports and storage">
              <label>
                Number of recent reports to show
                <input
                  type="number"
                  min="1"
                  max="200"
                  value={settings.history_limit}
                  onChange={(event) =>
                    update("history_limit", Number(event.target.value))
                  }
                />
              </label>
              <label className="checkbox-line">
                <input
                  type="checkbox"
                  checked={settings.generate_pdf}
                  onChange={(event) =>
                    update("generate_pdf", event.target.checked)
                  }
                />{" "}
                Generate PDF exports
              </label>
              <label className="checkbox-line">
                <input
                  type="checkbox"
                  checked={settings.save_json}
                  onChange={(event) =>
                    update("save_json", event.target.checked)
                  }
                />{" "}
                Generate JSON exports
              </label>
              {capabilities?.cloud ? (
                <p className="muted-note">
                  Hosted report files download through your device.
                </p>
              ) : (
                <>
                  <label htmlFor="settings-output">Output folder</label>
                  <div className="input-action">
                    <input
                      id="settings-output"
                      value={settings.output_directory}
                      onChange={(event) =>
                        update("output_directory", event.target.value)
                      }
                    />
                    {capabilities?.native_folder_picker && (
                      <button type="button" onClick={browse}>
                        Browse
                      </button>
                    )}
                  </div>
                </>
              )}
            </SettingsSection>
          </>
        )}
        <SettingsSection title="Notifications and delivery">
          <p className="muted-note">
            {capabilities?.email_configured
              ? "Report email is configured."
              : "Report email requires server configuration."}
          </p>
          {delivery && (
            <>
              <label className="checkbox-line">
                <input
                  type="checkbox"
                  checked={Boolean(delivery.email_enabled)}
                  onChange={(event) =>
                    updateDelivery("email_enabled", event.target.checked)
                  }
                />{" "}
                Enable weekly email digest
              </label>
              <label>
                Email recipients
                <input
                  value={delivery.email_recipients}
                  onChange={(event) =>
                    updateDelivery("email_recipients", event.target.value)
                  }
                  placeholder="Separate addresses with commas"
                />
              </label>
              <label className="checkbox-line">
                <input
                  type="checkbox"
                  checked={Boolean(delivery.discord_enabled)}
                  onChange={(event) =>
                    updateDelivery("discord_enabled", event.target.checked)
                  }
                />{" "}
                Enable weekly Discord digest
              </label>
              <label>
                Discord webhook
                <input
                  type="password"
                  value={delivery.discord_webhook || ""}
                  onChange={(event) =>
                    updateDelivery("discord_webhook", event.target.value)
                  }
                  placeholder={
                    delivery.discord_webhook_configured
                      ? "Configured · enter a new URL to replace it"
                      : "https://discord.com/api/webhooks/…"
                  }
                  autoComplete="new-password"
                />
              </label>
              <div>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={saveDelivery}
                  disabled={savingDelivery}
                >
                  {savingDelivery ? "Saving…" : "Save delivery preferences"}
                </button>
              </div>
            </>
          )}
          {deliveryStatus && (
            <p role="status" className="muted-note">
              {deliveryStatus}
            </p>
          )}
          <Link to="/hub" className="text-button">
            Open Intel Hub for manual deliveries →
          </Link>
        </SettingsSection>
        <SettingsSection title="About GTA Intel">
          <p>Version {version}</p>
          <p className="muted-note">
            GTA Intel is an unofficial fan project. Use your browser’s Install
            app option to add the desktop shortcut.
          </p>
        </SettingsSection>
        {settings && (
          <div>
            <button className="primary-btn" disabled={saving}>
              {saving ? "Saving…" : "Save scan and report settings"}
            </button>
          </div>
        )}
        {!settings && !error && (
          <p role="status">Loading scan and report settings…</p>
        )}
        {error && (
          <div className="error-banner" role="alert">
            {error}
            {!settings && (
              <button
                type="button"
                onClick={() => setRetry((value) => value + 1)}
              >
                Retry
              </button>
            )}
          </div>
        )}
        {message && (
          <p className="notice-banner" role="status">
            {message}
          </p>
        )}
      </form>
    </div>
  );
}
