import PropTypes from 'prop-types';
import Icon from '../../components/Icon.jsx';

// Two-panel frame shared by the login and sign-up pages
export default function AuthShell({ title, subtitle, children }) {
  return (
    <div className="auth">
      <aside className="auth-side">
        <div className="brand">
          <span className="brand-mark">CH</span>
          <span>
            <span className="brand-name">ClubHub</span>
            <span className="brand-sub">RVCE Student Activities</span>
          </span>
        </div>
        <div className="auth-pitch">
          <p className="auth-quote">The student activities portal for RV College of Engineering.</p>
          <ul>
            <li><Icon name="check" size={16} /> Browse clubs and apply for membership</li>
            <li><Icon name="check" size={16} /> Register for events and download participation certificates</li>
            <li><Icon name="check" size={16} /> Club leads manage members, events and attendance</li>
          </ul>
        </div>
        <p className="auth-foot">© {new Date().getFullYear()} Student Activities Office, RV College of Engineering, Bengaluru</p>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <h1>{title}</h1>
          {subtitle && <p className="muted auth-sub">{subtitle}</p>}
          {children}
        </div>
      </main>
    </div>
  );
}

AuthShell.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.node,
  children: PropTypes.node.isRequired,
};
