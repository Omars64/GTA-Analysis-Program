import { useState } from "react";
import InfoDialog from "./InfoDialog.jsx";
import { isVehicleItem, mediaForItem } from "../activityMedia.js";
import GroundedImage from "./GroundedImage.jsx";
import Pagination from "./Pagination.jsx";
import api from "../api/client.js";

function ItemPicture({ photos, vehicle, large = false, cover = false }) {
  const [failed, setFailed] = useState([]);
  const photo = photos.find((candidate) => !failed.includes(candidate.url));
  const source = photo?.source_url;
  if (cover && !photo) return null;
  return (
    <>
      <div
        className={`item-picture ${large ? "dialog-picture" : cover ? "category-photo" : "row-art"} ${vehicle && photo ? "vehicle-stage" : ""}`}
        aria-hidden={large ? undefined : true}
      >
        {photo &&
          (vehicle ? (
            <GroundedImage
              key={photo.url}
              src={photo.url}
              alt=""
              onError={() => setFailed((current) => [...current, photo.url])}
            />
          ) : (
            <img
              key={photo.url}
              loading="lazy"
              src={photo.url}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setFailed((current) => [...current, photo.url])}
            />
          ))}
        {!photo && !large && <small className="missing-thumb">No photo</small>}
      </div>
      {large && (
        <p className="muted-note">
          {photo && /^https?:\/\//i.test(source || "") ? (
            <a href={source} target="_blank" rel="noreferrer">
              {photo.label} ↗
            </a>
          ) : photo ? (
            photo.label
          ) : (
            "Photo unavailable"
          )}
        </p>
      )}
    </>
  );
}

function Category({ category, items, reportId }) {
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState("");
  async function saveItem(row) {
    try {
      await api.post("/plan/items", { title: row.item, source: reportId });
      setMessage(row.item + " saved to My plan.");
    } catch (error) {
      setMessage(error.response?.data?.error || "Could not save this item.");
    }
  }
  const entries = items.map((row) => ({
    row,
    photos: mediaForItem(row),
    vehicle: isVehicleItem(row),
  }));
  const cover = entries.find((entry) => entry.photos.length);
  return (
    <section className="review-category glass-panel">
      {cover && (
        <ItemPicture photos={cover.photos} vehicle={cover.vehicle} cover />
      )}
      <div className="review-category-body">
        <div className="category-heading">
          <h3>{category}</h3>
          <span>{items.length}</span>
        </div>
        <ul className="category-items">
          {entries
            .slice((page - 1) * 4, page * 4)
            .map(({ row, photos, vehicle }, i) => {
              const links = [
                ...new Set(
                  (row.source_urls || [row.source_url]).filter((url) =>
                    /^https?:\/\//i.test(url || ""),
                  ),
                ),
              ];
              return (
                <li key={`${row.item}-${i}`}>
                  <div className="row-label">
                    <ItemPicture photos={photos} vehicle={vehicle} />
                    <div>
                      <strong>{row.item || "Untitled item"}</strong>
                      <p>{row.details}</p>
                      {reportId && (
                        <button
                          className="text-button"
                          onClick={() => saveItem(row)}
                        >
                          + Save to My plan
                        </button>
                      )}
                    </div>
                  </div>
                  <InfoDialog title={row.item || "Report item"}>
                    <ItemPicture photos={photos} vehicle={vehicle} large />
                    <p className="eyebrow">{category}</p>
                    <p>
                      {row.details ||
                        "The source did not provide additional details."}
                    </p>
                    <p className="muted-note">
                      {row.verified ? "Matched across sources" : "Source claim"}
                      {row.source_count
                        ? ` · ${row.source_count} source(s)`
                        : ""}
                    </p>
                    {row.variants?.length > 1 && (
                      <details>
                        <summary>Compare source wording</summary>
                        <ul>
                          {row.variants.map((variant, index) => (
                            <li key={index}>
                              {typeof variant === "string"
                                ? variant
                                : JSON.stringify(variant)}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    <ul className="detail-links">
                      {links.map((url, index) => (
                        <li key={url}>
                          <a href={url} target="_blank" rel="noreferrer">
                            Open source {index + 1} ↗
                          </a>
                        </li>
                      ))}
                    </ul>
                  </InfoDialog>
                </li>
              );
            })}
        </ul>
        {message && <p role="status">{message}</p>}
        <Pagination
          page={page}
          size={4}
          total={items.length}
          onChange={setPage}
          label={category}
        />
        <p className="poc-end">
          End of {category.toLowerCase()} page {page}
        </p>
      </div>
    </section>
  );
}

export default function ResultSections({ sections = {}, reportId }) {
  const [category, setCategory] = useState("");
  const entries = Object.entries(sections).filter(([, items]) => items.length);
  if (!entries.length)
    return (
      <p className="empty-state glass-panel">
        This report has no category items.
      </p>
    );
  const chosen = entries.find(([name]) => name === category) || entries[0];
  return (
    <section>
      <nav className="poc-category-tabs" aria-label="Report categories">
        {entries.map(([name, items]) => (
          <button
            key={name}
            aria-pressed={name === chosen[0]}
            onClick={() => setCategory(name)}
          >
            {name}
            <span>{items.length}</span>
          </button>
        ))}
      </nav>
      <Category
        key={chosen[0]}
        category={chosen[0]}
        items={chosen[1]}
        reportId={reportId}
      />
    </section>
  );
}
