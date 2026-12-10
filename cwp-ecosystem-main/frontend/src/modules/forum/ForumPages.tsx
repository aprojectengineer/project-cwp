import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Page, Msg, Field, NeedLogin, ModuleTabs, textarea } from '../common';

type Post = {
  id: string;
  title: string;
  body: string;
  author: string;
  role: string;
  category: string;
  replies: number;
  likes: number;
  created: string;
  tags: string[];
};

const SEED: Post[] = [
  {
    id: '1',
    title: 'Best waterproofing system for terrace in coastal Kerala?',
    body: 'We have a 3BHK terrace in Kochi. Looking for proven membrane + coating combination that lasts 8–10 years in heavy rain. Budget around ₹80–120/sqft. Any recent project photos or brand recommendations from structural engineers?',
    author: 'Ravi Kumar',
    role: 'Contractor',
    category: 'Materials',
    replies: 12,
    likes: 34,
    created: '2026-12-08',
    tags: ['waterproofing', 'terrace', 'Kerala'],
  },
  {
    id: '2',
    title: 'IS 456 clause for minimum cover in coastal exposure — clarification',
    body: 'For a G+4 residential building within 5 km of sea, what cover are you practically providing for columns and slabs? Code says 50 mm for severe, but many sites still use 40. Looking for practitioner experience.',
    author: 'Ananya S.',
    role: 'Structural Engineer',
    category: 'Codes',
    replies: 8,
    likes: 21,
    created: '2026-12-07',
    tags: ['IS456', 'cover', 'coastal'],
  },
  {
    id: '3',
    title: 'Photo: wall crack after monsoon — structural or plaster?',
    body: 'Attached description of a diagonal crack from window corner on external wall of 8-year-old house. Width ~1.5 mm. No settlement visible. Should I call a structural engineer immediately or first try epoxy injection?',
    author: 'Homeowner (Thrissur)',
    role: 'Homeowner',
    category: 'Site Problem',
    replies: 15,
    likes: 9,
    created: '2026-12-06',
    tags: ['crack', 'diagnosis'],
  },
  {
    id: '4',
    title: 'Recommended BIM LOD for residential fit-out in India 2026',
    body: 'For interior packages (false ceiling, MEP coordination, modular kitchen), what LOD are leading firms delivering? LOD 300 vs 350 practical difference for clash detection with HVAC?',
    author: 'Priya M.',
    role: 'Architect',
    category: 'Design',
    replies: 6,
    likes: 18,
    created: '2026-12-05',
    tags: ['BIM', 'LOD', 'interiors'],
  },
];

const CATEGORIES = ['All', 'Site Problem', 'Materials', 'Codes', 'Design', 'Cost', 'MEP', 'Jobs'];

export function ForumHome() {
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const { user } = useAuth();

  const filtered = SEED.filter((p) => {
    if (cat !== 'All' && p.category !== cat) return false;
    if (q && !`${p.title} ${p.body} ${p.tags.join(' ')}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  return (
    <div>
      <ModuleTabs active="forum" />
      <Page
        title="Discussion Forum"
        sub="Ask questions, share site photos, get answers from verified construction professionals. Read open · write when logged in."
      >
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          {CATEGORIES.map((c) => (
            <button key={c} className={`chip ${cat === c ? 'selected' : ''}`} onClick={() => setCat(c)}>
              {c}
            </button>
          ))}
        </div>
        <div className="card" style={{ marginBottom: 12 }}>
          <input
            aria-label="Search forum"
            placeholder="Search questions, materials, codes…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        {user ? (
          <p>
            <Link to="/forum/ask">+ Ask a question</Link>
          </p>
        ) : (
          <NeedLogin what="ask or answer questions" />
        )}
        <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
          {filtered.map((p) => (
            <Link key={p.id} to={`/forum/${p.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
              <article className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 13, color: '#888' }}>
                    {p.category} · {p.created}
                  </span>
                  <span style={{ fontSize: 13 }}>
                    👍 {p.likes} · 💬 {p.replies}
                  </span>
                </div>
                <h2 style={{ margin: '6px 0', fontSize: 18 }}>{p.title}</h2>
                <p style={{ margin: 0, color: '#444', fontSize: 14 }}>
                  {p.body.slice(0, 140)}…
                </p>
                <div style={{ marginTop: 8, fontSize: 13, color: '#666' }}>
                  <strong>{p.author}</strong> · {p.role}
                  {p.tags.map((t) => (
                    <span key={t} className="chip" style={{ marginLeft: 6, padding: '2px 8px', fontSize: 11 }}>
                      #{t}
                    </span>
                  ))}
                </div>
              </article>
            </Link>
          ))}
          {filtered.length === 0 && <div className="card">No matching threads.</div>}
        </div>
      </Page>
    </div>
  );
}

export function ForumThread() {
  const { id } = useParams();
  const post = SEED.find((p) => p.id === id) || SEED[0];
  const { user } = useAuth();
  const [reply, setReply] = useState('');
  const [ok, setOk] = useState('');

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!reply.trim()) return;
    setOk('Reply submitted (demo). In production this posts to the API and notifies the question author.');
    setReply('');
  }

  return (
    <div>
      <ModuleTabs active="forum" />
      <Page title={post.title} sub={`${post.category} · ${post.created} · ${post.author} (${post.role})`}>
        <article className="card" style={{ marginBottom: 16 }}>
          <p style={{ whiteSpace: 'pre-wrap' }}>{post.body}</p>
          <div style={{ marginTop: 12, fontSize: 13, color: '#666' }}>
            👍 {post.likes} · 💬 {post.replies} replies
            {post.tags.map((t) => (
              <span key={t} className="chip" style={{ marginLeft: 6, padding: '2px 8px', fontSize: 11 }}>
                #{t}
              </span>
            ))}
          </div>
        </article>

        <h3>Answers</h3>
        <div className="card" style={{ marginBottom: 12 }}>
          <p>
            <strong>Suresh Nair · Structural Engineer · Verified</strong>
          </p>
          <p>
            For coastal Kerala I recommend a double-layer system: 1.5 mm SBS-modified bituminous membrane + acrylic
            elastomeric top coat. Always slope the terrace properly and protect the membrane with tiles or screed.
            Avoid pure cementitious coatings alone in heavy monsoon zones.
          </p>
          <p style={{ fontSize: 13, color: '#888' }}>Expert Verified · 18 likes</p>
        </div>
        <div className="card" style={{ marginBottom: 12 }}>
          <p>
            <strong>Meera Thomas · Architect</strong>
          </p>
          <p>
            We used Dr. Fixit Newcoat on two projects last year near Alappuzha. Still holding after one monsoon. Make
            sure the substrate is dry and primed.
          </p>
        </div>

        {user ? (
          <form onSubmit={submit} className="card">
            <Field label="Your answer">
              <textarea
                style={textarea}
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Share experience, photos description, or references…"
              />
            </Field>
            <button type="submit" className="btn-primary" style={{ marginTop: 8 }}>
              Post answer
            </button>
            <Msg ok={ok} />
          </form>
        ) : (
          <NeedLogin what="post an answer" />
        )}
        <p style={{ marginTop: 16 }}>
          <Link to="/forum">← Back to forum</Link>
        </p>
      </Page>
    </div>
  );
}

export function AskQuestion() {
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [cat, setCat] = useState('Site Problem');
  const [ok, setOk] = useState('');

  if (!user) {
    return (
      <div>
        <ModuleTabs active="forum" />
        <Page title="Ask a question">
          <NeedLogin what="ask a question" />
        </Page>
      </div>
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setOk('Question submitted for moderation (demo). It will appear in the forum shortly.');
    setTitle('');
    setBody('');
  }

  return (
    <div>
      <ModuleTabs active="forum" />
      <Page title="Ask a question" sub="Be specific. Add location, structure type, photos description and what you have already tried.">
        <form onSubmit={submit} className="card">
          <Field label="Category">
            <select value={cat} onChange={(e) => setCat(e.target.value)}>
              {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Title">
            <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Clear, searchable title" />
          </Field>
          <Field label="Details">
            <textarea
              style={textarea}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
              placeholder="Describe the problem, site conditions, materials already used…"
            />
          </Field>
          <button type="submit" className="btn-primary">
            Submit question
          </button>
          <Msg ok={ok} />
        </form>
        <p style={{ marginTop: 16 }}>
          <Link to="/forum">← Back to forum</Link>
        </p>
      </Page>
    </div>
  );
}
