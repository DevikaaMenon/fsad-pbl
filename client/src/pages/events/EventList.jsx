import { useEffect, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import PropTypes from 'prop-types';
import { api, CATEGORIES, STATUSES } from '../../api.js';
import Icon from '../../components/Icon.jsx';
import FilterForm, { cleanParams, toOptions } from '../../components/FilterForm.jsx';
import { Card, EmptyState, ErrorNote, Loading, PageHeader } from '../../components/Bits.jsx';
import { EventRow } from '../../components/Cards.jsx';
import useClubs from '../../hooks/useClubs.js';
import { categoryColor, formatTime, monthLabel } from '../../lib/format.js';
import { monthGrid, todayIso } from '../../lib/calendar.js';
import { isManager } from '../../lib/permissions.js';

const WHEN = [{ value: 'upcoming', label: 'Upcoming' }, { value: 'past', label: 'Past' }, { value: 'all', label: 'Any time' }];
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function shiftMonth(ym, delta) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function MonthView({ month, events, clubsById, onMonth }) {
  const [y, m] = month.split('-').map(Number);
  const weeks = monthGrid(y, m - 1);
  const today = todayIso();
  const byDay = {};
  events.forEach((ev) => { (byDay[ev.date] ||= []).push(ev); });
  Object.values(byDay).forEach((list) => list.sort((a, b) => a.time.localeCompare(b.time)));

  return (
    <section className="card cal">
      <div className="cal-head">
        <div className="cal-nav">
          <button type="button" className="iconbtn iconbtn-bordered" onClick={() => onMonth(shiftMonth(month, -1))} aria-label="Previous month"><Icon name="chevronLeft" size={16} /></button>
          <button type="button" className="iconbtn iconbtn-bordered" onClick={() => onMonth(shiftMonth(month, 1))} aria-label="Next month"><Icon name="chevronRight" size={16} /></button>
          <h2 className="cal-title">{monthLabel(`${month}-01`)}</h2>
        </div>
        <button type="button" className="btn btn-quiet btn-sm" onClick={() => onMonth(today.slice(0, 7))}>Today</button>
      </div>
      <div className="cal-grid" role="grid">
        {DOW.map((d) => <div key={d} className="cal-dow" role="columnheader">{d}</div>)}
        {weeks.flat().map((day) => {
          const out = day.slice(0, 7) !== month;
          const list = byDay[day] || [];
          return (
            <div key={day} role="gridcell" className={`cal-cell${out ? ' cal-cell-out' : ''}${day === today ? ' cal-today' : ''}`}>
              <span className="cal-day">{Number(day.slice(8))}</span>
              {list.slice(0, 3).map((ev) => {
                const club = clubsById[ev.club];
                return (
                  <Link
                    key={ev._id}
                    to={`/events/${ev._id}`}
                    className={`cal-event${ev.status === 'Cancelled' ? ' cal-event-cancelled' : ''}`}
                    style={{ '--c': categoryColor(club?.category) }}
                    title={`${ev.title} · ${formatTime(ev.time)} · ${club?.name || ''}`}
                  >
                    <time>{formatTime(ev.time)}</time>{ev.title}
                  </Link>
                );
              })}
              {list.length > 3 && <span className="muted" style={{ fontSize: '0.72rem', paddingLeft: 6 }}>+{list.length - 3} more</span>}
            </div>
          );
        })}
      </div>
      <div className="cal-legend">
        {CATEGORIES.map((c) => <span key={c}><span className="club-dot" style={{ '--c': categoryColor(c) }} /> {c}</span>)}
      </div>
    </section>
  );
}
MonthView.propTypes = {
  month: PropTypes.string.isRequired,
  events: PropTypes.array.isRequired,
  clubsById: PropTypes.object.isRequired,
  onMonth: PropTypes.func.isRequired,
};

export default function EventList() {
  const { user } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get('view') === 'month' ? 'month' : 'list';
  const month = /^\d{4}-\d{2}$/.test(searchParams.get('month') || '') ? searchParams.get('month') : todayIso().slice(0, 7);
  const filters = {
    when: searchParams.get('when') || 'upcoming',
    club: searchParams.get('club') || '',
    status: searchParams.get('status') || '',
  };
  const { clubsById, clubOptions } = useClubs();
  const [events, setEvents] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setEvents(null);
    // the calendar shows every event in the month, so it ignores "when"
    const when = view === 'month' || filters.when === 'all' ? '' : filters.when;
    api.list('events', { club: filters.club, status: filters.status, when })
      .then((data) => { setEvents(data); setError(''); })
      .catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.when, filters.club, filters.status, view]);

  const fields = [
    ...(view === 'list' ? [{ name: 'when', label: 'When', options: WHEN, noAll: true, clearTo: 'upcoming' }] : []),
    { name: 'club', label: 'Club', options: clubOptions, allLabel: 'All clubs' },
    { name: 'status', label: 'Status', options: toOptions(STATUSES), allLabel: 'Any status' },
  ];

  function setParams(changes) {
    const next = cleanParams({ ...filters, view: view === 'month' ? 'month' : '', month: view === 'month' ? month : '', ...changes });
    if (next.when === 'upcoming') delete next.when;
    if (next.view !== 'month') delete next.month;
    setSearchParams(next);
  }

  // group rows under month headings
  const groups = [];
  (events || []).forEach((ev) => {
    const label = monthLabel(ev.date);
    if (!groups.length || groups[groups.length - 1].label !== label) groups.push({ label, items: [] });
    groups[groups.length - 1].items.push(ev);
  });

  return (
    <>
      <PageHeader title="Events" subtitle="Workshops, competitions and drives run by student clubs">
        <div className="btn-group" role="group" aria-label="View">
          <button type="button" className={view === 'list' ? 'on' : ''} onClick={() => setParams({ view: '' })} aria-pressed={view === 'list'}><Icon name="list" size={15} /> List</button>
          <button type="button" className={view === 'month' ? 'on' : ''} onClick={() => setParams({ view: 'month' })} aria-pressed={view === 'month'}><Icon name="grid" size={15} /> Month</button>
        </div>
        {isManager(user) && <Link to={`/events/new${filters.club ? `?club=${filters.club}` : ''}`} className="btn btn-primary">
          <Icon name="plus" size={16} /> Schedule event
        </Link>}
      </PageHeader>
      <FilterForm key={view} fields={fields} initialValues={filters} onApply={(v) => setParams(v)} />
      <ErrorNote message={error} />
      {!events ? <Loading /> : view === 'month' ? (
        <MonthView month={month} events={events} clubsById={clubsById} onMonth={(next) => setParams({ month: next })} />
      ) : events.length === 0 ? (
        <EmptyState title={filters.when === 'past' ? 'No past events match' : 'Nothing scheduled that matches'} />
      ) : (
        <div className="stackcol">
          {groups.map((g) => (
            <Card key={g.label} title={<h2 className="monthlabel">{g.label}</h2>} actions={<span className="countline">{g.items.length} event{g.items.length === 1 ? '' : 's'}</span>} flush>
              <div className="eventlist">
                {g.items.map((ev) => <EventRow key={ev._id} event={ev} club={clubsById[ev.club]} />)}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
