import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { RoleGate } from '../auth/RoleGate';
import { api } from '../api/client';
import { Page, Msg, useApi } from '../modules/common';

type Action = { label: string; method: 'PATCH'; path: (x: any) => string; body: unknown };

/** One staff queue. Backend enforces which role may perform each action. */
function Queue({
  title, path, field, actions, render, empty = 'Nothing pending.',
}: {
  title: string; path: string; field: string; actions: Action[];
  render: (x: any) => ReactNode; empty?: string;
}) {
  const q = useApi<any>(path);
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({});
  const items: any[] = q.data?.[field] || [];

  async function run(a: Action, x: any) {
    setMsg({});
    try {
      await api(a.path(x), { method: a.method, json: a.body });
      setMsg({ ok: `${a.label}: done` });
      q.reload();
    } catch (e: any) {
      setMsg({ err: e.message });
    }
  }

  return (
    <section className="card" style={{ marginBottom: 16 }}>
      <h2 style={{ marginTop: 0 }}>{title} <small style={{ color: '#888' }}>({items.length})</small></h2>
      {/* 403 means "your role does not use this queue", which is expected for some roles. */}
      {q.error && !/not allowed/i.test(q.error) && <Msg err={q.error} />}
      {q.error && /not allowed/i.test(q.error) && <p style={{ color: '#888' }}>Not available for your role.</p>}
      <Msg ok={msg.ok} err={msg.err} />
      {!q.error && items.length === 0 && !q.loading && <p style={{ color: '#666' }}>{empty}</p>}
      {items.map((x) => (
        <div key={x.id} style={{ borderTop: '1px solid #EDE8E0', padding: '10px 0' }}>
          {render(x)}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
            {actions.map((a) => (
              <button key={a.label} className="chip" onClick={() => run(a, x)}>{a.label}</button>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

const status = (base: string, s: string, label: string): Action => ({
  label, method: 'PATCH', path: (x) => `${base}/${x.id}/status`, body: { status: s },
});

/** /portal/review — Moderator, Editor, Admin, Chief */
export default function ReviewPage() {
  return (
    <RoleGate perm="review_content">
      <Page title="Content review" sub="Directory, News and Events queues. Publishing needs Admin; hiding needs Moderator or above.">
        <p><Link to="/portal">← Portal</Link></p>

        <Queue title="Directory: listings pending" path="/api/directory/admin/businesses?status=pending_review" field="businesses"
          render={(b) => (
            <div>
              <Link to={`/directory/${b.id}`}><b>{b.name}</b></Link> · {b.business_type} · {[b.city, b.state].filter(Boolean).join(', ')}
              <div style={{ color: '#666', fontSize: 13 }}>
                GSTIN {b.has_gstin ? 'provided' : 'none'} · PAN {b.has_pan ? 'provided' : 'none'} · {b.phone}
              </div>
            </div>
          )}
          actions={[
            status('/api/directory/businesses', 'published', 'Publish'),
            status('/api/directory/businesses', 'rejected', 'Reject'),
            { label: 'Verify L1', method: 'PATCH', path: (x) => `/api/directory/businesses/${x.id}/verification`, body: { level: 1 } },
            { label: 'Verify L2', method: 'PATCH', path: (x) => `/api/directory/businesses/${x.id}/verification`, body: { level: 2 } },
          ]} />

        <Queue title="Directory: reviews to moderate" path="/api/directory/admin/reviews" field="reviews"
          render={(r) => <div><b>{r.business}</b>: {'★'.repeat(r.rating)} by {r.reviewer}<p style={{ margin: '4px 0' }}>{r.body}</p></div>}
          actions={[
            { label: 'Approve', method: 'PATCH', path: (x) => `/api/directory/reviews/${x.id}`, body: { status: 'approved' } },
            { label: 'Reject', method: 'PATCH', path: (x) => `/api/directory/reviews/${x.id}`, body: { status: 'rejected' } },
          ]} />

        <Queue title="Directory: ownership claims" path="/api/directory/admin/claims" field="claims"
          render={(c) => <div><b>{c.business}</b> claimed by {c.claimant} ({c.email})<p style={{ margin: '4px 0' }}>{c.note}</p></div>}
          actions={[
            { label: 'Approve', method: 'PATCH', path: (x) => `/api/directory/claims/${x.id}`, body: { status: 'approved' } },
            { label: 'Reject', method: 'PATCH', path: (x) => `/api/directory/claims/${x.id}`, body: { status: 'rejected' } },
          ]} />

        <Queue title="News: stories pending" path="/api/news/articles/admin/queue?status=pending_review" field="articles"
          render={(a) => <div><Link to={`/news/${a.slug}`}><b>{a.title}</b></Link> · by {a.author || 'unknown'} {a.is_sponsored && '· SPONSORED'}</div>}
          actions={[
            status('/api/news/articles', 'published', 'Publish'),
            status('/api/news/articles', 'rejected', 'Reject'),
            status('/api/news/articles', 'hidden', 'Hide'),
          ]} />

        <Queue title="Events: submissions pending" path="/api/events/admin/queue?status=pending_review" field="events"
          render={(e) => (
            <div>
              <Link to={`/events/${e.slug}`}><b>{e.title}</b></Link> · {e.starts_on} · {e.city || 'city n/a'} · by {e.submitted_by || 'unknown'}
              <div style={{ color: '#666', fontSize: 13 }}>
                Official site: {e.website ? <a href={e.website} target="_blank" rel="noopener noreferrer nofollow">{e.website}</a> : 'not provided. Verify dates before publishing.'}
              </div>
            </div>
          )}
          actions={[
            status('/api/events', 'published', 'Publish'),
            status('/api/events', 'rejected', 'Reject'),
            status('/api/events', 'hidden', 'Hide'),
          ]} />

        <Queue title="Events: gallery photos to moderate" path="/api/events/admin/gallery" field="items"
          render={(g) => (
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <img src={g.image_url} alt={g.caption || 'pending photo'} referrerPolicy="no-referrer" style={{ width: 96, height: 72, objectFit: 'cover', borderRadius: 8, background: '#EDE8E0' }} />
              <span>{g.event}{g.caption && ` · ${g.caption}`}</span>
            </div>
          )}
          actions={[
            { label: 'Approve', method: 'PATCH', path: (x) => `/api/events/gallery/${x.id}`, body: { status: 'approved' } },
            { label: 'Reject', method: 'PATCH', path: (x) => `/api/events/gallery/${x.id}`, body: { status: 'rejected' } },
          ]} />
      </Page>
    </RoleGate>
  );
}
