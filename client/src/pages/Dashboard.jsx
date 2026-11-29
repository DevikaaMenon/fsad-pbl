import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import PropTypes from 'prop-types';
import { api } from '../api.js';
import Icon from '../components/Icon.jsx';
import { Card, ErrorNote, Loading } from '../components/Bits.jsx';
import { NoticeCard, StatCard } from '../components/Cards.jsx';
import { openSearch } from '../components/GlobalSearch.jsx';
import useClubs from '../hooks/useClubs.js';
import { categoryStyle, formatTime, initials, plural, whenLabel } from '../lib/format.js';
import { todayIso } from '../lib/calendar.js';

// Admin accounts are offices ("Student Activities Office"), so only greet people by first name.
function greeting(user) {
  return user.role === 'admin' ? 'Hi there' : `Hi, ${user.name.split(' ')[0]}`;
}

// "29 November 2026 (Sunday)"
function todayLabel() {
  const d = new Date();
  return `${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })} (${d.toLocaleDateString('en-IN', { weekday: 'long' })})`;
}

function nextDays(count) {
  const out = [];
  const d = new Date();
  for (let i = 0; i < count; i += 1) {
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    d.setDate(d.getDate() + 1);
  }
  return out;
}

function ClubTiles({ clubs, subtitle }) {
  if (!clubs.length) return null;
  return (
    <div className="tiles">
      {clubs.map((club) => (
        <Link key={club._id} to={`/clubs/${club._id}`} className={`tile${club.isActive ? '' : ' tile-off'}`} style={categoryStyle(club.category)}>
          <span className="tile-icon">{initials(club.name)}</span>
          <span className="tile-name">{club.name}</span>
          <span className="tile-sub">{subtitle(club)}</span>
        </Link>
      ))}
    </div>
  );
}
ClubTiles.propTypes = { clubs: PropTypes.array.isRequired, subtitle: PropTypes.func.isRequired };

// one event as a "task" card: gradient icon, title, when/where
function TaskCard({ event, club, badge }) {
  return (
    <Link to={`/events/${event._id}`} className="taskcard">
      <span className="taskcard-icon" style={categoryStyle(club?.category)}><Icon name="calendar" size={18} /></span>
      <span className="taskcard-text">
        <span className="taskcard-title">{event.title}</span>
        <span className="taskcard-meta">{whenLabel(event.date)} · {formatTime(event.time)} · {club?.name || event.venue}</span>
      </span>
      {badge}
    </Link>
  );
}
TaskCard.propTypes = { event: PropTypes.object.isRequired, club: PropTypes.object, badge: PropTypes.node };

function seatsBadge(ev) {
  if (ev.isRegistered) return <span className="pill pill-approved">Registered</span>;
  const left = ev.capacity - (ev.registered || 0);
  if (left <= 0) return <span className="pill pill-cancelled">Full</span>;
  if (left <= 5) return <span className="pill pill-brand">{left} left</span>;
  return null;
}

// day strip + the events on the chosen day
function Planner({ events, clubsById }) {
  const days = useMemo(() => nextDays(14), []);
  const byDay = useMemo(() => {
    const map = {};
    events.forEach((ev) => { (map[ev.date] ||= []).push(ev); });
    return map;
  }, [events]);
  const firstBusy = days.find((d) => byDay[d]) || days[0];
  const [picked, setPicked] = useState(null);
  const day = picked || firstBusy;
  const list = (byDay[day] || []).slice().sort((a, b) => a.time.localeCompare(b.time));
  const today = todayIso();

  return (
    <section>
      <div className="section-head">
        <h2>Next two weeks</h2>
        <Link to="/events?view=month" className="textlink">Open calendar <Icon name="arrow" size={14} /></Link>
      </div>
      <div className="daystrip" role="tablist" aria-label="Pick a day">
        {days.map((d) => {
          const date = new Date(`${d}T00:00:00`);
          return (
            <button key={d} type="button" role="tab" aria-selected={d === day} className={`daychip${d === day ? ' on' : ''}`} onClick={() => setPicked(d)}>
              {byDay[d] && <span className="daychip-dot" aria-label={plural(byDay[d].length, 'event')} />}
              <span className="daychip-dow">{d === today ? 'Today' : date.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
              <span className="daychip-day">{date.getDate()}</span>
            </button>
          );
        })}
      </div>
      <div className="section-head" style={{ marginBottom: 12 }}>
        <h2 style={{ fontSize: '1.05rem' }}>
          {new Date(`${day}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })} ({list.length})
        </h2>
      </div>
      {list.length === 0 ? (
        <div className="taskcard" style={{ justifyContent: 'center', color: 'var(--muted)' }}>Nothing scheduled on this day.</div>
      ) : (
        <div className="tasklist">
          {list.map((ev) => <TaskCard key={ev._id} event={ev} club={clubsById[ev.club]} badge={seatsBadge(ev)} />)}
        </div>
      )}
    </section>
  );
}
Planner.propTypes = { events: PropTypes.array.isRequired, clubsById: PropTypes.object.isRequired };

function NoticeColumn({ notices, clubsById }) {
  return (
    <Card title="Notice board" actions={<Link to="/notices" className="textlink">View all <Icon name="arrow" size={14} /></Link>} flush>
      {notices.length === 0 ? <p className="card-empty">No notices yet.</p> : (
        <div className="noticestack">
          {notices.map((n) => <NoticeCard key={n._id} notice={n} club={clubsById[n.club]} />)}
        </div>
      )}
    </Card>
  );
}
NoticeColumn.propTypes = { notices: PropTypes.array.isRequired, clubsById: PropTypes.object.isRequired };

function useHomeData() {
  const [events, setEvents] = useState(null);
  const [notices, setNotices] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    Promise.all([
      api.list('events', { status: 'Upcoming', when: 'upcoming' }),
      api.list('announcements', { limit: 4 }),
    ])
      .then(([ev, no]) => { setEvents(ev); setNotices(no); })
      .catch((err) => setError(err.message));
  }, []);
  return { events, notices, error };
}

function Header({ user, children }) {
  return (
    <>
      <header className="welcome">
        <div>
          <h1>{greeting(user)}</h1>
          <p className="page-subtitle">{todayLabel()}</p>
        </div>
        <div className="page-actions">{children}</div>
      </header>
      <button type="button" className="bigsearch" onClick={openSearch}>
        <Icon name="search" size={20} />
        <span>Search clubs, events and notices</span>
        <kbd className="kbd">Ctrl K</kbd>
      </button>
    </>
  );
}
Header.propTypes = { user: PropTypes.object.isRequired, children: PropTypes.node };

function StudentHome({ user }) {
  const { clubs, clubsById } = useClubs();
  const { events, notices, error } = useHomeData();
  const [myRegs, setMyRegs] = useState([]);
  const [myClubs, setMyClubs] = useState(null);

  useEffect(() => {
    api.list('registrations', { mine: 'true' }).then(setMyRegs).catch(() => {});
    api.list('members', { mine: 'true' }).then(setMyClubs).catch(() => setMyClubs([]));
  }, []);

  const mine = (myClubs || []).map((m) => ({ ...clubsById[m.club], role: m.role })).filter((c) => c._id);
  const tiles = mine.length ? mine : clubs.filter((c) => c.isActive);
  const certificates = myRegs.filter((r) => r.attended && r.eventInfo.status === 'Completed');
  const myUpcoming = myRegs.filter((r) => r.eventInfo.status === 'Upcoming' && r.eventInfo.date >= todayIso());

  return (
    <>
      <Header user={user}>
        <Link to="/clubs" className="btn btn-primary"><Icon name="clubs" size={16} /> Find a club</Link>
      </Header>

      <div className="section-head">
        <h2>{mine.length ? 'My clubs' : 'Explore clubs'}</h2>
        <Link to="/clubs" className="textlink">All clubs <Icon name="arrow" size={14} /></Link>
      </div>
      <ClubTiles clubs={tiles} subtitle={(c) => (c.role ? `${c.role} · ${plural(c.upcomingEvents || 0, 'event')}` : `${plural(c.memberCount || 0, 'member')}`)} />
      <ErrorNote message={error} />

      <div className="split">
        <div className="stackcol">
          {!events ? <Loading /> : <Planner events={events} clubsById={clubsById} />}
          <section>
            <div className="section-head"><h2>My registrations ({myUpcoming.length})</h2></div>
            {myUpcoming.length === 0 ? (
              <div className="taskcard" style={{ justifyContent: 'center', color: 'var(--muted)' }}>You haven&apos;t registered for anything upcoming.</div>
            ) : (
              <div className="tasklist">
                {myUpcoming.sort((a, b) => a.eventInfo.date.localeCompare(b.eventInfo.date)).map((r) => (
                  <TaskCard key={r._id} event={{ ...r.eventInfo, _id: r.event }} club={clubsById[r.eventInfo.club]} badge={<span className="pill pill-approved">Registered</span>} />
                ))}
              </div>
            )}
          </section>
        </div>
        <div className="stackcol">
          {certificates.length > 0 && (
            <Card title="My certificates">
              <div className="panel-list">
                {certificates.map((r) => (
                  <Link key={r._id} to={`/events/${r.event}/certificates`} className="panel-link">
                    <Icon name="award" size={16} />
                    <span style={{ flex: 1 }}>{r.eventInfo.title}</span>
                    <Icon name="chevronRight" size={15} />
                  </Link>
                ))}
              </div>
            </Card>
          )}
          <NoticeColumn notices={notices} clubsById={clubsById} />
        </div>
      </div>
    </>
  );
}
StudentHome.propTypes = { user: PropTypes.object.isRequired };

function ManagerHome({ user, stats }) {
  const { clubs, clubsById } = useClubs();
  const { events, notices, error } = useHomeData();
  const myClub = user.role === 'lead' ? clubsById[user.leadClub] : null;
  const clubQuery = myClub ? `?club=${myClub._id}` : '';
  const tiles = myClub ? [myClub, ...clubs.filter((c) => c._id !== myClub._id)] : clubs;

  return (
    <>
      <Header user={user}>
        <Link to={`/notices/new${clubQuery}`} className="btn btn-quiet"><Icon name="notice" size={16} /> Post notice</Link>
        <Link to={`/events/new${clubQuery}`} className="btn btn-primary"><Icon name="plus" size={16} /> Schedule event</Link>
      </Header>

      {stats && (
        <div className="stats">
          <StatCard label="Upcoming events" value={stats.upcomingEvents} to="/events" icon="calendar" />
          <StatCard label={myClub ? 'Members in your club' : 'Active clubs'} value={myClub ? myClub.memberCount : stats.activeClubs} to={myClub ? '/members' : '/clubs'} icon={myClub ? 'users' : 'clubs'} />
          <StatCard label="Requests to review" value={stats.pendingRequests} to="/requests" icon="inbox" highlight={stats.pendingRequests > 0} />
          <StatCard label={myClub ? 'Notices posted' : 'Total memberships'} value={myClub ? stats.notices : stats.members} to={myClub ? '/notices' : '/members'} icon={myClub ? 'notice' : 'users'} />
        </div>
      )}

      <div className="section-head">
        <h2>Clubs</h2>
        <Link to="/clubs" className="textlink">Directory <Icon name="arrow" size={14} /></Link>
      </div>
      <ClubTiles clubs={tiles} subtitle={(c) => (c._id === myClub?._id ? 'Your club' : c.isActive ? plural(c.upcomingEvents || 0, 'event') : 'On a break')} />
      <ErrorNote message={error} />

      <div className="split">
        <div className="stackcol">
          {!events ? <Loading /> : <Planner events={events} clubsById={clubsById} />}
        </div>
        <div className="stackcol">
          {stats?.pendingRequests > 0 && (
            <div className="panel panel-warn">
              <p className="panel-title"><Icon name="inbox" size={16} /> {plural(stats.pendingRequests, 'join request')} waiting</p>
              <p className="muted" style={{ fontSize: '0.86rem' }}>Students are waiting for a decision.</p>
              <Link to="/requests" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }}>Review requests</Link>
            </div>
          )}
          <NoticeColumn notices={notices} clubsById={clubsById} />
        </div>
      </div>
    </>
  );
}
ManagerHome.propTypes = { user: PropTypes.object.isRequired, stats: PropTypes.object };

export default function Dashboard() {
  const { user, stats } = useOutletContext();
  return user.role === 'student' ? <StudentHome user={user} /> : <ManagerHome user={user} stats={stats} />;
}
