import { useEffect, useState } from "react";
import api from "../api/client.js";
export default function WeeklyVideo({ reportId }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    api
      .get("/history/" + encodeURIComponent(reportId) + "/weekly-video", {
        signal: controller.signal,
      })
      .then(({ data }) => setData(data))
      .catch((error) => {
        if (!controller.signal.aborted)
          setError(
            error.response?.data?.error || "Video information is unavailable.",
          );
      });
    return () => controller.abort();
  }, [reportId]);
  return (
    <section className="poc-panel poc-video">
      <div className="poc-video-symbol" aria-hidden="true">
        ▶
      </div>
      <div>
        <h3>Weekly video briefing</h3>
        {!data && !error && <p role="status">Checking for a dated briefing…</p>}
        {error && <p role="status">{error}</p>}
        {data?.item ? (
          <>
            <p>{data.item.title}</p>
            <a href={data.item.url} target="_blank" rel="noreferrer">
              Watch {data.item.creator} on YouTube ↗
            </a>
            <p className="muted-note">{data.message}</p>
          </>
        ) : (
          data && (
            <>
              <p>{data.message}</p>
              <a href={data.channel_url} target="_blank" rel="noreferrer">
                {data.creator} · Latest uploads ↗
              </a>
            </>
          )
        )}
      </div>
    </section>
  );
}
