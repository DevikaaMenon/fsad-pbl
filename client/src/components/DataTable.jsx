import { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import Icon from './Icon.jsx';

const PAGE_SIZES = [10, 25, 50];

function compare(a, b) {
  if (a === b) return 0;
  if (a === null || a === undefined || a === '') return 1;
  if (b === null || b === undefined || b === '') return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'en', { numeric: true, sensitivity: 'base' });
}

// Sortable, paginated table. Columns:
// { key, label, render(row), sortValue(row) (enables sorting), align: 'right', className }
export default function DataTable({ columns, rows, rowKey = (row) => row._id, initialSort = null, pageSize: initialPageSize = 10, emptyText = 'Nothing to show', footer = null }) {
  const [sort, setSort] = useState(initialSort || null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return rows;
    const out = [...rows].sort((a, b) => compare(col.sortValue(a), col.sortValue(b)));
    return sort.dir === 'desc' ? out.reverse() : out;
  }, [rows, sort, columns]);

  const paged = pageSize > 0;
  const pages = paged ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1;
  useEffect(() => { if (page > pages - 1) setPage(pages - 1); }, [page, pages]);
  const visible = paged ? sorted.slice(page * pageSize, page * pageSize + pageSize) : sorted;

  function toggleSort(key) {
    setSort((s) => (s?.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));
    setPage(0);
  }

  const from = sorted.length ? page * pageSize + 1 : 0;
  const to = Math.min(sorted.length, (page + 1) * pageSize);

  return (
    <>
      <div className="tablewrap">
        <table className="table">
          <thead>
            <tr>
              {columns.map((col) => {
                const active = sort?.key === col.key;
                const cls = [col.align === 'right' ? 'num' : '', col.className || ''].join(' ').trim() || undefined;
                return (
                  <th key={col.key} className={cls} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                    {col.sortValue ? (
                      <button type="button" className={`sort-btn${active ? ' sorted' : ''}`} onClick={() => toggleSort(col.key)}>
                        {col.label}
                        <Icon name={active ? (sort.dir === 'asc' ? 'sortUp' : 'sortDown') : 'sort'} size={13} />
                      </button>
                    ) : col.label ? col.label : <span className="sr-only">{col.srLabel || 'Actions'}</span>}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr><td colSpan={columns.length} className="card-empty">{emptyText}</td></tr>
            ) : visible.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((col) => (
                  <td key={col.key} className={[col.align === 'right' ? 'num' : '', col.className || ''].join(' ').trim() || undefined}>
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {footer}
        </table>
      </div>
      {paged && sorted.length > PAGE_SIZES[0] && (
        <div className="pager">
          <span>
            Showing {from}–{to} of {sorted.length}
            <label style={{ marginLeft: 14 }}>
              Rows per page{' '}
              <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }}>
                {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </span>
          <span className="pager-buttons">
            <button type="button" className="iconbtn" onClick={() => setPage(page - 1)} disabled={page === 0} aria-label="Previous page">
              <Icon name="chevronLeft" size={16} />
            </button>
            {Array.from({ length: pages }, (_, i) => (
              <button key={i} type="button" className={`pager-page${i === page ? ' on' : ''}`} onClick={() => setPage(i)} aria-current={i === page ? 'page' : undefined}>
                {i + 1}
              </button>
            ))}
            <button type="button" className="iconbtn" onClick={() => setPage(page + 1)} disabled={page >= pages - 1} aria-label="Next page">
              <Icon name="chevronRight" size={16} />
            </button>
          </span>
        </div>
      )}
    </>
  );
}

DataTable.propTypes = {
  columns: PropTypes.arrayOf(PropTypes.shape({
    key: PropTypes.string.isRequired,
    label: PropTypes.node,
    srLabel: PropTypes.string,
    render: PropTypes.func,
    sortValue: PropTypes.func,
    align: PropTypes.oneOf(['left', 'right']),
    className: PropTypes.string,
  })).isRequired,
  rows: PropTypes.arrayOf(PropTypes.object).isRequired,
  rowKey: PropTypes.func,
  initialSort: PropTypes.shape({ key: PropTypes.string, dir: PropTypes.oneOf(['asc', 'desc']) }),
  pageSize: PropTypes.number,
  emptyText: PropTypes.string,
  footer: PropTypes.node,
};

