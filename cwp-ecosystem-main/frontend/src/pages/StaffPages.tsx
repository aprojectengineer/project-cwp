import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { RoleGate } from '../auth/RoleGate';
import { useAuth } from '../auth/AuthContext';
import { api, jobsUrl } from '../api/client';
import { ALL_TRADES } from '../data/constructionJobs';
import { ROLE_LABEL, ROLE_DESCRIPTION, type Role } from '../auth/roles';

function StaffShell({
  title,
  roleHint,
  children,
}: {
  title: string;
  roleHint?: string;
  children: React.ReactNode;
}) {
  const { user } = useAuth() as { user: { username?: string; role?: Role } | null };
  return (
    <div style={{ maxWidth: 980, margin: '0 auto', padding: 24 }}>
      <p>
        <Link to="/portal">← Portal</Link>
        {' · '}
        <Link to="/portal/dashboard">Dashboard</Link>
      </p>
      <h1>{title}</h1>
      <p style={{ color: '#555' }}>
        Signed in as <b>{user?.username || 'guest'}</b>
        {user?.role ? ` · ${ROLE_LABEL[user.role] || user.role}` : ''}
      </p>
      {roleHint && (
        <p style={{ background: '#F7F5F2', padding: 12, borderRadius: 12, fontSize: 14 }}>
          {roleHint}
        </p>
      )}
      {children}
    </div>
  );
}

/** Data Entry — add jobs (pending review by default) */
export function UploadPage() {
  const [form, setForm] = useState({
    title: '',
    company: '',
    city: '',
    state: 'Kerala',
    pay: '',
    trade: 'Civil',
    qualification: '',
    location_type: 'Site',
    job_type: 'Full-time',
  });
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMsg('');
    try {
      const res = await api('/api/jobs', {
        method: 'POST',
        json: { ...form, benefits: ['PF/ESIC'] },
      });
      setMsg(
        res.message ||
          `Job created: ${res.title} [${res.status || 'pending_review'}]`
      );
      setForm({ ...form, title: '', company: '', pay: '', qualification: '' });
    } catch (err: any) {
      setMsg(err.message || 'Failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <RoleGate perm="add_job">
      <StaffShell
        title="Data Entry — Add Job Listing"
        roleHint={ROLE_DESCRIPTION.data_entry}
      >
        <form onSubmit={submit} className="card">
          <label>Title</label>
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />
          <label>Company</label>
          <input
            value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
            required
          />
          <label>City</label>
          <input
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
          />
          <label>State</label>
          <input
            value={form.state}
            onChange={(e) => setForm({ ...form, state: e.target.value })}
          />
          <label>Pay</label>
          <input
            value={form.pay}
            onChange={(e) => setForm({ ...form, pay: e.target.value })}
            placeholder="₹45,000 / month"
          />
          <label>Trade</label>
          <select
            value={form.trade}
            onChange={(e) => setForm({ ...form, trade: e.target.value })}
          >
            {ALL_TRADES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <label>Qualification</label>
          <input
            value={form.qualification}
            onChange={(e) =>
              setForm({ ...form, qualification: e.target.value })
            }
          />
          <label>Location type</label>
          <select
            value={form.location_type}
            onChange={(e) =>
              setForm({ ...form, location_type: e.target.value })
            }
          >
            <option>Site</option>
            <option>Office</option>
            <option>Site+Office</option>
          </select>
          <label>Job type</label>
          <select
            value={form.job_type}
            onChange={(e) => setForm({ ...form, job_type: e.target.value })}
          >
            <option>Full-time</option>
            <option>Contract</option>
            <option>Daily-wage</option>
          </select>
          {msg && (
            <div className={msg.toLowerCase().includes('fail') ? 'err' : 'ok'}>
              {msg}
            </div>
          )}
          <button className="btn-primary" type="submit" disabled={loading}>
            {loading ? 'Saving…' : 'Submit for review'}
          </button>
        </form>
      </StaffShell>
    </RoleGate>
  );
}

/** Moderator — reports + hide suspicious jobs */
export function ModeratePage() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [msg, setMsg] = useState('');

  async function load() {
    try {
      const [j, r] = await Promise.all([
        api<{ jobs: any[] }>(jobsUrl({ status: 'all', limit: 100 })),
        api<{ reports: any[] }>('/api/reports').catch(() => ({ reports: [] })),
      ]);
      setJobs(j.jobs || []);
      setReports(r.reports || []);
    } catch (e: any) {
      setMsg(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function hideJob(id: string, hide: boolean) {
    try {
      await api(`/api/jobs/${id}/hide`, {
        method: 'PATCH',
        json: { hide },
      });
      setMsg(hide ? 'Job hidden' : 'Job restored');
      load();
    } catch (e: any) {
      setMsg(e.message);
    }
  }

  return (
    <RoleGate perm="moderate_jobs">
      <StaffShell
        title="Moderator — Safety & Review"
        roleHint={ROLE_DESCRIPTION.moderator}
      >
        {msg && <div className="ok">{msg}</div>}

        <h2>Open reports</h2>
        {reports.length === 0 && <p>No open reports.</p>}
        {reports.map((r) => (
          <div key={r.id} className="card" style={{ marginBottom: 10 }}>
            <b>{r.title}</b> — {r.company}
            <div>
              Reason: {r.reason} · Reporter: {r.reporter || '—'}
            </div>
            {r.details && <div style={{ color: '#666' }}>{r.details}</div>}
            <div style={{ marginTop: 8 }}>
              <button
                type="button"
                className="chip"
                onClick={() => hideJob(r.job_id, true)}
              >
                Hide job
              </button>
            </div>
          </div>
        ))}

        <h2 style={{ marginTop: 32 }}>All jobs (quick actions)</h2>
        {jobs.map((j) => (
          <div key={j.id} className="card" style={{ marginBottom: 10 }}>
            <b>{j.title}</b> — {j.company} · {j.city}
            <div>
              Status: <code>{j.status || 'published'}</code>
              {j.verified ? ' · Verified ✓' : ''}
            </div>
            <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
              {j.status !== 'hidden' ? (
                <button
                  type="button"
                  className="chip"
                  onClick={() => hideJob(j.id, true)}
                >
                  Hide
                </button>
              ) : (
                <button
                  type="button"
                  className="chip"
                  onClick={() => hideJob(j.id, false)}
                >
                  Unhide
                </button>
              )}
            </div>
          </div>
        ))}
      </StaffShell>
    </RoleGate>
  );
}

/** Editor — content quality on pending / published jobs */
export function EditPage() {
  const [jobs, setJobs] = useState<any[]>([]);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api<{ jobs: any[] }>(jobsUrl({ status: 'all', limit: 50 }))
      .then((d) => setJobs(d.jobs || []))
      .catch((e) => setMsg(e.message));
  }, []);

  return (
    <RoleGate perm="edit_job_content">
      <StaffShell
        title="Editor — Content Quality"
        roleHint={ROLE_DESCRIPTION.editor}
      >
        {msg && <div className="err">{msg}</div>}
        <p>
          Review job titles, descriptions and clarity. Flag issues for Admin if
          needed. Direct publish is reserved for Admin/Chief.
        </p>
        {jobs.map((j) => (
          <div key={j.id} className="card" style={{ marginBottom: 10 }}>
            <b>{j.title}</b> — {j.company}
            <div>
              {j.qualification} · {j.pay} · Status: {j.status || 'published'}
            </div>
          </div>
        ))}
        <p style={{ marginTop: 16 }}>
          <Link to="/portal/upload">Also add new listings →</Link>
        </p>
      </StaffShell>
    </RoleGate>
  );
}

/** Admin — approve jobs + manage application stages */
export function AdminPage() {
  const [pending, setPending] = useState<any[]>([]);
  const [apps, setApps] = useState<any[]>([]);
  const [msg, setMsg] = useState('');

  async function load() {
    try {
      const [jobs, applications] = await Promise.all([
        api<{ jobs: any[] }>(jobsUrl({ status: 'pending_review', limit: 50 })),
        api<{ applications: any[] }>('/api/applications'),
      ]);
      setPending(jobs.jobs || []);
      setApps(applications.applications || []);
    } catch (e: any) {
      setMsg(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function setJobStatus(id: string, status: string) {
    try {
      await api(`/api/jobs/${id}/status`, {
        method: 'PATCH',
        json: { status },
      });
      setMsg(`Job marked ${status}`);
      load();
    } catch (e: any) {
      setMsg(e.message);
    }
  }

  async function setStage(id: string, stage: string) {
    try {
      await api(`/api/applications/${id}/stage`, {
        method: 'PATCH',
        json: { stage },
      });
      setMsg(`Stage → ${stage}`);
      load();
    } catch (e: any) {
      setMsg(e.message);
    }
  }

  return (
    <RoleGate perm="manage_applications">
      <StaffShell
        title="Admin — Operations"
        roleHint={ROLE_DESCRIPTION.admin}
      >
        {msg && <div className="ok">{msg}</div>}

        <h2>Jobs pending review</h2>
        {pending.length === 0 && <p>No jobs waiting for approval.</p>}
        {pending.map((j) => (
          <div key={j.id} className="card" style={{ marginBottom: 10 }}>
            <b>{j.title}</b> — {j.company} · {j.city}
            <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn-primary"
                style={{ width: 'auto' }}
                onClick={() => setJobStatus(j.id, 'published')}
              >
                Approve & publish
              </button>
              <button
                type="button"
                className="chip"
                onClick={() => setJobStatus(j.id, 'rejected')}
              >
                Reject
              </button>
            </div>
          </div>
        ))}

        <h2 style={{ marginTop: 32 }}>Application pipeline</h2>
        {apps.length === 0 && <p>No applications yet.</p>}
        {apps.map((a) => (
          <div key={a.id} className="card" style={{ marginBottom: 10 }}>
            <b>{a.title}</b> — {a.company}
            <div>
              Seeker: {a.seeker_username} · <code>{a.tracking_id}</code>
            </div>
            <div style={{ marginTop: 8 }}>
              Stage:{' '}
              <select
                value={a.stage}
                onChange={(e) => setStage(a.id, e.target.value)}
              >
                {[
                  'Applied',
                  'Viewed',
                  'Shortlisted',
                  'Interview',
                  'Offer',
                  'Rejected',
                ].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ))}
      </StaffShell>
    </RoleGate>
  );
}

/** Chief Admin — overview + highest authority notes */
export function ChiefPage() {
  return (
    <RoleGate perm="manage_admin_accounts">
      <StaffShell
        title="Chief Admin"
        roleHint={ROLE_DESCRIPTION.chief_admin}
      >
        <div className="card">
          <h3>Authority</h3>
          <ul>
            <li>Full access to all modules</li>
            <li>Create / manage / suspend Admin accounts</li>
            <li>Assign and modify staff roles</li>
            <li>Platform settings and security oversight</li>
            <li>Audit logs and escalated disputes</li>
          </ul>
          <p style={{ color: '#666', fontSize: 14 }}>
            Admins cannot create or modify Chief Admin accounts. Website
            deletion remains disabled for safety.
          </p>
          <p>
            <Link to="/portal/admin">Go to Admin operations →</Link>
          </p>
        </div>
      </StaffShell>
    </RoleGate>
  );
}
