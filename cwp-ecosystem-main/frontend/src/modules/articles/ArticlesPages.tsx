import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { api } from '../../api/client';
import { Page, Msg, Field, NeedLogin, ModuleTabs, textarea, fmtDate } from '../common';

type Article = {
  id: string;
  slug: string;
  title: string;
  standfirst?: string;
  body?: string;
  topic?: string;
  tags?: string[];
  cover_emoji?: string;
  is_featured?: boolean;
  author_name?: string;
  published_at?: string;
  created_at?: string;
};

const SEED: Article[] = [
  {
    id: '1',
    slug: 'coastal-retaining-wall-drainage',
    title: 'Coastal retaining wall drainage — practical detailing that survives monsoons',
    standfirst: 'Weep holes, filter media and back-of-wall drainage that actually work in high water tables.',
    body: '<p>Coastal Kerala and Konkan projects repeatedly fail at the same detail: trapped hydrostatic pressure behind gravity and cantilever retaining walls.</p><p>This guide covers graded filter packs, geotextile selection, and inspection ports that site teams can actually build.</p>',
    topic: 'Guides & How-To',
    tags: ['retaining-wall', 'drainage', 'coastal'],
    cover_emoji: '🧱',
    is_featured: true,
    author_name: 'Ananya S.',
    published_at: '2026-11-18',
  },
  {
    id: '2',
    slug: 'metro-viaduct-segment-erection',
    title: 'Metro viaduct segment erection: lessons from three packages',
    standfirst: 'Alignment control, temporary supports and night-time closure windows.',
    body: '<p>Segmental erection on elevated metro corridors is as much about traffic management as structural engineering.</p>',
    topic: 'Metro & Transit',
    tags: ['metro', 'precast', 'viaduct'],
    cover_emoji: '🚇',
    author_name: 'Ravi Kumar',
    published_at: '2026-12-01',
  },
  {
    id: '3',
    slug: 'green-concrete-mix-design',
    title: 'Green concrete mix design for mid-rise residential',
    standfirst: 'GGBS, fly-ash and durability testing without sacrificing early strength.',
    body: '<p>Case study from a G+12 project in Pune using binary and ternary blends.</p>',
    topic: 'Case Studies',
    tags: ['concrete', 'sustainability', 'mix-design'],
    cover_emoji: '🌿',
    author_name: 'Priya Interiors',
    published_at: '2026-10-22',
  },
  {
    id: '4',
    slug: 'is1893-performance-based-design-primer',
    title: 'IS 1893 performance-based design — a practical primer for mid-rise RC frames',
    standfirst: 'When force-based design is not enough: drift limits, hinge mechanisms and peer-review expectations.',
    body: '<p>Performance-based seismic design is moving from specialist projects into mainstream mid-rise residential in seismic zones III–V.</p><p>This primer walks through target performance levels, nonlinear static analysis assumptions commonly accepted by peer reviewers in India, and documentation checklists.</p>',
    topic: 'Guides & How-To',
    tags: ['seismic', 'IS1893', 'RC-frame'],
    cover_emoji: '📐',
    is_featured: true,
    author_name: 'Dr. Meera Nair',
    published_at: '2026-11-10',
  },
  {
    id: '5',
    slug: 'precast-parking-podium-case-study',
    title: 'Precast parking podium — cost and programme case study (G+2, 450 cars)',
    standfirst: 'Factory lead times, joint detailing and a 11-week on-site erection window.',
    body: '<p>A Bengaluru commercial campus replaced cast-in-situ podium slabs with precast double-tees and inverted T beams.</p><p>Key takeaways: early manufacturer engagement, mock-up joints, and crane cycle planning drove the programme win.</p>',
    topic: 'Case Studies',
    tags: ['precast', 'parking', 'programme'],
    cover_emoji: '🅿️',
    author_name: 'Rohan Desai',
    published_at: '2026-10-05',
  },
  {
    id: '6',
    slug: 'waterproofing-specification-checklist',
    title: 'Waterproofing specification checklist for coastal terraces and podiums',
    standfirst: 'Membrane vs liquid-applied, drainage mats, and warranty traps to avoid.',
    body: '<p>Coastal projects need redundant drainage paths and UV-stable terminations.</p><p>Use this checklist when reviewing tender specs and shop drawings.</p>',
    topic: 'Guides & How-To',
    tags: ['waterproofing', 'specification', 'coastal'],
    cover_emoji: '💧',
    author_name: 'Kavya Iyer',
    published_at: '2026-12-02',
  },
];

export function ArticlesHome() {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<Article[]>(SEED);
  const [err, setErr] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api.get(`/api/articles?q=${encodeURIComponent(q)}`);
        if (!cancelled && Array.isArray(data?.articles) && data.articles.length) {
          setItems(data.articles);
        }
      } catch {
        /* keep seed */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [q]);

  return (
    <Page title="Articles & Blogs" sub="Long-form guides, case studies and technical deep-dives for construction professionals.">
      <ModuleTabs
        items={[
          { to: '/articles', label: 'All articles' },
          { to: '/articles/write', label: 'Write' },
        ]}
      />
      <Msg err={err} />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search articles…"
        style={{ width: '100%', maxWidth: 420, padding: 10, borderRadius: 12, border: '1px solid #EDE8E0', marginBottom: 16 }}
      />
      <div style={{ display: 'grid', gap: 14 }}>
        {items.map((a) => (
          <Link
            key={a.id || a.slug}
            to={`/articles/${a.slug}`}
            style={{
              display: 'block',
              padding: 16,
              borderRadius: 16,
              border: '1px solid #EDE8E0',
              background: '#FFFEFB',
              textDecoration: 'none',
              color: 'inherit',
            }}
          >
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <span style={{ fontSize: 28 }}>{a.cover_emoji || '📖'}</span>
              <div>
                <div style={{ fontWeight: 700 }}>{a.title}</div>
                {a.standfirst && <p style={{ margin: '6px 0 0', color: '#555' }}>{a.standfirst}</p>}
                <div style={{ marginTop: 8, fontSize: 13, color: '#777' }}>
                  {a.topic || 'Article'}
                  {a.author_name ? ` · ${a.author_name}` : ''}
                  {a.published_at ? ` · ${fmtDate(a.published_at)}` : ''}
                  {a.is_featured ? ' · Featured' : ''}
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </Page>
  );
}

export function ArticleDetail() {
  const { slug } = useParams();
  const [article, setArticle] = useState<Article | null>(SEED.find((a) => a.slug === slug) || null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await api.get(`/api/articles/${encodeURIComponent(slug)}`);
        if (!cancelled && data?.article) setArticle(data.article);
      } catch {
        if (!SEED.find((a) => a.slug === slug)) setErr('Article not found');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (!article) {
    return (
      <Page title="Article">
        <Msg err={err || 'Loading…'} />
        <Link to="/articles">← Back</Link>
      </Page>
    );
  }

  return (
    <Page title={article.title} sub={article.standfirst}>
      <div style={{ fontSize: 13, color: '#777', marginBottom: 16 }}>
        {article.cover_emoji || '📖'} {article.topic || 'Article'}
        {article.author_name ? ` · ${article.author_name}` : ''}
        {article.published_at ? ` · ${fmtDate(article.published_at)}` : ''}
      </div>
      <div
        style={{ lineHeight: 1.65, color: '#222' }}
        dangerouslySetInnerHTML={{ __html: article.body || '<p>Full body available after publish.</p>' }}
      />
      <p style={{ marginTop: 24 }}>
        <Link to="/articles">← All articles</Link>
      </p>
    </Page>
  );
}

export function WriteArticleLongform() {
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [standfirst, setStandfirst] = useState('');
  const [body, setBody] = useState('');
  const [topic, setTopic] = useState('Guides & How-To');
  const [ok, setOk] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (!user) return <NeedLogin />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setOk('');
    setErr('');
    try {
      const data = await api.post('/api/articles', { title, standfirst, body, topic });
      setOk(`Submitted${data?.status === 'published' ? ' and published' : ' for review'}.`);
      setTitle('');
      setStandfirst('');
      setBody('');
    } catch (ex: any) {
      setErr(ex?.message || 'Could not submit article (backend may need migration run). Seed UI still works offline.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title="Write an article" sub="Editors and Data Entry can submit long-form guides. Admin publishes.">
      <Msg ok={ok} err={err} />
      <form onSubmit={submit}>
        <Field label="Title">
          <input value={title} onChange={(e) => setTitle(e.target.value)} required minLength={8} style={{ width: '100%', padding: 10, borderRadius: 12, border: '1px solid #EDE8E0' }} />
        </Field>
        <Field label="Standfirst">
          <input value={standfirst} onChange={(e) => setStandfirst(e.target.value)} style={{ width: '100%', padding: 10, borderRadius: 12, border: '1px solid #EDE8E0' }} />
        </Field>
        <Field label="Topic">
          <select value={topic} onChange={(e) => setTopic(e.target.value)} style={{ padding: 10, borderRadius: 12, border: '1px solid #EDE8E0' }}>
            <option>Guides & How-To</option>
            <option>Case Studies</option>
            <option>Dams & Hydropower</option>
            <option>Metro & Transit</option>
            <option>Housing & Real Estate</option>
            <option>Sustainability</option>
          </select>
        </Field>
        <Field label="Body (HTML allowed: p, b, i, ul, ol, li, br)">
          <textarea value={body} onChange={(e) => setBody(e.target.value)} required minLength={40} style={textarea} />
        </Field>
        <button type="submit" disabled={busy} style={{ marginTop: 12, padding: '10px 18px', borderRadius: 999, border: 0, background: '#1c1917', color: '#fff' }}>
          {busy ? 'Submitting…' : 'Submit article'}
        </button>
      </form>
    </Page>
  );
}
