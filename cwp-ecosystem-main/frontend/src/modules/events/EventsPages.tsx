import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { Page, Msg, Field, NeedLogin, ModuleTabs, STATES, textarea, useApi, fmtDate } from '../common';
import { DUMMY_EVENTS } from '../../data/dummyContent';

const TYPES: [string, string][] = [
  ['expo', 'Expo'], ['trade_show', 'Trade show'], ['conference', 'Conference'], ['summit', 'Summit'],
  ['workshop', 'Workshop'], ['webinar', 'Webinar'], ['site_visit', 'Site / factory visit'],
  ['award', 'Award night'], ['competition', 'Competition'],
];
const typeLabel = (t: string) => TYPES.find(([k]) => k === t)?.[1] || t;

function dateRange(s: string, e?: string | null) {
  return e && e !== s ? `${fmtDate(s)} – ${fmtDate(e)}` : fmtDate(s);
}

/** /events — discovery */
export function EventsHome() {
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [when, setWhen] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const [free, setFree] = useState(false);
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const p = new URLSearchParams({ when });
    if (q) p.set('q', q);
    if (type) p.set('type', type);
    if (city) p.set('city', city);
    if (state) p.set('state', state);
    if (free) p.set('free', 'true');
    const t = setTimeout(() => setDebounced(p.toString()), 250);
    return () => clearTimeout(t);
  }, [q, type, city, state, when, free]);

  const list = useApi<{ events: any[]; total: number }>(`/api/events?${debounced}`);
  const eventItems =
    list.data?.events && list.data.events.length > 0
      ? list.data.events
      : DUMMY_EVENTS.filter((e) => {
          const qq = (typeof q === 'string' ? q : '').trim().toLowerCase();
          if (!qq) return true;
          return (
            e.name.toLowerCase().includes(qq) ||
            e.city.toLowerCase().includes(qq) ||
            (e.summary || '').toLowerCase().includes(qq)
          );
        });

  return (
    <div>
      <ModuleTabs active="events" />
      <Page title="Construction Events" sub="Expos, conferences, workshops and webinars across India. Confirm dates on the official event website.">
        <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          {(['upcoming', 'past', 'all'] as const).map((w) => (
            <button key={w} className={`chip ${when === w ? 'selected' : ''}`} onClick={() => setWhen(w)}>
              {w === 'upcoming' ? 'Upcoming' : w === 'past' ? 'Past (gallery)' : 'All'}
            </button>
          ))}
        </div>
        <div className="card" style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))' }}>
          <input aria-label="Search events" placeholder="Search event, venue or organiser" value={q} onChange={(e) => setQ(e.target.value)} />
          <select aria-label="Event type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>
            {TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <input aria-label="City" placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} />
          <select aria-label="State" value={state} onChange={(e) => setState(e.target.value)}>
            <option value="">All states</option>
            {STATES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="checkbox" style={{ width: 20, minHeight: 20 }} checked={free} onChange={(e) => setFree(e.target.checked)} />
            Free entry only
          </label>
        </div>
        <p style={{ color: '#555' }}>
          {list.loading ? 'Loading…' : `${list.data?.total ?? 0} events`} · <Link to="/events/add">Submit an event</Link>
        </p>
        <Msg err={list.error} />
        <div style={{ display: 'grid', gap: 12 }}>
          {(eventItems || []).map((e) => (
            <Link key={e.id} to={`/events/${e.slug}`} style={{ textDecoration: 'none', color: 'inherit' }}>
              <div className="card">
                <div style={{ color: '#888', fontSize: 13 }}>{typeLabel(e.event_type)}{e.category ? ` · ${e.category}` : ''}</div>
                <h2 style={{ margin: '4px 0' }}>{e.title}{e.edition ? ` (${e.edition})` : ''}</h2>
                <div>📅 {dateRange(e.starts_on, e.ends_on)} · 📍 {[e.venue, e.city, e.state].filter(Boolean).join(', ') || 'Venue TBA'}</div>
                <div style={{ color: '#555', marginTop: 4 }}>
                  {e.is_free ? 'Free entry' : 'Paid entry'}
                  {e.exhibitor_count > 0 && ` · ${e.exhibitor_count} exhibitors`}
                  {e.gallery_count > 0 && ` · ${e.gallery_count} photos`}
                </div>
              </div>
            </Link>
          ))}
          {!list.loading && !list.error && (eventItems.length ?? 0) === 0 && <div className="card">No events found.</div>}
        </div>
      </Page>
    </div>
  );
}

type Tab = 'overview' | 'exhibitors' | 'speakers' | 'gallery' | 'manage';

/** /events/:slug — complete event page */
export function EventDetail() {
  const { slug } = useParams();
  const { user } = useAuth();
  const ev = useApi<any>(`/api/events/${slug}`);
  const [tab, setTab] = useState<Tab>('overview');
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({});
  const [boothNote, setBoothNote] = useState('');
  const demo = DUMMY_EVENTS.find((x) => x.slug === slug);
  const e = ev.data || (demo
    ? {
        ...demo,
        title: demo.name,
        description: demo.summary,
        exhibitors: [],
        speakers: [],
        gallery: [],
      }
    : null);

  async function act(fn: () => Promise<any>, okText?: string): Promise<boolean> {
    setMsg({});
    try {
      const r = await fn();
      setMsg({ ok: r?.message || okText });
      ev.reload();
      return true;
    } catch (err: any) {
      setMsg({ err: err.message });
      return false;
    }
  }

  if (ev.loading && !e) return <Page title="Loading…"><span /></Page>;
  if (ev.error || !e) return <Page title="Event not found"><Msg err={ev.error} /><Link to="/events">← All events</Link></Page>;

  const registeredVisitor = (e.my_registrations || []).includes('visitor');
  const tabs: Tab[] = ['overview', 'exhibitors', 'speakers', 'gallery', ...(e.can_manage ? (['manage'] as Tab[]) : [])];

  return (
    <div>
      <ModuleTabs active="events" />
      <Page title={`${e.title}${e.edition ? ` (${e.edition})` : ''}`}>
        <p><Link to="/events">← All events</Link></p>
        {e.status !== 'published' && <Msg err={`This event is ${e.status.replace('_', ' ')} and not public yet.`} />}
        <div className="card">
          <div>{typeLabel(e.event_type)}{e.category ? ` · ${e.category}` : ''}</div>
          <p>📅 <b>{dateRange(e.starts_on, e.ends_on)}</b></p>
          <p>📍 {[e.venue, e.city, e.state].filter(Boolean).join(', ') || 'Venue TBA'}</p>
          {e.organiser_name && <p>Organiser: {e.organiser_name}</p>}
          <p>{e.is_free ? 'Free entry' : `Paid entry${e.ticket_info ? `: ${e.ticket_info}` : ''}`}</p>
          {e.website && <p><a href={e.website} target="_blank" rel="noopener noreferrer nofollow">Official event website</a></p>}
          <p style={{ color: '#8A3B1F', fontSize: 14 }}>{e.verify_notice}</p>
          {user && (
            <button className="chip" onClick={() => act(() => api(`/api/events/${e.id}/save`, { method: e.saved ? 'DELETE' : 'POST' }), e.saved ? 'Removed from saved' : 'Saved')}>
              {e.saved ? '★ Saved' : '☆ Save event'}
            </button>
          )}
        </div>

        <Msg ok={msg.ok} err={msg.err} />

        {e.status === 'published' && (
          <div className="card" style={{ marginTop: 12 }}>
            <b>Attend or exhibit</b>
            {!user ? <NeedLogin what="register or enquire about a booth" /> : (
              <>
                {e.is_free ? (
                  <p>
                    <button className="btn-primary" disabled={registeredVisitor} onClick={() => act(() => api(`/api/events/${e.id}/register`, { method: 'POST', json: { kind: 'visitor' } }))}>
                      {registeredVisitor ? 'You are registered' : 'Get free visitor pass'}
                    </button>
                    {registeredVisitor && <> <Link to="/events/passes">View my passes</Link></>}
                  </p>
                ) : <p>Tickets for this event are sold on the official website above.</p>}
                <Field label="Interested in a booth? Tell the organiser about your brand">
                  <textarea style={{ ...textarea, minHeight: 70 }} maxLength={500} value={boothNote} onChange={(x) => setBoothNote(x.target.value)} />
                </Field>
                <button className="chip" onClick={() => act(() => api(`/api/events/${e.id}/register`, { method: 'POST', json: { kind: 'booth', message: boothNote } }))}>Send booth enquiry</button>
              </>
            )}
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, margin: '16px 0', flexWrap: 'wrap' }}>
          {tabs.map((t) => <button key={t} className={`chip ${tab === t ? 'selected' : ''}`} onClick={() => setTab(t)} style={{ textTransform: 'capitalize' }}>{t}{t === 'exhibitors' ? ` (${e.exhibitors.length})` : t === 'gallery' ? ` (${e.gallery.length})` : ''}</button>)}
        </div>

        {tab === 'overview' && <div className="card" style={{ whiteSpace: 'pre-line' }}>{e.description || 'No description yet.'}</div>}

        {tab === 'exhibitors' && (
          <div style={{ display: 'grid', gap: 8 }}>
            {e.exhibitors.length === 0 && <p>No exhibitors listed yet.</p>}
            {e.exhibitors.map((x: any) => (
              <div className="card" key={x.id}>
                <b>{x.name}</b>{x.booth && ` · Booth ${x.booth}`}{x.category && ` · ${x.category}`}
                {x.website && <> · <a href={x.website} target="_blank" rel="noopener noreferrer nofollow">Website</a></>}
              </div>
            ))}
          </div>
        )}

        {tab === 'speakers' && (
          <div style={{ display: 'grid', gap: 8 }}>
            {e.speakers.length === 0 && <p>No speakers listed yet.</p>}
            {e.speakers.map((x: any) => (
              <div className="card" key={x.id}>
                <b>{x.name}</b>{x.session_time && ` · ${x.session_time}`}
                {x.topic && <div>{x.topic}</div>}
                {x.bio && <div style={{ color: '#555' }}>{x.bio}</div>}
              </div>
            ))}
          </div>
        )}

        {tab === 'gallery' && (
          <>
            {e.gallery.length === 0 && <p>No photos yet. This event's gallery will live here permanently once photos are added.</p>}
            <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))' }}>
              {e.gallery.map((g: any) => (
                <figure key={g.id} style={{ margin: 0 }}>
                  <img src={g.image_url} alt={g.caption || e.title} loading="lazy" referrerPolicy="no-referrer" style={{ width: '100%', borderRadius: 14, aspectRatio: '4/3', objectFit: 'cover', background: '#EDE8E0' }} />
                  {(g.caption || g.tag) && <figcaption style={{ fontSize: 13, color: '#555' }}>{g.caption}{g.tag && ` · ${g.tag}`}</figcaption>}
                </figure>
              ))}
            </div>
          </>
        )}

        {tab === 'manage' && <ManageEvent eventId={e.id} act={act} />}
      </Page>
    </div>
  );
}

function ManageEvent({ eventId, act }: { eventId: string; act: (fn: () => Promise<any>, ok?: string) => Promise<boolean> }) {
  const [ex, setEx] = useState({ name: '', category: '', booth: '', website: '' });
  const [sp, setSp] = useState({ name: '', topic: '', session_time: '', bio: '' });
  const [ph, setPh] = useState({ image_url: '', caption: '', tag: '' });
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="card">
        <b>Add exhibitor</b>
        <Field label="Name"><input value={ex.name} onChange={(e) => setEx({ ...ex, name: e.target.value })} /></Field>
        <Field label="Category"><input value={ex.category} onChange={(e) => setEx({ ...ex, category: e.target.value })} /></Field>
        <Field label="Booth"><input value={ex.booth} onChange={(e) => setEx({ ...ex, booth: e.target.value })} /></Field>
        <Field label="Website"><input value={ex.website} onChange={(e) => setEx({ ...ex, website: e.target.value })} placeholder="https://" /></Field>
        <p><button className="chip" onClick={() => act(() => api(`/api/events/${eventId}/exhibitors`, { method: 'POST', json: ex }), 'Exhibitor added').then((ok) => ok && setEx({ name: '', category: '', booth: '', website: '' }))}>Add exhibitor</button></p>
      </div>
      <div className="card">
        <b>Add speaker / session</b>
        <Field label="Name"><input value={sp.name} onChange={(e) => setSp({ ...sp, name: e.target.value })} /></Field>
        <Field label="Topic"><input value={sp.topic} onChange={(e) => setSp({ ...sp, topic: e.target.value })} /></Field>
        <Field label="Time / slot"><input value={sp.session_time} onChange={(e) => setSp({ ...sp, session_time: e.target.value })} /></Field>
        <Field label="Bio"><textarea style={{ ...textarea, minHeight: 70 }} value={sp.bio} onChange={(e) => setSp({ ...sp, bio: e.target.value })} /></Field>
        <p><button className="chip" onClick={() => act(() => api(`/api/events/${eventId}/speakers`, { method: 'POST', json: sp }), 'Speaker added').then((ok) => ok && setSp({ name: '', topic: '', session_time: '', bio: '' }))}>Add speaker</button></p>
      </div>
      <div className="card">
        <b>Add gallery photo</b>
        <p style={{ color: '#666', fontSize: 14 }}>Paste a public https image link. Photos appear after moderation. (Direct upload is not available yet.)</p>
        <Field label="Image URL"><input value={ph.image_url} onChange={(e) => setPh({ ...ph, image_url: e.target.value })} placeholder="https://" /></Field>
        <Field label="Caption"><input value={ph.caption} onChange={(e) => setPh({ ...ph, caption: e.target.value })} /></Field>
        <Field label="Tag (hall, brand, category)"><input value={ph.tag} onChange={(e) => setPh({ ...ph, tag: e.target.value })} /></Field>
        <p><button className="chip" onClick={() => act(() => api(`/api/events/${eventId}/gallery`, { method: 'POST', json: ph })).then((ok) => ok && setPh({ image_url: '', caption: '', tag: '' }))}>Add photo</button></p>
      </div>
    </div>
  );
}

/** /events/add */
export function AddEvent() {
  const { user } = useAuth();
  const [f, setF] = useState<Record<string, any>>({ event_type: 'expo', audience: 'b2b', is_free: true, state: 'Kerala' });
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({});
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });

  if (!user) return <Page title="Submit an event"><NeedLogin what="submit an event" /></Page>;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg({});
    try {
      const r = await api<any>('/api/events', { method: 'POST', json: f });
      setMsg({ ok: r.message });
    } catch (err: any) {
      setMsg({ err: err.message });
    }
  }

  return (
    <div>
      <ModuleTabs active="events" />
      <Page title="Submit an event" sub="Free. Events are reviewed before going live. Please include the official event website.">
        <form className="card" onSubmit={submit}>
          <Field label="Event name *"><input required value={f.title || ''} onChange={set('title')} maxLength={200} /></Field>
          <Field label="Edition (e.g. 2027)"><input value={f.edition || ''} onChange={set('edition')} maxLength={40} /></Field>
          <Field label="Type"><select value={f.event_type} onChange={set('event_type')}>{TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Category (tiles, facade, MEP…)"><input value={f.category || ''} onChange={set('category')} maxLength={60} /></Field>
          <Field label="Start date *"><input required type="date" value={f.starts_on || ''} onChange={set('starts_on')} /></Field>
          <Field label="End date"><input type="date" value={f.ends_on || ''} min={f.starts_on || undefined} onChange={set('ends_on')} /></Field>
          <Field label="Venue"><input value={f.venue || ''} onChange={set('venue')} maxLength={200} /></Field>
          <Field label="City"><input value={f.city || ''} onChange={set('city')} /></Field>
          <Field label="State"><select value={f.state} onChange={set('state')}>{STATES.map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Organiser"><input value={f.organiser_name || ''} onChange={set('organiser_name')} maxLength={150} /></Field>
          <Field label="Official website"><input value={f.website || ''} onChange={set('website')} placeholder="https://" /></Field>
          <Field label="Audience">
            <select value={f.audience} onChange={set('audience')}>
              <option value="b2b">B2B</option><option value="b2c">B2C</option><option value="student">Students</option><option value="trade_only">Trade only</option>
            </select>
          </Field>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '12px 0' }}>
            <input type="checkbox" style={{ width: 20, minHeight: 20 }} checked={!!f.is_free} onChange={(e) => setF({ ...f, is_free: e.target.checked })} />
            Free entry
          </label>
          {!f.is_free && <Field label="Ticket info"><input value={f.ticket_info || ''} onChange={set('ticket_info')} maxLength={300} /></Field>}
          <Field label="Description"><textarea style={textarea} maxLength={4000} value={f.description || ''} onChange={set('description')} /></Field>
          <p><button className="btn-primary" type="submit">Submit event</button></p>
          <Msg ok={msg.ok} err={msg.err} />
        </form>
      </Page>
    </div>
  );
}

/** /events/passes — my passes & saved events */
export function MyPasses() {
  const { user } = useAuth();
  const regs = useApi<{ registrations: any[] }>(user ? '/api/events/registrations/mine' : null);
  const saved = useApi<{ events: any[] }>(user ? '/api/events/saved/list' : null);
  if (!user) return <Page title="My events"><NeedLogin what="see your passes" /></Page>;
  return (
    <div>
      <ModuleTabs active="events" />
      <Page title="My events">
        <h2>Registrations</h2>
        <Msg err={regs.error} />
        {(regs.data?.registrations || []).map((r) => (
          <div className="card" key={r.id} style={{ marginBottom: 8 }}>
            <Link to={`/events/${r.slug}`}><b>{r.title}</b></Link> · {fmtDate(r.starts_on)}
            <div>{r.kind === 'visitor' ? <>Pass code: <code>{r.pass_code}</code></> : 'Booth enquiry sent'}</div>
          </div>
        ))}
        {regs.data && regs.data.registrations.length === 0 && <p>No registrations yet.</p>}
        <h2>Saved</h2>
        {(saved.data?.events || []).map((s) => (
          <div className="card" key={s.id} style={{ marginBottom: 8 }}><Link to={`/events/${s.slug}`}>{s.title}</Link> · {fmtDate(s.starts_on)} {s.city && `· ${s.city}`}</div>
        ))}
        {saved.data && saved.data.events.length === 0 && <p>Nothing saved.</p>}
      </Page>
    </div>
  );
}
