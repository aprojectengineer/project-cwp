import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { api } from '../api/client';
import { dashboardFor, ROLE_LABEL, type Role } from '../auth/roles';

const STAGES = ['Applied', 'Viewed', 'Shortlisted', 'Interview', 'Offer', 'Rejected'];

export default function DashboardPage() {
  const { user, logout } = useAuth() as {
    user: { username?: string; role?: Role; email?: string } | null;
    logout: () => Promise<void>;
  };
  const [apps, setApps] = useState<any[]>([]);
  const [saved, setSaved] = useState<any[]>([]);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!user) return;
    Promise.all([
      api<{ applications: any[] }>('/api/applications/me').catch(() => ({
        applications: [],
      })),
      api<{ jobs: any[] }>('/api/saved-jobs').catch(() => ({ jobs: [] })),
    ]).then(([a, s]) => {
      setApps(a.applications || []);
      setSaved(s.jobs || []);
    });
  }, [user]);

  if (!user) {
    return (
      <div className="card auth-card">
        <h1>Candidate Dashboard</h1>
        <p>Please <Link to="/login">log in</Link> to view your applications.</p>
      </div>
    );
  }

  // Staff users get redirected conceptually via their own dashboards
  const role = user.role as Role;

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', padding: 24 }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 8,
          marginBottom: 24,
        }}
      >
        <div>
          <h1 style={{ margin: 0 }}>Command Center</h1>
          <p style={{ margin: '4px 0 0', color: '#555' }}>
            {user.username} · {ROLE_LABEL[role] || role}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to="/portal" className="chip">
            Browse jobs
          </Link>
          {role && role !== 'seeker' && (
            <Link to={dashboardFor(role)} className="chip">
              Staff tools
            </Link>
          )}
          <button type="button" className="chip" onClick={() => logout()}>
            Log out
          </button>
        </div>
      </header>

      {/* Profile strength placeholder (no real AI) */}
      <div className="card" style={{ marginBottom: 20 }}>
        <h3>Profile strength</h3>
        <div
          style={{
            height: 10,
            background: '#EDE8E0',
            borderRadius: 999,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: '62%',
              height: '100%',
              background: '#C96442',
            }}
          />
        </div>
        <p style={{ fontSize: 14, color: '#666', marginTop: 8 }}>
          Add qualification and a complete profile to improve match quality.
          (AI tips can be plugged in later.)
        </p>
      </div>

      <h2>My applications ({apps.length})</h2>
      {apps.length === 0 && (
        <p>
          No applications yet. <Link to="/portal">Find a job</Link>
        </p>
      )}
      {apps.map((a) => (
        <div key={a.id} className="card" style={{ marginBottom: 12 }}>
          <b>{a.title}</b> — {a.company} · {a.city}
          <div style={{ marginTop: 8 }}>
            Tracking: <code>{a.tracking_id}</code>
          </div>
          <div
            style={{
              display: 'flex',
              gap: 6,
              flexWrap: 'wrap',
              marginTop: 10,
            }}
          >
            {STAGES.map((s) => (
              <span
                key={s}
                className={'chip' + (s === a.stage ? ' selected' : '')}
                style={{
                  opacity: STAGES.indexOf(s) <= STAGES.indexOf(a.stage) ? 1 : 0.4,
                  fontSize: 12,
                }}
              >
                {s}
              </span>
            ))}
          </div>
        </div>
      ))}

      <h2 style={{ marginTop: 32 }}>Saved jobs ({saved.length})</h2>
      {saved.length === 0 && <p>No saved jobs yet.</p>}
      {saved.map((j) => (
        <div key={j.id} className="card" style={{ marginBottom: 10 }}>
          <b>{j.title}</b> — {j.company} · {j.city} · {j.pay}
          {j.verified && ' · Verified ✓'}
        </div>
      ))}

      {msg && <div className="err">{msg}</div>}
    </div>
  );
}
