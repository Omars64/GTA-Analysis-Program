import { useState } from "react";
import api, { exportUrl } from "../api/client.js";
import InfoDialog from "./InfoDialog.jsx";
import Pagination from "./Pagination.jsx";

export default function ReportEditor({ report, onSave, emailConfigured }) {
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState([]);
  const [note, setNote] = useState("");
  const [recipient, setRecipient] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [delivery, setDelivery] = useState(null);
  const [emailOpen, setEmailOpen] = useState(false);
  const [editPage, setEditPage] = useState(1);
  async function save() {
    setBusy(true);
    setMessage("");
    try {
      const edits = rows
        .map((r, index) => ({
          index,
          category: r.category,
          item: r.item,
          details: r.details || "",
        }))
        .filter((r, i) =>
          ["category", "item", "details"].some(
            (k) => r[k] !== (report.items[i][k] || ""),
          ),
        );
      const { data } = await api.put(`/history/${report.id}`, {
        revision: report.revision || 0,
        edits,
        note,
      });
      onSave(data);
      setEditing(false);
      setDelivery(null);
      setMessage("Corrections saved. Downloads and email use this revision.");
    } catch (e) {
      setMessage(e.response?.data?.error || e.message);
    } finally {
      setBusy(false);
    }
  }
  async function send() {
    setBusy(true);
    setMessage("");
    const requestId = delivery || crypto.randomUUID();
    setDelivery(requestId);
    try {
      const { data } = await api.post(`/history/${report.id}/email`, {
        recipients: recipient
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean),
        requestId,
      });
      setMessage(
        data.status === "sent"
          ? "Email accepted by the mail server."
          : "Delivery is still pending.",
      );
    } catch (e) {
      setMessage(
        e.response?.data?.error ||
          "Delivery could not be confirmed. Retry checks the same delivery.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="glass-panel control-panel">
      <div className="report-editor-heading">
        <h3>Report actions</h3>
        <InfoDialog title="Report editing and exports">
          <p>
            Revision {report.revision || 0}. Corrections keep the original
            evidence. Exports use the saved revision.
          </p>
          {!emailConfigured && <p>Email delivery needs SMTP configuration.</p>}
        </InfoDialog>
      </div>
      <div className="export-actions report-actions">
        <button
          onClick={() => {
            setRows((report.items || []).map((r) => ({ ...r })));
            setEditPage(1);
            setEditing(!editing);
          }}
          disabled={busy}
        >
          {editing ? "Cancel editing" : "Edit report"}
        </button>
        {!editing && (
          <>
            {(report.exports?.pdf ?? report.pdf_path) && (
              <a href={exportUrl(report.id, "pdf")}>Download PDF</a>
            )}
            {(report.exports?.json ?? report.json_path) && (
              <a href={exportUrl(report.id, "json")}>Download JSON</a>
            )}
          </>
        )}
        <button
          onClick={() => setEmailOpen((v) => !v)}
          aria-expanded={emailOpen}
          disabled={busy || editing || !emailConfigured}
        >
          Email PDF
        </button>
      </div>
      {editing && (
        <>
          {rows.slice((editPage - 1) * 5, editPage * 5).map((row, offset) => {
            const i = (editPage - 1) * 5 + offset;
            return (
              <fieldset className="report-row-editor" key={i}>
                <legend>Item {i + 1}</legend>
                {["category", "item", "details"].map((key) => (
                  <label key={key}>
                    {key}
                    <textarea
                      rows={key === "details" ? 2 : 1}
                      maxLength={2000}
                      value={row[key] || ""}
                      onChange={(e) =>
                        setRows((current) =>
                          current.map((r, j) =>
                            j === i ? { ...r, [key]: e.target.value } : r,
                          ),
                        )
                      }
                    />
                  </label>
                ))}
              </fieldset>
            );
          })}
          <Pagination
            page={editPage}
            size={5}
            total={rows.length}
            onChange={setEditPage}
            label="Report editing"
          />
          <label>
            Describe your changes
            <textarea
              maxLength={2000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <button className="primary-btn" onClick={save} disabled={busy}>
            Save corrections
          </button>
        </>
      )}
      {emailOpen && (
        <div className="report-email">
          <label>
            Email this saved report
            <input
              aria-label="Report email recipients"
              placeholder="Recipient email, or comma-separated recipients"
              value={recipient}
              onChange={(e) => {
                setRecipient(e.target.value);
                setDelivery(null);
              }}
            />
          </label>
          <button
            className="primary-btn"
            onClick={send}
            disabled={busy || editing || !recipient.trim()}
          >
            {busy ? "Sending…" : "Send report"}
          </button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
