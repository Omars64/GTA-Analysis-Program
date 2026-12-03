import { useEffect, useState } from "react";
import api from "../api/client.js";
import Pagination from "./Pagination.jsx";
export default function SavedPlan() {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    api
      .get("/plan/items", { signal: controller.signal })
      .then(({ data }) => setItems(data.items))
      .catch((error) => {
        if (!controller.signal.aborted)
          setError(
            error.response?.data?.error || "Your plan could not be loaded.",
          );
      });
    return () => controller.abort();
  }, []);
  async function toggle(item) {
    setBusy(true);
    setError("");
    try {
      setItems(
        (await api.put("/plan/items/" + item.id, { done: !item.done })).data
          .items,
      );
    } catch (error) {
      setError(error.response?.data?.error || "Could not update the plan.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="poc-panel">
      <h2>Your next session</h2>
      <p>
        {items.filter((item) => item.done).length} of {items.length} complete
      </p>
      {error && <p role="alert">{error}</p>}
      {!items.length && (
        <p>
          Save entries from a report or the vehicle directory to build a
          checklist.
        </p>
      )}
      {items.slice((page - 1) * 5, page * 5).map((item) => (
        <label
          key={item.id}
          className={"poc-plan-row " + (item.done ? "poc-done" : "")}
        >
          <input
            type="checkbox"
            checked={item.done}
            disabled={busy}
            onChange={() => toggle(item)}
          />
          <span>
            <strong>{item.title}</strong>
            <small>
              {item.source.startsWith("vehicle:")
                ? "Vehicle directory"
                : item.source
                  ? "Saved report " + item.source.slice(0, 8)
                  : "Your checklist"}
            </small>
          </span>
        </label>
      ))}
      <Pagination
        page={page}
        size={5}
        total={items.length}
        onChange={setPage}
        label="My plan"
      />
    </section>
  );
}
