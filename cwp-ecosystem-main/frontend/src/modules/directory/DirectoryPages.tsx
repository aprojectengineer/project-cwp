import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { Page, Msg, Field, NeedLogin, ModuleTabs, STATES, textarea, useApi } from '../common';
import { DUMMY_BUSINESSES } from '../../data/dummyContent';

const TYPES = ['manufacturer', 'distributor', 'dealer', 'retailer', 'contractor', 'consultant', 'freelancer'];
const LEVEL_LABEL = ['Unverified', 'Level 1 · Contact verified', 'Level 2 · Documents verified', 'Level 3 · Bank verified'];

type Category = { id: string; parent_id: string | null; name: string; slug: string };

function Stars({ value }: { value: number | null }) {
  if (value == null) return <span style={{ color: '#888' }}>No ratings yet</span>;
  return <span aria-label={`${value} out of 5`}>{'★'.repeat(Math.round(value))}{'☆'.repeat(5 - Math.round(value))} {value}</span>;
}

function VerifiedBadge({ level }: { level: number }) {
  if (!level) return null;
  return (
    <span style={{ background: '#E6EFE8', color: '#166534', borderRadius: 999, padding: '2px 10px', fontSize: 12, fontWeight: 600 }}>
      ✓ {LEVEL_LABEL[level] || `Level ${level}`}
    </span>
  );
}

/** /directory — search + filters + list */
export function DirectoryHome() {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [type, setType] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (category) p.set('category', category);
    if (city) p.set('city', city);
    if (state) p.set('state', state);
    if (type) p.set('business_type', type);
    if (verifiedOnly) p.set('min_verification', '1');
    const t = setTimeout(() => setDebounced(p.toString()), 250);
    return () => clearTimeout(t);
  }, [q, category, city, state, type, verifiedOnly]);

  const cats = useApi<{ categories: Category[] }>('/api/directory/categories');
  const list = useApi<{ businesses: any[]; total: number }>(`/api/directory/businesses?${debounced}`);
  const businesses =
    list.data?.businesses && list.data.businesses.length > 0
      ? list.data.businesses
      : DUMMY_BUSINESSES.filter((b) => {
          const qq = q.trim().toLowerCase();
          if (city && !b.city.toLowerCase().includes(city.toLowerCase())) return false;
          if (state && b.state !== state) return false;
          if (type && b.business_type !== type) return false;
          if (verifiedOnly && !(b.verification_level > 0)) return false;
          if (!qq) return true;
          return (
            b.name.toLowerCase().includes(qq) ||
            (b.short_description || '').toLowerCase().includes(qq) ||
            b.city.toLowerCase().includes(qq)
          );
        });
  const totalCount = list.data?.businesses && list.data.businesses.length > 0 ? (list.data.total ?? businesses.length) : businesses.length;
  const groups = (cats.data?.categories || []).filter((c) => !c.parent_id);
  const leaves = (cats.data?.categories || []).filter((c) => c.parent_id);

  return (
    <div>
      <ModuleTabs active="directory" />
      <Page title="Construction Directory" sub="Architects, contractors, dealers, manufacturers and more, with transparent verification.">
        <div className="card" style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))' }}>
          <input aria-label="Search" placeholder="Search business, trade or city" value={q} onChange={(e) => setQ(e.target.value)} />
          <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {groups.map((g) => (
              <optgroup key={g.id} label={g.name}>
                <option value={g.slug}>All in {g.name}</option>
                {leaves.filter((l) => l.parent_id === g.id).map((l) => <option key={l.id} value={l.slug}>{l.name}</option>)}
              </optgroup>
            ))}
          </select>
          <input aria-label="City" placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} />
          <select aria-label="State" value={state} onChange={(e) => setState(e.target.value)}>
            <option value="">All states</option>
            {STATES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select aria-label="Business type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All business types</option>
            {TYPES.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
          </select>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="checkbox" style={{ width: 20, minHeight: 20 }} checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} />
            Verified only
          </label>
        </div>

        <p style={{ color: '#555' }}>
          {list.loading ? 'Loading…' : `${totalCount ?? 0} businesses`} ·{' '}
          <Link to="/directory/add">List your business (free)</Link>
        </p>
        <Msg err={list.error} />
        <div style={{ display: 'grid', gap: 12 }}>
          {(businesses || []).map((b) => (
            <Link key={b.id} to={`/directory/${b.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <b style={{ fontSize: 18 }}>{b.name}</b>
                  <VerifiedBadge level={b.verification_level} />
                </div>
                <div style={{ color: '#555', margin: '4px 0' }}>
                  {[b.category, b.business_type, [b.city, b.state].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}
                </div>
                <Stars value={b.avg_rating} /> {b.review_count > 0 && <span style={{ color: '#888' }}>({b.review_count})</span>}
              </div>
            </Link>
          ))}
          {!list.loading && !list.error && (businesses.length ?? 0) === 0 && (
            <div className="card">No businesses match yet. Be the first to <Link to="/directory/add">list yours</Link>.</div>
          )}
        </div>
      </Page>
    </div>
  );
}

/** /directory/:id — profile, enquiry, reviews, claim */
export function BusinessDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const biz = useApi<any>(`/api/directory/businesses/${id}`);
  const [enq, setEnq] = useState({ name: '', phone: '', message: '' });
  const [rev, setRev] = useState({ rating: 5, body: '' });
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({});
  const b = biz.data;

  async function post(path: string, json: unknown, okFallback: string, after?: () => void) {
    setMsg({});
    try {
      const r = await api<any>(path, { method: 'POST', json });
      setMsg({ ok: r.message || okFallback });
      after?.();
    } catch (e: any) {
      setMsg({ err: e.message });
    }
  }

  if (biz.loading) return <Page title="Loading…"><span /></Page>;
  if (biz.error || !b) return <Page title="Business not found"><Msg err={biz.error} /><Link to="/directory">← Back to directory</Link></Page>;

  return (
    <div>
      <ModuleTabs active="directory" />
      <Page title={b.name}>
        <p><Link to="/directory">← Directory</Link></p>
        {b.status !== 'published' && <Msg err={`This listing is ${b.status.replace('_', ' ')} and not public yet.`} />}
        <div className="card">
          <VerifiedBadge level={b.verification_level} />
          <p style={{ color: '#555' }}>{[b.category, b.business_type, b.year_established && `Since ${b.year_established}`].filter(Boolean).join(' · ')}</p>
          {b.description && <p style={{ whiteSpace: 'pre-line' }}>{b.description}</p>}
          <p>📍 {[b.address, b.city, b.state, b.pincode].filter(Boolean).join(', ') || 'Address not provided'}</p>
          <p>
            📞 <a href={`tel:+91${b.phone}`}>{b.phone}</a>
            {b.whatsapp && <> · <a href={`https://wa.me/91${b.whatsapp}`} target="_blank" rel="noopener noreferrer">WhatsApp</a></>}
            {b.website && <> · <a href={b.website} target="_blank" rel="noopener noreferrer nofollow">Website</a></>}
          </p>
          <Stars value={b.avg_rating} /> {b.review_count > 0 && `(${b.review_count} reviews)`}
          {b.can_manage && <p><Link to={`/directory/${b.id}/enquiries`}>View enquiries received</Link></p>}
        </div>

        <Msg ok={msg.ok} err={msg.err} />

        {b.status === 'published' && (
          <>
            <h2>Send an enquiry</h2>
            {user ? (
              <div className="card">
                <Field label="Your name"><input value={enq.name} onChange={(e) => setEnq({ ...enq, name: e.target.value })} /></Field>
                <Field label="Mobile number"><input inputMode="numeric" value={enq.phone} onChange={(e) => setEnq({ ...enq, phone: e.target.value })} /></Field>
                <Field label="What do you need?"><textarea style={textarea} maxLength={1000} value={enq.message} onChange={(e) => setEnq({ ...enq, message: e.target.value })} /></Field>
                <p><button className="btn-primary" onClick={() => post(`/api/directory/businesses/${id}/enquiries`, enq, 'Enquiry sent.', () => setEnq({ name: '', phone: '', message: '' }))}>Send enquiry</button></p>
              </div>
            ) : <NeedLogin what="send an enquiry" />}

            <h2>Reviews</h2>
            {(b.reviews || []).length === 0 && <p style={{ color: '#666' }}>No reviews yet.</p>}
            {(b.reviews || []).map((r: any) => (
              <div className="card" key={r.id} style={{ marginBottom: 8 }}>
                {'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)} · <b>{r.reviewer}</b>
                {r.body && <p style={{ margin: '6px 0 0' }}>{r.body}</p>}
              </div>
            ))}
            {user ? (
              <div className="card">
                <Field label="Your rating">
                  <select value={rev.rating} onChange={(e) => setRev({ ...rev, rating: Number(e.target.value) })}>
                    {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? 's' : ''}</option>)}
                  </select>
                </Field>
                <Field label="Your experience"><textarea style={textarea} maxLength={1500} value={rev.body} onChange={(e) => setRev({ ...rev, body: e.target.value })} /></Field>
                <p><button className="btn-primary" onClick={() => post(`/api/directory/businesses/${id}/reviews`, rev, 'Review submitted.', () => setRev({ rating: 5, body: '' }))}>Submit review</button></p>
                <small style={{ color: '#666' }}>Reviews are moderated before they appear.</small>
              </div>
            ) : <NeedLogin what="write a review" />}

            {user && !b.can_manage && (
              <p style={{ marginTop: 24 }}>
                Is this your business?{' '}
                <button className="chip" onClick={() => post(`/api/directory/businesses/${id}/claim`, {}, 'Claim submitted.')}>Claim this business</button>
              </p>
            )}
          </>
        )}
      </Page>
    </div>
  );
}

/** /directory/:id/enquiries — owner / staff inbox */
export function BusinessEnquiries() {
  const { id } = useParams();
  const r = useApi<{ enquiries: any[] }>(`/api/directory/businesses/${id}/enquiries`);
  return (
    <Page title="Enquiries received">
      <p><Link to={`/directory/${id}`}>← Back to listing</Link></p>
      <Msg err={r.error} />
      {(r.data?.enquiries || []).map((e) => (
        <div className="card" key={e.id} style={{ marginBottom: 8 }}>
          <b>{e.name}</b> · <a href={`tel:+91${e.phone}`}>{e.phone}</a>
          <p style={{ margin: '6px 0 0' }}>{e.message}</p>
        </div>
      ))}
      {r.data && r.data.enquiries.length === 0 && <p>No enquiries yet.</p>}
    </Page>
  );
}

/** /directory/add — free listing */
export function AddBusiness() {
  const { user } = useAuth();
  const cats = useApi<{ categories: Category[] }>('/api/directory/categories');
  const [f, setF] = useState<Record<string, string>>({ business_type: 'dealer', state: 'Kerala' });
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({});
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg({});
    try {
      const r = await api<any>('/api/directory/businesses', { method: 'POST', json: f });
      setMsg({ ok: r.message });
    } catch (err: any) {
      setMsg({ err: err.message });
    }
  }

  if (!user) return <Page title="List your business"><NeedLogin what="list your business" /></Page>;
  const leaves = (cats.data?.categories || []).filter((c) => c.parent_id);

  return (
    <div>
      <ModuleTabs active="directory" />
      <Page title="List your business" sub="Free. New listings are reviewed by our team before going live.">
        <form className="card" onSubmit={submit}>
          <Field label="Business name *"><input required value={f.name || ''} onChange={set('name')} maxLength={150} /></Field>
          <Field label="Business type">
            <select value={f.business_type} onChange={set('business_type')}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
          </Field>
          <Field label="Category">
            <select value={f.category_id || ''} onChange={set('category_id')}>
              <option value="">Select…</option>
              {leaves.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="About your business"><textarea style={textarea} maxLength={2000} value={f.description || ''} onChange={set('description')} /></Field>
          <Field label="Mobile number *"><input required inputMode="numeric" value={f.phone || ''} onChange={set('phone')} placeholder="10-digit mobile" /></Field>
          <Field label="WhatsApp number"><input inputMode="numeric" value={f.whatsapp || ''} onChange={set('whatsapp')} /></Field>
          <Field label="Email"><input type="email" value={f.email || ''} onChange={set('email')} /></Field>
          <Field label="Website"><input value={f.website || ''} onChange={set('website')} placeholder="https://" /></Field>
          <Field label="Address"><input value={f.address || ''} onChange={set('address')} maxLength={300} /></Field>
          <Field label="City"><input value={f.city || ''} onChange={set('city')} /></Field>
          <Field label="State"><select value={f.state} onChange={set('state')}>{STATES.map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Pincode"><input inputMode="numeric" value={f.pincode || ''} onChange={set('pincode')} maxLength={6} /></Field>
          <Field label="Year established"><input inputMode="numeric" value={f.year_established || ''} onChange={set('year_established')} maxLength={4} /></Field>
          <Field label="GSTIN (optional, helps verification)"><input value={f.gstin || ''} onChange={set('gstin')} maxLength={15} /></Field>
          <Field label="PAN (optional)"><input value={f.pan || ''} onChange={set('pan')} maxLength={10} /></Field>
          <p><button className="btn-primary" type="submit">Submit listing</button></p>
          <Msg ok={msg.ok} err={msg.err} />
        </form>
      </Page>
    </div>
  );
}
