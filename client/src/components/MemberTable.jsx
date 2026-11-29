import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';
import DataTable from './DataTable.jsx';
import { Monogram } from './Bits.jsx';
import { ROLES } from '../api.js';
import { formatDate, initials } from '../lib/format.js';
import { downloadCsv } from '../lib/csv.js';

const ROLE_ORDER = Object.fromEntries(ROLES.map((r, i) => [r, i]));

// CSV of a member list (used by the Members page and a club's Members tab)
export function exportMembers(filename, members, clubsById) {
  downloadCsv(filename, [
    { label: 'Name', value: (m) => m.name },
    { label: 'USN', value: (m) => m.usn },
    { label: 'Email', value: (m) => m.email },
    { label: 'Club', value: (m) => clubsById?.[m.club]?.name || '' },
    { label: 'Role', value: (m) => m.role },
    { label: 'Joined on', value: (m) => m.joinedOn },
  ], members);
}

// Role changes and deletes are reported to the parent through onRoleChange / onDelete.
export default function MemberTable({ members, clubsById, onRoleChange, onDelete }) {
  const columns = [
    {
      key: 'name',
      label: 'Name',
      sortValue: (m) => m.name,
      render: (m) => (
        <span className="person">
          <span className="avatar avatar-sm">{initials(m.name)}</span>
          <span>
            <span className="cell-strong">{m.name}</span>
            {m.email && <span className="cell-sub">{m.email}</span>}
          </span>
        </span>
      ),
    },
    { key: 'usn', label: 'USN', sortValue: (m) => m.usn, render: (m) => <span className="mono">{m.usn}</span> },
    ...(clubsById ? [{
      key: 'club',
      label: 'Club',
      sortValue: (m) => clubsById[m.club]?.name,
      render: (m) => {
        const club = clubsById[m.club];
        return club ? (
          <Link to={`/clubs/${club._id}/members`} className="cell-club">
            <Monogram name={club.name} category={club.category} size="sm" /> {club.name}
          </Link>
        ) : '—';
      },
    }] : []),
    {
      key: 'role',
      label: 'Role',
      sortValue: (m) => ROLE_ORDER[m.role],
      render: (m) => (
        <select
          className={`roleselect${m.role !== 'Member' ? ' roleselect-lead' : ''}`}
          value={m.role}
          onChange={(e) => onRoleChange(m, e.target.value)}
          aria-label={`Role of ${m.name}`}
        >
          {ROLES.map((r) => <option key={r}>{r}</option>)}
        </select>
      ),
    },
    {
      key: 'joinedOn',
      label: 'Joined',
      sortValue: (m) => m.joinedOn,
      render: (m) => <span className="nowrap">{formatDate(m.joinedOn, { day: 'numeric', month: 'short', year: 'numeric' })}</span>,
    },
    {
      key: 'actions',
      className: 'cell-actions',
      render: (m) => (
        <>
          <Link to={`/members/${m._id}/edit`} className="iconbtn" title="Edit"><Icon name="edit" size={16} /></Link>
          <button type="button" className="iconbtn iconbtn-danger" title="Remove" onClick={() => onDelete(m)}>
            <Icon name="trash" size={16} />
          </button>
        </>
      ),
    },
  ];

  return <DataTable columns={columns} rows={members} initialSort={{ key: 'role', dir: 'asc' }} emptyText="No members" />;
}

MemberTable.propTypes = {
  members: PropTypes.arrayOf(PropTypes.object).isRequired,
  clubsById: PropTypes.object,
  onRoleChange: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
};
