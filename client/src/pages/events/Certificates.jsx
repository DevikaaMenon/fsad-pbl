import { useEffect, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import PropTypes from 'prop-types';
import { api } from '../../api.js';
import Icon from '../../components/Icon.jsx';
import { EmptyState, Loading } from '../../components/Bits.jsx';
import { formatDate } from '../../lib/format.js';
import { canManage } from '../../lib/permissions.js';

// short reference printed on each certificate, derived from the registration id
const refFor = (reg) => `CH-${reg._id.slice(-8).toUpperCase()}`;

function Certificate({ reg, event, club }) {
  return (
    <article className="cert">
      <div className="cert-frame">
        <div className="cert-inner">
          <p className="cert-org">RV College of Engineering</p>
          <p className="cert-dept">Student Activities Office · {club.name}</p>
          <h2 className="cert-title">Certificate of Participation</h2>
          <div className="cert-rule" />
          <p className="cert-lead">This is to certify that</p>
          <p className="cert-name">{reg.name}</p>
          <p className="cert-usn">USN {reg.usn}</p>
          <p className="cert-text">
            participated in <strong>{event.title}</strong>, organised by the <strong>{club.name}</strong>,
            held on <strong>{formatDate(event.date, { day: 'numeric', month: 'long', year: 'numeric' })}</strong> at {event.venue}.
          </p>
          <div className="cert-sign">
            <div><strong>{club.coordinator}</strong>Faculty Coordinator</div>
            <div className="cert-seal">RVCE<br />Clubs</div>
            <div><strong>Dean, Student Affairs</strong>Student Activities Office</div>
          </div>
        </div>
      </div>
      <span className="cert-id">Ref. {refFor(reg)}</span>
    </article>
  );
}
Certificate.propTypes = { reg: PropTypes.object.isRequired, event: PropTypes.object.isRequired, club: PropTypes.object.isRequired };

// /events/:id/certificates: managers get one page per attendee, students get their own.
export default function Certificates() {
  const { id } = useParams();
  const { user, setCrumb } = useOutletContext();
  const [state, setState] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const event = await api.get('events', id);
        setCrumb(event._id, event.title);
        const club = await api.get('clubs', event.club);
        let regs = [];
        if (canManage(user, event.club)) regs = (await api.list('registrations', { event: id })).filter((r) => r.attended);
        else if (event.myRegistration?.attended) regs = [{ ...event.myRegistration, name: user.name }];
        regs.sort((a, b) => a.name.localeCompare(b.name));
        setState({ event, club, regs });
      } catch (err) {
        setError(err.message);
      }
    })();
  }, [id, user, setCrumb]);

  if (error) return <EmptyState title={error}><Link to="/events" className="btn btn-quiet">Back to events</Link></EmptyState>;
  if (!state) return <Loading />;
  const { event, club, regs } = state;

  if (event.status !== 'Completed') {
    return (
      <EmptyState title="Certificates are issued after the event">
        <p>They become available once the event is marked completed and attendance is taken.</p>
        <Link to={`/events/${id}`} className="btn btn-quiet">Back to event</Link>
      </EmptyState>
    );
  }
  if (regs.length === 0) {
    return (
      <EmptyState title="No certificates to show">
        <p>Certificates are only issued to students marked as present.</p>
        <Link to={`/events/${id}`} className="btn btn-quiet">Back to event</Link>
      </EmptyState>
    );
  }

  return (
    <>
      <div className="cert-toolbar">
        <div>
          <h1>Certificates</h1>
          <p className="page-subtitle">{event.title} · {regs.length} participant{regs.length === 1 ? '' : 's'}</p>
        </div>
        <div className="page-actions">
          <Link to={`/events/${id}`} className="btn btn-quiet">Back to event</Link>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            <Icon name="print" size={16} /> {regs.length > 1 ? 'Print all' : 'Print / save as PDF'}
          </button>
        </div>
      </div>
      <div className="certs">
        {regs.map((r) => <Certificate key={r._id} reg={r} event={event} club={club} />)}
      </div>
    </>
  );
}
