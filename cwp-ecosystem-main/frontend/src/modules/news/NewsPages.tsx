import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import DOMPurify from 'dompurify';
import { api } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { can, type Role } from '../../auth/roles';
import { Page, Msg, Field, NeedLogin, ModuleTabs, STATES, textarea, useApi, fmtDate } from '../common';
import { DUMMY_NEWS } from '../../data/dummyContent';

const SPONSORED = (
  <span style={{ background: '#FBE9DE', color: '#8A3B1F', borderRadius: 6, padding: '2px 8px', fontSize: 12, fontWeight: 700 }}>
    SPONSORED
  </span>
);

function when(ts?: string | null) {
  return ts ? fmtDate(ts.slice(0, 10)) : '';
}

/** /news — newest first, filter by beat, search */
export function NewsHome() {
  const [q, setQ] = useState('');
  const [beat, setBeat] = useState('');
  const [state, setState] = useState('');
  const [debounced, setDebounced] = useState('');
  const { user } = useAuth();

  useEffect(() => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (beat) p.set('beat', beat);
    if (state) p.set('state', state);
    const t = setTimeout(() => setDebounced(p.toString()), 250);
    return () => clearTimeout(t);
  }, [q, beat, state]);

  const beats = useApi<{ beats: { id: string; name: string; slug: string }[] }>('/api/news/beats');
  const list = useApi<{ articles: any[]; total: number }>(`/api/news/articles?${debounced}`);
  const articles =
    list.data?.articles && list.data.articles.length > 0
      ? list.data.articles
      : DUMMY_NEWS.filter((a) => {
          const qq = (typeof q === 'string' ? q : '').trim().toLowerCase();
          if (!qq) return true;
          return (
            a.title.toLowerCase().includes(qq) ||
            (a.standfirst || '').toLowerCase().includes(qq) ||
            (a.beat || '').toLowerCase().includes(qq)
          );
        });
  const canWrite = can(user?.role as Role, 'write_news');

  return (
    <div>
      <ModuleTabs active="news" />
      <Page title="Construction News" sub="Infrastructure, real estate, materials, policy and more, for India's construction industry.">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          <button className={`chip ${beat === '' ? 'selected' : ''}`} onClick={() => setBeat('')}>All</button>
          {(beats.data?.beats || []).map((b) => (
            <button key={b.id} className={`chip ${beat === b.slug ? 'selected' : ''}`} onClick={() => setBeat(b.slug)}>{b.name}</button>
          ))}
        </div>
        <div className="card" style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
          <input aria-label="Search news" placeholder="Search stories" value={q} onChange={(e) => setQ(e.target.value)} />
          <select aria-label="State" value={state} onChange={(e) => setState(e.target.value)}>
            <option value="">All states</option>
            {STATES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        {canWrite && <p><Link to="/news/write">+ Write a story</Link></p>}
        <Msg err={list.error} />
        <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
          {(articles || []).map((a) => (
            <Link key={a.id} to={`/news/${a.slug}`} style={{ textDecoration: 'none', color: 'inherit' }}>
              <article className="card">
                <div style={{ color: '#888', fontSize: 13 }}>
                  {a.beat || 'News'} · {when(a.published_at)} {a.is_sponsored && SPONSORED}
                </div>
                <h2 style={{ margin: '6px 0' }}>{a.title}</h2>
                {a.standfirst && <p style={{ margin: 0, color: '#444' }}>{a.standfirst}</p>}
              </article>
            </Link>
          ))}
          {!list.loading && !list.error && (articles.length ?? 0) === 0 && <div className="card">No stories yet.</div>}
        </div>
      </Page>
    </div>
  );
}

/** /news/:slug */
export function ArticlePage() {
  const { slug } = useParams();
  const a = useApi<any>(`/api/news/articles/${slug}`);
  if (a.loading) return <Page title="Loading…"><span /></Page>;
  const demo = DUMMY_NEWS.find((n) => n.slug === slug);
  if ((a.error || !a.data) && !demo) return <Page title="Story not found"><Msg err={a.error} /><Link to="/news">← All news</Link></Page>;
  const x = a.data || {
    ...demo,
    body: `<p>${demo?.standfirst || ''}</p><p><em>Full story body will appear after data entry. This is demo content.</em></p>`,
  };
  // Defence in depth: server already sanitises, we sanitise again before rendering HTML.
  const html = DOMPurify.sanitize(x.body, { ALLOWED_TAGS: ['b', 'i', 'ul', 'ol', 'li', 'p', 'br'], ALLOWED_ATTR: [] });
  const updated = x.updated_at && x.published_at && x.updated_at.slice(0, 16) !== x.published_at.slice(0, 16);

  return (
    <div>
      <ModuleTabs active="news" />
      <Page title={x.title}>
        <p><Link to="/news">← All news</Link></p>
        {x.status !== 'published' && <Msg err={`This story is ${x.status.replace('_', ' ')} and not public.`} />}
        <p style={{ color: '#888' }}>
          {x.beat || 'News'} · Published {when(x.published_at)}
          {updated && ` · Updated ${when(x.updated_at)}`} {x.is_sponsored && SPONSORED}
        </p>
        {x.is_sponsored && <p style={{ background: '#FBE9DE', padding: 10, borderRadius: 10, fontSize: 14 }}>This is sponsored content. It was not produced by our editorial team.</p>}
        {x.standfirst && <p style={{ fontSize: 18, fontWeight: 600 }}>{x.standfirst}</p>}
        <div className="card" dangerouslySetInnerHTML={{ __html: html }} />
        {x.source_name && (
          <p style={{ color: '#666' }}>
            Source: {x.source_url ? <a href={x.source_url} target="_blank" rel="noopener noreferrer nofollow">{x.source_name}</a> : x.source_name}
          </p>
        )}
        {(x.corrections || []).length > 0 && (
          <div className="card" style={{ marginTop: 16 }}>
            <b>Corrections</b>
            {x.corrections.map((c: any, i: number) => <p key={i} style={{ margin: '6px 0' }}>{when(c.created_at)}: {c.note}</p>)}
          </div>
        )}
      </Page>
    </div>
  );
}

/** /news/write — Data Entry, Editor, Admin, Chief */
export function WriteArticle() {
  const { user } = useAuth();
  const beats = useApi<{ beats: { id: string; name: string }[] }>('/api/news/beats');
  const [f, setF] = useState<Record<string, any>>({ is_sponsored: false });
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({});
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });

  if (!user) return <Page title="Write a story"><NeedLogin what="write a story" /></Page>;
  if (!can(user.role as Role, 'write_news')) {
    return <Page title="Not allowed"><div className="card">Your role cannot publish news. Contact an Admin if you believe this is an error.</div></Page>;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg({});
    try {
      // Plain textarea → simple paragraphs (the server only allows b, i, p, ul, ol, li, br).
      const body = String(f.body || '')
        .split(/\n{2,}/)
        .map((p: string) => `<p>${p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>')}</p>`)
        .join('');
      const r = await api<any>('/api/news/articles', { method: 'POST', json: { ...f, body } });
      setMsg({ ok: r.message });
    } catch (err: any) {
      setMsg({ err: err.message });
    }
  }

  return (
    <div>
      <ModuleTabs active="news" />
      <Page title="Write a story" sub="Stories from Data Entry and Editor roles go to editorial review before publishing.">
        <form className="card" onSubmit={submit}>
          <Field label="Headline *"><input required value={f.title || ''} onChange={set('title')} maxLength={200} /></Field>
          <Field label="Summary (2 to 3 lines)"><textarea style={{ ...textarea, minHeight: 70 }} maxLength={400} value={f.standfirst || ''} onChange={set('standfirst')} /></Field>
          <Field label="Story *"><textarea required style={{ ...textarea, minHeight: 220 }} maxLength={10000} value={f.body || ''} onChange={set('body')} /></Field>
          <Field label="Beat">
            <select value={f.beat_id || ''} onChange={set('beat_id')}>
              <option value="">Select…</option>
              {(beats.data?.beats || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </Field>
          <Field label="State"><select value={f.state || ''} onChange={set('state')}><option value="">National</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Source name"><input value={f.source_name || ''} onChange={set('source_name')} maxLength={120} /></Field>
          <Field label="Source link"><input value={f.source_url || ''} onChange={set('source_url')} placeholder="https://" /></Field>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '12px 0' }}>
            <input type="checkbox" style={{ width: 20, minHeight: 20 }} checked={!!f.is_sponsored} onChange={(e) => setF({ ...f, is_sponsored: e.target.checked })} />
            This is sponsored content (will be clearly labelled)
          </label>
          <p><button className="btn-primary" type="submit">Submit story</button></p>
          <Msg ok={msg.ok} err={msg.err} />
        </form>
      </Page>
    </div>
  );
}
