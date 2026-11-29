import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import ErrorBoundary from './ErrorBoundary.jsx';
import Icon from './Icon.jsx';
import GlobalSearch from './GlobalSearch.jsx';
import NotificationBell from './NotificationBell.jsx';
import useClickOutside from '../hooks/useClickOutside.js';
import { api } from '../api.js';
import { initials } from '../lib/format.js';
import { roleLabel } from '../lib/permissions.js';

const DEV_SECTION = { title: 'Developer', items: [{ to: '/playground', label: 'API playground', icon: 'code' }] };

function navFor(user) {
  const main = [
    { to: '/', label: 'Dashboard', icon: 'home', end: true },
    ...(user.role === 'lead' ? [{ to: `/clubs/${user.leadClub}`, label: 'My club', icon: 'star' }] : []),
    { to: '/clubs', label: 'Clubs', icon: 'clubs', end: user.role === 'lead' },
    { to: '/events', label: 'Events', icon: 'calendar' },
    { to: '/notices', label: 'Notice board', icon: 'notice' },
  ];
  if (user.role === 'student') {
    return [
      { title: 'Menu', items: [...main, { to: '/requests', label: 'My requests', icon: 'inbox', badge: 'pendingRequests' }] },
      DEV_SECTION,
    ];
  }
  const sections = [
    { title: 'Menu', items: main },
    {
      title: 'Manage',
      items: [
        { to: '/members', label: 'Members', icon: 'users' },
        { to: '/requests', label: 'Join requests', icon: 'inbox', badge: 'pendingRequests' },
      ],
    },
  ];
  if (user.role === 'admin') {
    sections.push({
      title: 'Administration',
      items: [
        { to: '/reports', label: 'Reports', icon: 'chart' },
        { to: '/users', label: 'Users', icon: 'shield' },
      ],
    });
  }
  sections.push(DEV_SECTION);
  return sections;
}

const SECTION_LABELS = {
  clubs: 'Clubs', events: 'Events', notices: 'Notice board', members: 'Members', requests: 'Join requests',
  reports: 'Reports', users: 'Users', account: 'My account', playground: 'API playground',
};
const ACTION_LABELS = { new: 'New', edit: 'Edit', join: 'Join', certificates: 'Certificates', notices: 'Notices', members: 'Members', requests: 'Requests', events: 'Events' };
const isId = (s) => /^[a-f0-9]{24}$/i.test(s);

// "/clubs/<id>/members" -> Dashboard / Clubs / Coding Club / Members
function buildCrumbs(pathname, labels, user) {
  const parts = pathname.split('/').filter(Boolean);
  const crumbs = [{ to: '/', label: 'Dashboard' }];
  let path = '';
  parts.forEach((part, i) => {
    path += `/${part}`;
    let label;
    if (i === 0) label = part === 'requests' && user.role === 'student' ? 'My requests' : SECTION_LABELS[part];
    else if (isId(part)) label = labels[part] || '…';
    else label = ACTION_LABELS[part] || part;
    if (label) crumbs.push({ to: path, label });
  });
  return crumbs;
}

function UserMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(box, close, open);
  return (
    <div className="anchor" ref={box}>
      <button type="button" className="usermenu-btn" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(!open)}>
        <span className={`avatar avatar-${user.role}`}>{initials(user.name)}</span>
        <span className="usermenu-text">
          <span className="usermenu-name">{user.name}</span>
          <span className="usermenu-role">{roleLabel(user.role)}</span>
        </span>
        <Icon name="chevronDown" size={15} className="muted" />
      </button>
      {open && (
        <div className="popover menu" role="menu">
          <div className="menu-head">
            <strong>{user.name}</strong>
            <span>{user.email}</span>
          </div>
          <Link to="/account" className="menu-item" role="menuitem" onClick={close}><Icon name="user" size={16} /> My account</Link>
          {user.role === 'student' && <Link to="/requests" className="menu-item" role="menuitem" onClick={close}><Icon name="inbox" size={16} /> My requests</Link>}
          <button type="button" className="menu-item" role="menuitem" onClick={onLogout}><Icon name="logout" size={16} /> Log out</button>
        </div>
      )}
    </div>
  );
}
UserMenu.propTypes = { user: PropTypes.object.isRequired, onLogout: PropTypes.func.isRequired };

export default function Layout({ user, onUserChange, onLogout }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [toast, setToast] = useState(null);
  const [navOpen, setNavOpen] = useState(false);
  const [labels, setLabels] = useState({}); // id -> name, for breadcrumbs
  const timer = useRef(null);

  const refreshStats = useCallback(() => {
    api.stats().then(setStats).catch(() => {});
  }, []);

  useEffect(() => { refreshStats(); }, [refreshStats, user._id]);

  const notify = useCallback((message, tone = 'ok') => {
    clearTimeout(timer.current);
    setToast({ message, tone, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), 3200);
    refreshStats();
  }, [refreshStats]);

  // pages call setCrumb(id, name) once they know what they're showing
  const setCrumb = useCallback((id, label) => {
    setLabels((l) => (l[id] === label ? l : { ...l, [id]: label }));
  }, []);

  useEffect(() => { window.scrollTo(0, 0); setNavOpen(false); }, [location.pathname]);

  async function handleLogout() {
    await onLogout();
    navigate('/login', { replace: true });
  }

  const crumbs = buildCrumbs(location.pathname, labels, user);
  const year = new Date().getFullYear();
  const academicYear = new Date().getMonth() >= 6 ? `${year}–${String(year + 1).slice(2)}` : `${year - 1}–${String(year).slice(2)}`;

  return (
    <div className={`shell${navOpen ? ' nav-open' : ''}`}>
      <aside className="sidebar" aria-label="Main navigation">
        <Link to="/" className="brand">
          <span className="brand-mark">CH</span>
          <span>
            <span className="brand-name">ClubHub</span>
            <span className="brand-sub">RVCE Student Activities</span>
          </span>
        </Link>
        <nav className="nav">
          {navFor(user).map((section) => (
            <Fragment key={section.title}>
              <p className="nav-section">{section.title}</p>
              {section.items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} className="nav-item">
                  <Icon name={item.icon} size={17} />
                  <span>{item.label}</span>
                  {item.badge && stats?.[item.badge] > 0 && <span className="nav-badge">{stats[item.badge]}</span>}
                </NavLink>
              ))}
            </Fragment>
          ))}
        </nav>
        <p className="sidebar-foot">
          Student Activities Office<br />
          Academic year {academicYear}
        </p>
      </aside>
      {navOpen && <div className="nav-scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />}

      <div className="content">
        <header className="topbar">
          <button type="button" className="topbar-iconbtn menu-btn" onClick={() => setNavOpen(true)} aria-label="Open menu">
            <Icon name="menu" size={20} />
          </button>
          <nav className="crumbs" aria-label="Breadcrumb">
            {crumbs.map((c, i) => (
              i === crumbs.length - 1 ? (
                <span key={c.to} className="crumb-current" aria-current="page">{c.label}</span>
              ) : (
                <Fragment key={c.to}>
                  <Link to={c.to}>{c.label}</Link>
                  <Icon name="chevronRight" size={14} />
                </Fragment>
              )
            ))}
          </nav>
          <div className="topbar-actions">
            <GlobalSearch />
            <NotificationBell />
            <UserMenu user={user} onLogout={handleLogout} />
          </div>
        </header>

        <main className="main">
          <ErrorBoundary key={location.pathname}>
            <Outlet context={{ notify, stats, refreshStats, user, onUserChange, setCrumb }} />
          </ErrorBoundary>
        </main>
      </div>

      {toast && (
        <div key={toast.id} className={`toast toast-${toast.tone}`} role="status">
          <Icon name={toast.tone === 'error' ? 'x' : 'check'} size={16} />
          {toast.message}
        </div>
      )}
    </div>
  );
}

Layout.propTypes = {
  user: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
    email: PropTypes.string,
    role: PropTypes.string.isRequired,
    leadClub: PropTypes.string,
  }).isRequired,
  onUserChange: PropTypes.func.isRequired,
  onLogout: PropTypes.func.isRequired,
};
