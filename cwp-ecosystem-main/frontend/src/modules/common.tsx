import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';

export const STATES = [
  'Andhra Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Odisha', 'Punjab',
  'Rajasthan', 'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

export function fmtDate(d?: string | null) {
  if (!d) return '';
  const [y, m, day] = d.slice(0, 10).split('-').map(Number);
  if (!y) return d;
  return new Date(y, m - 1, day).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function Page({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <div style={{ maxWidth: 980, margin: '0 auto', padding: 24 }}>
      <h1 style={{ marginBottom: 4 }}>{title}</h1>
      {sub && <p style={{ color: '#555', marginTop: 0 }}>{sub}</p>}
      {children}
    </div>
  );
}

export function Msg({ ok, err }: { ok?: string; err?: string }) {
  if (err) return <div className="err" role="alert">{err}</div>;
  if (ok) return <div className="ok" role="status">{ok}</div>;
  return null;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label style={{ display: 'block', margin: '12px 0 4px', fontSize: 14, fontWeight: 600 }}>
      {label}
      <div style={{ fontWeight: 400, marginTop: 4 }}>{children}</div>
    </label>
  );
}

export const textarea: React.CSSProperties = {
  width: '100%', minHeight: 110, borderRadius: 14, border: '1px solid #EDE8E0',
  padding: 12, background: '#FFFEFB', font: 'inherit', boxSizing: 'border-box',
};

export function NeedLogin({ what }: { what: string }) {
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <p>Please <Link to="/login">log in</Link> or <Link to="/register">sign up</Link> to {what}.</p>
    </div>
  );
}

/** Small data-loading hook: re-runs whenever `path` changes. */
export function useApi<T = any>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!!path);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return;
    let live = true;
    setLoading(true);
    setError('');
    api<T>(path)
      .then((d) => live && setData(d))
      .catch((e) => live && setError(e.message || 'Could not load'))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [path, tick]);
  return { data, error, loading, reload: () => setTick((t) => t + 1) };
}

export function ModuleTabs({
  active,
}: {
  active: 'directory' | 'news' | 'events' | 'jobs' | 'forum' | 'photos' | 'products' | 'tenders' | 'tools';
}) {
  const items: [string, string, string][] = [
    ['jobs', 'Jobs', '/portal'],
    ['directory', 'Directory', '/directory'],
    ['news', 'News', '/news'],
    ['events', 'Events', '/events'],
    ['forum', 'Forum', '/forum'],
    ['photos', 'Photos', '/photos'],
    ['products', 'Products', '/products'],
    ['tenders', 'Tenders', '/tenders'],
    ['tools', 'Tools', '/tools'],
  ];
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '12px 24px 0' }}>
      {items.map(([k, label, to]) => (
        <Link key={k} to={to}>
          <button className={`chip ${active === k ? 'selected' : ''}`}>{label}</button>
        </Link>
      ))}
    </div>
  );
}
