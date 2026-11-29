import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { notifications as api } from '../api.js';
import Icon from './Icon.jsx';
import useClickOutside from '../hooks/useClickOutside.js';
import { timeAgo } from '../lib/format.js';

const ICONS = { request: 'inbox', event: 'calendar', notice: 'notice', account: 'shield' };
const POLL_MS = 60000;

export default function NotificationBell() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ items: [], unread: 0 });
  const box = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(box, close, open);

  const load = useCallback(() => {
    api.list().then(setData).catch(() => {});
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, POLL_MS);
    window.addEventListener('focus', load);
    return () => { clearInterval(timer); window.removeEventListener('focus', load); };
  }, [load]);

  async function openItem(item) {
    setOpen(false);
    if (!item.read) {
      setData((d) => ({ unread: Math.max(0, d.unread - 1), items: d.items.map((n) => (n._id === item._id ? { ...n, read: true } : n)) }));
      api.read(item._id).catch(() => {});
    }
    if (item.link) navigate(item.link);
  }

  async function markAll() {
    setData((d) => ({ unread: 0, items: d.items.map((n) => ({ ...n, read: true })) }));
    await api.readAll().catch(() => {});
  }

  async function clearRead() {
    setData((d) => ({ ...d, items: d.items.filter((n) => !n.read) }));
    await api.clearRead().catch(() => {});
  }

  return (
    <div className="anchor" ref={box}>
      <button
        type="button"
        className="topbar-iconbtn"
        aria-label={`Notifications${data.unread ? `, ${data.unread} unread` : ''}`}
        aria-expanded={open}
        onClick={() => { setOpen(!open); if (!open) load(); }}
      >
        <Icon name="bell" size={19} />
        {data.unread > 0 && <span className="dot-badge">{data.unread > 9 ? '9+' : data.unread}</span>}
      </button>
      {open && (
        <div className="popover notif" role="dialog" aria-label="Notifications">
          <div className="notif-head">
            <h2>Notifications</h2>
            {data.unread > 0 && <button type="button" className="textbtn" onClick={markAll}>Mark all as read</button>}
          </div>
          <div className="notif-list">
            {data.items.length === 0 ? (
              <p className="notif-empty">You&apos;re all caught up.</p>
            ) : data.items.map((n) => (
              <button key={n._id} type="button" className={`notif-item${n.read ? '' : ' unread'}`} onClick={() => openItem(n)}>
                <span className={`notif-icon notif-icon-${n.type}`}><Icon name={ICONS[n.type] || 'bell'} size={15} /></span>
                <span>
                  <span className="notif-title">{n.title}</span>
                  {n.body && <span className="notif-body">{n.body}</span>}
                  <span className="notif-time" style={{ display: 'block' }}>{timeAgo(n.createdAt)}</span>
                </span>
                {!n.read ? <span className="notif-unread-dot" aria-label="unread" /> : <span />}
              </button>
            ))}
          </div>
          {data.items.some((n) => n.read) && (
            <div className="notif-foot">
              <button type="button" className="textbtn" onClick={clearRead}>Clear read notifications</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
