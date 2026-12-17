export default function Pagination({ page, totalPages, total, onPageChange }) {
  if (totalPages <= 1) {
    return <p className="pagination-summary">{total} {total === 1 ? 'record' : 'records'}</p>;
  }

  return (
    <nav aria-label="Student list pages" className="pagination">
      <span className="pagination-summary">
        Page {page} of {totalPages} <span className="muted">· {total} records</span>
      </span>
      <div className="pagination-actions">
        <button
          className="button secondary-button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          type="button"
        >
          Previous
        </button>
        <button
          className="button secondary-button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          type="button"
        >
          Next
        </button>
      </div>
    </nav>
  );
}
