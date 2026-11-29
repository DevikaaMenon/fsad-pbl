import { useEffect, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { api, USER_ROLES } from '../../api.js';
import Icon from '../../components/Icon.jsx';
import FilterForm, { cleanParams } from '../../components/FilterForm.jsx';
import { EmptyState, ErrorNote, Loading, Monogram, PageHeader } from '../../components/Bits.jsx';
import DataTable from '../../components/DataTable.jsx';
import { csvName, downloadCsv } from '../../lib/csv.js';
import useClubs from '../../hooks/useClubs.js';
import useConfirm from '../../hooks/useConfirm.jsx';
import { initials, plural, timeAgo } from '../../lib/format.js';

export default function UserList() {
  const { user: me, notify } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = { q: searchParams.get('q') || '', role: searchParams.get('role') || '' };
  const { clubs, clubsById } = useClubs();
  const [users, setUsers] = useState(null);
  const [error, setError] = useState('');
  // a user switched to "lead" waits here until a club is picked
  const [pendingLead, setPendingLead] = useState(null);
  const [confirm, dialog] = useConfirm();

  useEffect(() => {
    api.list('users', filters)
      .then((data) => { setUsers(data); setError(''); })
      .catch((err) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  async function save(user, changes, message) {
    try {
      const updated = await api.update('users', user._id, changes);
      setUsers((list) => list.map((u) => (u._id === updated._id ? updated : u)));
      setPendingLead(null);
      notify(message);
    } catch (err) {
      notify(err.message, 'error');
    }
  }

  function handleRole(user, role) {
    if (role === 'lead') {
      setPendingLead(user._id); // ask for the club first
      return;
    }
    save(user, { role }, `${user.name} is now ${USER_ROLES.find((r) => r.value === role).label.toLowerCase()}`);
  }

  function handleClub(user, clubId) {
    if (!clubId) return;
    save(user, { role: 'lead', leadClub: clubId }, `${user.name} now leads ${clubsById[clubId]?.name}`);
  }

  function handleDelete(user) {
    confirm({
      title: `Delete ${user.name}'s account?`,
      message: 'They will no longer be able to log in. Their club memberships and registrations stay.',
      confirmLabel: 'Delete account',
      danger: true,
      onConfirm: async () => {
        try {
          await api.remove('users', user._id);
          setUsers((list) => list.filter((u) => u._id !== user._id));
          notify('Account deleted');
        } catch (err) {
          notify(err.message, 'error');
        }
      },
    });
  }

  const fields = [
    { name: 'q', label: 'Name, email or USN', placeholder: 'Search', wide: true },
    { name: 'role', label: 'Role', options: USER_ROLES, allLabel: 'Any role' },
  ];

  const columns = [
    {
      key: 'name', label: 'Person', sortValue: (u) => u.name,
      render: (u) => (
        <span className="person">
          <span className={`avatar avatar-sm avatar-${u.role}`}>{initials(u.name)}</span>
          <span>
            <span className="cell-strong">{u.name}{u._id === me._id && <span className="muted"> (you)</span>}</span>
            <span className="cell-sub">{u.email}</span>
          </span>
        </span>
      ),
    },
    { key: 'usn', label: 'USN', sortValue: (u) => u.usn, render: (u) => <span className="mono">{u.usn || '—'}</span> },
    {
      key: 'role', label: 'Role', sortValue: (u) => u.role,
      render: (u) => (
        <select
          className="roleselect roleselect-lead"
          value={pendingLead === u._id ? 'lead' : u.role}
          onChange={(e) => handleRole(u, e.target.value)}
          disabled={u._id === me._id}
          aria-label={`Role of ${u.name}`}
        >
          {USER_ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
      ),
    },
    {
      key: 'leads', label: 'Leads', sortValue: (u) => clubsById[u.leadClub]?.name,
      render: (u) => {
        const choosingClub = pendingLead === u._id;
        const club = clubsById[u.leadClub];
        if (choosingClub || u.role === 'lead') {
          return (
            <select
              className={`roleselect${choosingClub && !u.leadClub ? ' roleselect-attention' : ''}`}
              value={choosingClub && u.role !== 'lead' ? '' : u.leadClub || ''}
              onChange={(e) => handleClub(u, e.target.value)}
              aria-label={`Club led by ${u.name}`}
            >
              <option value="">Pick a club…</option>
              {clubs.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          );
        }
        return club ? <span className="cell-club"><Monogram name={club.name} category={club.category} size="sm" /> {club.name}</span> : <span className="muted">—</span>;
      },
    },
    { key: 'lastLoginAt', label: 'Last login', sortValue: (u) => u.lastLoginAt || '', render: (u) => <span className="nowrap muted">{u.lastLoginAt ? timeAgo(u.lastLoginAt) : 'Never'}</span> },
    {
      key: 'actions', className: 'cell-actions',
      render: (u) => (pendingLead === u._id ? (
        <button type="button" className="textbtn" onClick={() => setPendingLead(null)}>Cancel</button>
      ) : u._id !== me._id && (
        <button type="button" className="iconbtn iconbtn-danger" title="Delete account" onClick={() => handleDelete(u)}>
          <Icon name="trash" size={16} />
        </button>
      )),
    },
  ];

  const counts = (users || []).reduce((acc, u) => ({ ...acc, [u.role]: (acc[u.role] || 0) + 1 }), {});

  return (
    <>
      <PageHeader title="Users" subtitle="Accounts, roles and club lead assignments">
        {users?.length > 0 && (
          <button type="button" className="btn btn-quiet" onClick={() => downloadCsv(csvName('user accounts'), [
            { label: 'Name', value: (u) => u.name },
            { label: 'Email', value: (u) => u.email },
            { label: 'USN', value: (u) => u.usn },
            { label: 'Role', value: (u) => USER_ROLES.find((r) => r.value === u.role)?.label },
            { label: 'Leads', value: (u) => clubsById[u.leadClub]?.name || '' },
            { label: 'Last login', value: (u) => (u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('en-IN') : '') },
          ], users)}
          >
            <Icon name="download" size={16} /> Export CSV
          </button>
        )}
      </PageHeader>
      <FilterForm fields={fields} initialValues={filters} onApply={(v) => setSearchParams(cleanParams(v))} />
      <ErrorNote message={error} />
      {!users ? <Loading /> : users.length === 0 ? <EmptyState title="No accounts match" /> : (
        <section className="card">
          <header className="card-head">
            <h2>{plural(users.length, 'account')}</h2>
            <span className="countline">{USER_ROLES.filter((r) => counts[r.value]).map((r) => `${counts[r.value]} ${r.label.toLowerCase()}${counts[r.value] === 1 ? '' : 's'}`).join(' · ')}</span>
          </header>
          <DataTable columns={columns} rows={users} initialSort={{ key: 'name', dir: 'asc' }} />
        </section>
      )}
      {dialog}
    </>
  );
}
