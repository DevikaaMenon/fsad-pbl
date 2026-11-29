import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import Icon from './Icon.jsx';
import { Monogram } from './Bits.jsx';
import useClubs from '../hooks/useClubs.js';
import { formatDate, timeAgo } from '../lib/format.js';

const isMac = typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform);
export const OPEN_SEARCH = 'clubhub:open-search';
export const openSearch = () => window.dispatchEvent(new Event(OPEN_SEARCH));

// Top-bar search: Ctrl/Cmd+K opens it, arrows move, Enter opens the result.
export default function GlobalSearch() {
  const navigate = useNavigate();
  const { clubsById } = useClubs();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);
  const [active, setActive] = useState(0);
  const input = useRef(null);

  useEffect(() => {
    function onKey(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(true);
      }
    }
    const onOpen = () => setOpen(true);
    window.addEventListener('keydown', onKey);
    window.addEventListener(OPEN_SEARCH, onOpen);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener(OPEN_SEARCH, onOpen); };
  }, []);

  useEffect(() => {
    if (!open) { setQ(''); setResults(null); }
  }, [open]);

  // debounce typing so we don't hit the API on every key
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setResults(null); return undefined; }
    const timer = setTimeout(() => {
      api.search(term).then((r) => { setResults(r); setActive(0); }).catch(() => setResults(null));
    }, 220);
    return () => clearTimeout(timer);
  }, [q]);

  const hits = [];
  if (results) {
    results.clubs.forEach((c) => hits.push({ group: 'Clubs', key: c._id, to: `/clubs/${c._id}`, title: c.name, sub: `${c.category}${c.isActive ? '' : ' · on a break'}`, club: c }));
    results.events.forEach((e) => hits.push({ group: 'Events', key: e._id, to: `/events/${e._id}`, title: e.title, sub: `${formatDate(e.date, { day: 'numeric', month: 'short', year: 'numeric' })} · ${clubsById[e.club]?.name || ''}${e.status !== 'Upcoming' ? ` · ${e.status}` : ''}`, icon: 'calendar' }));
    results.members.forEach((m) => hits.push({ group: 'People', key: m._id, to: `/clubs/${m.club}/members`, title: m.name, sub: `${m.usn} · ${m.role}, ${clubsById[m.club]?.name || ''}`, icon: 'user' }));
    results.notices.forEach((n) => hits.push({ group: 'Notices', key: n._id, to: n.club ? `/clubs/${n.club}/notices` : '/notices', title: n.title, sub: `${clubsById[n.club]?.name || 'Campus-wide'} · ${timeAgo(n.createdAt)}`, icon: 'notice' }));
  }

  function go(hit) {
    setOpen(false);
    navigate(hit.to);
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') setOpen(false);
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(hits.length - 1, i + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === 'Enter' && hits[active]) go(hits[active]);
  }

  return (
    <>
      <button type="button" className="search-trigger" onClick={() => setOpen(true)} aria-label="Search">
        <Icon name="search" size={16} />
        <span>Search clubs, events, people…</span>
        <kbd className="kbd">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      {open && (
        <div className="search-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="search-panel" role="dialog" aria-label="Search">
            <div className="search-input">
              <Icon name="search" size={18} />
              <input
                ref={input}
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Search clubs, events, people and notices"
                aria-label="Search"
                role="combobox"
                aria-expanded={hits.length > 0}
                aria-controls="search-results"
              />
              <kbd className="kbd">Esc</kbd>
            </div>
            <div className="search-results" id="search-results" role="listbox">
              {q.trim().length < 2 ? (
                <p className="search-empty">Type at least two letters.</p>
              ) : !results ? (
                <p className="search-empty">Searching…</p>
              ) : hits.length === 0 ? (
                <p className="search-empty">No results for &ldquo;{q.trim()}&rdquo;</p>
              ) : hits.map((hit, i) => (
                <div key={`${hit.group}-${hit.key}`}>
                  {(i === 0 || hits[i - 1].group !== hit.group) && <p className="search-group">{hit.group}</p>}
                  <div
                    className={`search-hit${i === active ? ' on' : ''}`}
                    role="option"
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(hit)}
                  >
                    {hit.club
                      ? <Monogram name={hit.club.name} category={hit.club.category} />
                      : <span className="search-hit-icon"><Icon name={hit.icon} size={15} /></span>}
                    <span className="search-hit-text">
                      <span className="search-hit-title">{hit.title}</span>
                      <span className="search-hit-sub">{hit.sub}</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div className="search-foot">
              <span><kbd className="kbd">↑</kbd><kbd className="kbd">↓</kbd> to move</span>
              <span><kbd className="kbd">Enter</kbd> to open</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
