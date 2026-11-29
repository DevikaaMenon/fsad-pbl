import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import PropTypes from 'prop-types';
import { api, CATEGORIES, ROLES } from '../../api.js';
import Icon from '../../components/Icon.jsx';
import FilterForm, { cleanParams, toOptions } from '../../components/FilterForm.jsx';
import DataTable from '../../components/DataTable.jsx';
import { Card, EmptyState, ErrorNote, Loading, Monogram, PageHeader } from '../../components/Bits.jsx';
import { formatDate, formatRupees } from '../../lib/format.js';
import { csvName, downloadCsv } from '../../lib/csv.js';

const ROLE_SHADES = ['#ff4f9a', '#c86bfa', '#7c6cff', '#4f8cff', '#4a4e6b'];
const ROLE_TEXT = ['#fff', '#fff', '#fff', '#fff', '#fff'];

function Figure({ label, value }) {
  return (
    <div className="figure">
      <span className="figure-value">{value}</span>
      <span className="figure-label">{label}</span>
    </div>
  );
}
Figure.propTypes = { label: PropTypes.string.isRequired, value: PropTypes.node.isRequired };

function semesterStart() {
  const now = new Date();
  const start = now.getMonth() >= 6 ? new Date(now.getFullYear(), 7, 1) : new Date(now.getFullYear(), 0, 1);
  return `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-01`;
}

const longDate = (iso) => formatDate(iso, { day: 'numeric', month: 'short', year: 'numeric' });

export default function Reports() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = {
    from: searchParams.get('from') || '',
    to: searchParams.get('to') || '',
    category: searchParams.get('category') || '',
  };
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [formKey, setFormKey] = useState(0); // remount the filters when a preset changes them

  useEffect(() => {
    setReport(null);
    api.report(filters)
      .then((r) => { setReport(r); setError(''); })
      .catch((err) => { setError(err.message); setReport({ clubs: [], totals: null }); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const fields = [
    { name: 'from', label: 'From', type: 'date' },
    { name: 'to', label: 'To', type: 'date' },
    { name: 'category', label: 'Category', options: toOptions(CATEGORIES), allLabel: 'All categories' },
  ];

  function thisSemester() {
    setSearchParams(cleanParams({ ...filters, from: semesterStart(), to: '' }));
    setFormKey((k) => k + 1);
  }

  const range = filters.from || filters.to
    ? `${filters.from ? longDate(filters.from) : 'the start'} to ${filters.to ? longDate(filters.to) : 'today'}`
    : 'All time';
  const maxBudget = Math.max(1, ...(report?.clubs || []).map((r) => r.budget));
  const t = report?.totals;

  function exportCsv() {
    downloadCsv(csvName('club activity report'), [
      { label: 'Club', value: (r) => r.club.name },
      { label: 'Category', value: (r) => r.club.category },
      { label: 'Members', value: (r) => r.members },
      { label: 'Events held', value: (r) => r.completedEvents },
      { label: 'Events scheduled', value: (r) => r.events },
      { label: 'Registrations', value: (r) => r.registrations },
      { label: 'Attendance %', value: (r) => (r.attendanceRate === null ? '' : r.attendanceRate) },
      { label: 'Budget (INR)', value: (r) => r.budget },
    ], report.clubs);
  }

  const columns = [
    {
      key: 'club', label: 'Club', sortValue: (r) => r.club.name,
      render: (r) => (
        <Link to={`/clubs/${r.club._id}`} className="cell-club">
          <Monogram name={r.club.name} category={r.club.category} size="sm" /> {r.club.name}
        </Link>
      ),
    },
    { key: 'members', label: 'Members', align: 'right', sortValue: (r) => r.members },
    { key: 'events', label: 'Events held', align: 'right', sortValue: (r) => r.completedEvents, render: (r) => <>{r.completedEvents} <span className="muted">/ {r.events}</span></> },
    { key: 'registrations', label: 'Registrations', align: 'right', sortValue: (r) => r.registrations },
    {
      key: 'attendance', label: 'Attendance', sortValue: (r) => r.attendanceRate ?? -1,
      render: (r) => (r.attendanceRate === null ? <span className="muted">No events held</span> : (
        <span className="meter">
          <span className="meter-track"><span className="meter-fill" style={{ width: `${r.attendanceRate}%` }} /></span>
          <span className="meter-label">{r.attendanceRate}%</span>
        </span>
      )),
    },
    {
      key: 'budget', label: 'Budget', sortValue: (r) => r.budget,
      render: (r) => (
        <span className="meter meter-budget">
          <span className="meter-track"><span className="meter-fill" style={{ width: `${(r.budget / maxBudget) * 100}%` }} /></span>
          <span className="meter-label">{formatRupees(r.budget)}</span>
        </span>
      ),
    },
  ];

  return (
    <>
      <div className="report-head">
        <strong>RV College of Engineering · Student Activities Office</strong>
        <div>Club activity report · {range}{filters.category ? ` · ${filters.category}` : ''} · generated {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
      </div>
      <PageHeader title="Reports" subtitle={`Club activity · ${range}`}>
        <button type="button" className="btn btn-quiet" onClick={thisSemester}>This semester</button>
        {report?.clubs?.length > 0 && <button type="button" className="btn btn-quiet" onClick={exportCsv}><Icon name="download" size={16} /> Export CSV</button>}
        <button type="button" className="btn btn-primary" onClick={() => window.print()}><Icon name="print" size={16} /> Print</button>
      </PageHeader>
      <FilterForm key={formKey} fields={fields} initialValues={filters} onApply={(v) => setSearchParams(cleanParams(v))} />
      <ErrorNote message={error} />

      {!report ? <Loading /> : !t ? null : report.clubs.length === 0 ? <EmptyState title="No clubs in this category" /> : (
        <div className="stackcol">
          <div className="figures" style={{ marginBottom: 0 }}>
            <Figure label="Clubs" value={t.clubs} />
            <Figure label="Members" value={t.members} />
            <Figure label="Events held" value={`${t.completedEvents} / ${t.events}`} />
            <Figure label="Registrations" value={t.registrations} />
            <Figure label="Attendance" value={t.attendanceRate === null ? '—' : `${t.attendanceRate}%`} />
            <Figure label="Budget planned" value={formatRupees(t.budget)} />
          </div>

          <Card title="Club summary" flush>
            <DataTable columns={columns} rows={report.clubs} rowKey={(r) => r.club._id} initialSort={{ key: 'club', dir: 'asc' }} pageSize={0} />
          </Card>

          <Card title="Office bearers by club" actions={(
            <ul className="legend">
              {ROLES.map((r, i) => <li key={r}><span style={{ background: ROLE_SHADES[i] }} /> {r}</li>)}
            </ul>
          )}
          >
            {report.clubs.filter((r) => r.members > 0).map((row) => (
              <div key={row.club._id} className="rolerow">
                <span className="rolerow-name">{row.club.name}</span>
                <span className="stack">
                  {ROLES.map((role, i) => {
                    const n = row.membersByRole[role] || 0;
                    return n ? (
                      <span key={role} className="stack-seg" style={{ flex: n, background: ROLE_SHADES[i], color: ROLE_TEXT[i] }} title={`${role}: ${n}`}>
                        {n}
                      </span>
                    ) : null;
                  })}
                </span>
              </div>
            ))}
          </Card>
          <p className="footnote" style={{ marginTop: 0 }}>Attendance counts only completed events. Budget excludes cancelled events. Members are counted as of today.</p>
        </div>
      )}
    </>
  );
}
