export default function Pagination({
  page,
  total,
  size,
  onChange,
  label = "Results",
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  function change(value) {
    onChange(value);
    window.scrollTo(0, 0);
  }
  return (
    <nav className="poc-pagination" aria-label={label + " pages"}>
      <button disabled={page <= 1} onClick={() => change(page - 1)}>
        Previous
      </button>
      <span aria-live="polite">
        Page {page} of {pages}
        <small>
          {total
            ? `${(page - 1) * size + 1}–${Math.min(page * size, total)} of ${total}`
            : "0 results"}
        </small>
      </span>
      <button disabled={page >= pages} onClick={() => change(page + 1)}>
        Next
      </button>
    </nav>
  );
}
