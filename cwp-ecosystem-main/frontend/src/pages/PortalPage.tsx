import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ALL_TRADES } from '../data/constructionJobs';
import { T, LANGS, type Lang } from '../i18n/dict';
import { useAuth } from '../auth/AuthContext';
import { api, jobsUrl } from '../api/client';
import { DUMMY_JOBS } from '../data/dummyContent';

type Job = {
  id: string;
  title: string;
  company: string;
  city: string;
  state: string;
  pay: string;
  trade: string;
  qualification: string;
  location_type: string;
  job_type: string;
  verified: boolean;
  benefits: string[];
};

const STAGES = ['Applied', 'Viewed', 'Shortlisted', 'Interview', 'Offer', 'Rejected'];

export default function PortalPage() {
  const [lang, setLang] = useState<Lang>('en');
  const [q, setQ] = useState('');
  const [trade, setTrade] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [applyMsg, setApplyMsg] = useState('');
  const [trackingId, setTrackingId] = useState('');
  const [trackResult, setTrackResult] = useState<any>(null);
  const [myApps, setMyApps] = useState<any[]>([]);
  const [view, setView] = useState<'jobs' | 'track' | 'my'>('jobs');

  const t = T[lang];
  const { user, logout } = useAuth();

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api<{ jobs: Job[]; total: number }>(
        jobsUrl({ q, trade, limit: 50 })
      );
      const apiJobs = data.jobs || [];
      if (apiJobs.length === 0) {
        const qn = q.trim().toLowerCase();
        const filtered = DUMMY_JOBS.filter((j) => {
          if (trade && j.trade !== trade) return false;
          if (!qn) return true;
          return (
            j.title.toLowerCase().includes(qn) ||
            j.company.toLowerCase().includes(qn) ||
            j.city.toLowerCase().includes(qn) ||
            j.trade.toLowerCase().includes(qn)
          );
        });
        setJobs(filtered as any);
        setTotal(filtered.length);
      } else {
        setJobs(apiJobs);
        setTotal(data.total || apiJobs.length);
      }
    } catch (e: any) {
      // Demo mode: show dummy jobs when API/DB is unavailable
      setError('');
      const qn = q.trim().toLowerCase();
      const filtered = DUMMY_JOBS.filter((j) => {
        if (trade && j.trade !== trade) return false;
        if (!qn) return true;
        return (
          j.title.toLowerCase().includes(qn) ||
          j.company.toLowerCase().includes(qn) ||
          j.city.toLowerCase().includes(qn) ||
          j.trade.toLowerCase().includes(qn)
        );
      });
      setJobs(filtered as any);
      setTotal(filtered.length);
    } finally {
      setLoading(false);
    }
  }, [q, trade]);

  useEffect(() => {
    const timer = setTimeout(loadJobs, 250);
    return () => clearTimeout(timer);
  }, [loadJobs]);

  async function handleSave(jobId: string) {
    if (!user) {
      setApplyMsg('Please log in to save jobs.');
      return;
    }
    try {
      await api('/api/saved-jobs', { method: 'POST', json: { job_id: jobId } });
      setApplyMsg('Job saved to your dashboard.');
    } catch (e: any) {
      setApplyMsg(e.message || 'Could not save');
    }
  }

  async function handleApply(jobId: string) {
    if (!user) {
      setApplyMsg('Please log in to apply.');
      return;
    }
    setApplyMsg('Submitting…');
    try {
      const res = await api('/api/applications', {
        method: 'POST',
        json: { job_id: jobId },
      });
      setApplyMsg(
        res.alreadyApplied
          ? `Already applied. Tracking ID: ${res.tracking_id}`
          : `Applied! Tracking ID: ${res.tracking_id}`
      );
      if (res.tracking_id) setTrackingId(res.tracking_id);
    } catch (e: any) {
      setApplyMsg(e.message || 'Apply failed');
    }
  }

  async function handleTrack() {
    if (!trackingId.trim()) return;
    setTrackResult(null);
    try {
      const data = await api(`/api/applications/track/${encodeURIComponent(trackingId.trim())}`);
      setTrackResult(data);
    } catch (e: any) {
      setTrackResult({ error: e.message });
    }
  }

  async function loadMyApps() {
    if (!user) return;
    try {
      const data = await api<{ applications: any[] }>('/api/applications/me');
      setMyApps(data.applications || []);
    } catch {
      setMyApps([]);
    }
  }

  useEffect(() => {
    if (view === 'my' && user) loadMyApps();
  }, [view, user]);

  const trades = showAll ? ALL_TRADES : ALL_TRADES.slice(0, 6);

  return (
    <div>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: 16,
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <b>CWP Jobs</b>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <select
            aria-label="Language"
            value={lang}
            onChange={(e) => setLang(e.target.value as Lang)}
          >
            {LANGS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
          {user ? (
            <>
              <span>
                {user.username} ({user.role})
              </span>
              <button type="button" className="chip" onClick={() => logout()}>
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login">Log in</Link>
              <Link to="/register">Sign up</Link>
            </>
          )}
          <Link to="/portal/upload">Upload</Link>
          <Link to="/portal/moderate">Moderate</Link>
          <Link to="/portal/edit">Edit</Link>
          <Link to="/portal/admin">Admin</Link>
          <Link to="/portal/chief">Chief</Link>
        </div>
      </header>

      <main style={{ maxWidth: 1120, margin: '0 auto', padding: 24 }}>
        <h1 style={{ fontSize: 32 }}>{t.tagline}</h1>
        <p>1 Tell us your trade → 2 See matching jobs → 3 Apply in 1 tap</p>
        <p>
          {t.who} — Site Worker / Engineer & Architect / Fresher & ITI
        </p>

        <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={'chip' + (view === 'jobs' ? ' selected' : '')}
            onClick={() => setView('jobs')}
          >
            Jobs
          </button>
          <button
            type="button"
            className={'chip' + (view === 'track' ? ' selected' : '')}
            onClick={() => setView('track')}
          >
            Track application
          </button>
          {user && (
            <button
              type="button"
              className={'chip' + (view === 'my' ? ' selected' : '')}
              onClick={() => setView('my')}
            >
              My applications
            </button>
          )}
        </div>

        {view === 'track' && (
          <div className="card" style={{ marginBottom: 24 }}>
            <h2>Track your application</h2>
            <p>Enter the Tracking ID you received when you applied.</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                value={trackingId}
                onChange={(e) => setTrackingId(e.target.value.toUpperCase())}
                placeholder="CWP-XXXX-XXXX"
              />
              <button type="button" className="btn-primary" onClick={handleTrack}>
                Track
              </button>
            </div>
            {trackResult && (
              <div style={{ marginTop: 16 }}>
                {trackResult.error ? (
                  <div className="err">{trackResult.error}</div>
                ) : (
                  <>
                    <p>
                      <b>{trackResult.job?.title}</b> at {trackResult.job?.company} ·{' '}
                      {trackResult.job?.city}
                    </p>
                    <p>
                      Tracking ID: <code>{trackResult.tracking_id}</code>
                    </p>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
                      {(trackResult.stages || STAGES).map((s: string) => (
                        <span
                          key={s}
                          className={
                            'chip' + (s === trackResult.stage ? ' selected' : '')
                          }
                          style={{
                            opacity:
                              STAGES.indexOf(s) <= STAGES.indexOf(trackResult.stage)
                                ? 1
                                : 0.45,
                          }}
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {view === 'my' && user && (
          <div className="card" style={{ marginBottom: 24 }}>
            <h2>My applications</h2>
            {myApps.length === 0 ? (
              <p>No applications yet.</p>
            ) : (
              myApps.map((a) => (
                <div key={a.id} style={{ marginBottom: 12, borderBottom: '1px solid #EDE8E0', paddingBottom: 8 }}>
                  <b>{a.title}</b> — {a.company} · {a.city}
                  <div>
                    Stage: <span className="chip selected">{a.stage}</span> · ID:{' '}
                    <code>{a.tracking_id}</code>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {view === 'jobs' && (
          <>
            <input
              aria-label={t.search}
              placeholder={t.search}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              style={{
                width: '100%',
                minHeight: 52,
                borderRadius: 14,
                border: '1px solid #EDE8E0',
                padding: '0 16px',
              }}
            />

            <div
              style={{
                display: 'flex',
                gap: 8,
                flexWrap: 'wrap',
                marginTop: 16,
              }}
            >
              {trades.map((x) => (
                <button
                  key={x}
                  type="button"
                  className={'chip' + (trade === x ? ' selected' : '')}
                  onClick={() => setTrade(trade === x ? '' : x)}
                >
                  {trade === x ? '✓ ' : ''}
                  {x}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setShowAll(!showAll)} style={{ marginTop: 8 }}>
              {t.allTrades} ▾
            </button>

            {applyMsg && (
              <div className={applyMsg.includes('Applied') || applyMsg.includes('Already') ? 'ok' : 'err'} style={{ marginTop: 12 }}>
                {applyMsg}
              </div>
            )}

            <h2>
              {t.seeJobs} ({total})
            </h2>

            {error && <div className="err">{error}</div>}
            {loading && <p>Loading jobs…</p>}

            {!loading && jobs.length === 0 && !error && (
              <p>{t.noJobs}. Run seed-jobs.sql if the database is empty.</p>
            )}

            {jobs.map((j) => (
              <article key={j.id} className="card" style={{ margin: '12px 0' }}>
                <b>{j.title}</b> — {j.company}{' '}
                {j.verified && <span>· {t.verified} ✓</span>}
                <div>
                  {j.city}, {j.state} · {j.pay} · {j.job_type} · {j.location_type}
                </div>
                <div>
                  {j.qualification} · {(j.benefits || []).join(' · ')}
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ width: 'auto' }}
                    onClick={() => handleApply(j.id)}
                  >
                    {t.apply}
                  </button>
                  <button
                    type="button"
                    className="chip"
                    onClick={() => handleSave(j.id)}
                  >
                    Save
                  </button>
                </div>
              </article>
            ))}
          </>
        )}
      </main>
    </div>
  );
}
