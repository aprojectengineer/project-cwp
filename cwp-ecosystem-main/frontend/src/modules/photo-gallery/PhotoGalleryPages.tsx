import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Page, Msg, Field, NeedLogin, ModuleTabs, textarea } from '../common';

type Album = {
  id: string;
  title: string;
  creator: string;
  role: string;
  city: string;
  projectType: string;
  photos: number;
  likes: number;
  comments: number;
  cover: string;
  tags: string[];
  created: string;
  chapters?: string[];
};

const SEED: Album[] = [
  {
    id: '1',
    title: '3BHK Villa — Kochi waterfront, foundation to handover',
    creator: 'Ananya Architects',
    role: 'Architect',
    city: 'Kochi',
    projectType: 'Residential',
    photos: 48,
    likes: 312,
    comments: 67,
    cover: '🌊',
    tags: ['villa', 'coastal', 'Kerala', 'MEP'],
    created: '2026-11-20',
    chapters: ['3D Renders', 'Civil & Structure', 'MEP Rough-in', 'Interiors', 'Landscape'],
  },
  {
    id: '2',
    title: 'Warehouse roof waterproofing — before / after monsoon test',
    creator: 'Ravi Kumar',
    role: 'Contractor',
    city: 'Pune',
    projectType: 'Industrial',
    photos: 22,
    likes: 145,
    comments: 31,
    cover: '🏭',
    tags: ['waterproofing', 'industrial', 'before-after'],
    created: '2026-12-01',
    chapters: ['Before', 'During', 'After'],
  },
  {
    id: '3',
    title: 'Modular kitchen + false ceiling detail — 2BHK Bangalore',
    creator: 'Priya Interiors',
    role: 'Interior Designer',
    city: 'Bengaluru',
    projectType: 'Interiors',
    photos: 36,
    likes: 289,
    comments: 54,
    cover: '🍳',
    tags: ['kitchen', 'modular', 'false-ceiling'],
    created: '2026-11-28',
  },
  {
    id: '4',
    title: 'Site progress: G+12 residential tower, thrissur — week 42',
    creator: 'Site Engineer (Thrissur)',
    role: 'Site Engineer',
    city: 'Thrissur',
    projectType: 'High-rise',
    photos: 18,
    likes: 78,
    comments: 12,
    cover: '🏗️',
    tags: ['high-rise', 'progress', 'structural'],
    created: '2026-12-05',
  },
];

const TYPES = ['All', 'Residential', 'Commercial', 'Industrial', 'Interiors', 'Landscape', 'High-rise', 'MEP'];

export function PhotosHome() {
  const [type, setType] = useState('All');
  const [q, setQ] = useState('');
  const { user } = useAuth();

  const filtered = SEED.filter((a) => {
    if (type !== 'All' && a.projectType !== type) return false;
    if (q && !`${a.title} ${a.city} ${a.tags.join(' ')} ${a.creator}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  return (
    <div>
      <ModuleTabs active="photos" />
      <Page
        title="Photo Gallery & Project Albums"
        sub="Facebook-style albums for construction & design. Project storytelling by phase · photo-level comments · most-liked answers."
      >
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          {TYPES.map((t) => (
            <button key={t} className={`chip ${type === t ? 'selected' : ''}`} onClick={() => setType(t)}>
              {t}
            </button>
          ))}
        </div>
        <div className="card" style={{ marginBottom: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            aria-label="Search albums"
            placeholder="Search project, city, material, creator…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            style={{ flex: 1, minWidth: 200 }}
          />
          {user ? (
            <Link to="/photos/new">
              <button className="chip selected">Create album</button>
            </Link>
          ) : (
            <Link to="/login">
              <button className="chip">Log in to upload</button>
            </Link>
          )}
        </div>

        <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
          {filtered.map((a) => (
            <Link key={a.id} to={`/photos/${a.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
              <div className="card" style={{ height: '100%' }}>
                <div
                  style={{
                    height: 120,
                    borderRadius: 12,
                    background: '#F0EBE3',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 48,
                    marginBottom: 10,
                  }}
                >
                  {a.cover}
                  <span style={{ fontSize: 14, marginLeft: 8, color: '#666' }}>+{a.photos} photos</span>
                </div>
                <div style={{ color: '#888', fontSize: 13 }}>
                  {a.projectType} · {a.city}
                </div>
                <h3 style={{ margin: '4px 0 8px', fontSize: 16 }}>{a.title}</h3>
                <div style={{ fontSize: 13, color: '#555' }}>
                  {a.creator} · {a.role}
                </div>
                <div style={{ marginTop: 8, fontSize: 13, color: '#666' }}>
                  ❤️ {a.likes} · 💬 {a.comments}
                </div>
                <div style={{ marginTop: 6, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {a.tags.slice(0, 3).map((t) => (
                    <span key={t} className="chip" style={{ fontSize: 11, padding: '2px 8px' }}>
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </Link>
          ))}
        </div>
        {filtered.length === 0 && <p style={{ color: '#666' }}>No albums match. Try a different filter.</p>}
      </Page>
    </div>
  );
}

export function AlbumDetail() {
  const { id } = useParams();
  const album = SEED.find((a) => a.id === id) || SEED[0];
  const { user } = useAuth();
  const [comment, setComment] = useState('');
  const [ok, setOk] = useState('');

  return (
    <div>
      <ModuleTabs active="photos" />
      <Page title={album.title} sub={`${album.projectType} · ${album.city} · by ${album.creator}`}>
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
            <div
              style={{
                width: 160,
                height: 120,
                borderRadius: 12,
                background: '#F0EBE3',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 48,
              }}
            >
              {album.cover}
            </div>
            <div>
              <div style={{ color: '#888', fontSize: 13 }}>
                {album.photos} photos · ❤️ {album.likes} · 💬 {album.comments}
              </div>
              <div style={{ marginTop: 4 }}>
                {album.creator} <span className="chip" style={{ fontSize: 11 }}>{album.role}</span>
              </div>
              <div style={{ marginTop: 8, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {album.tags.map((t) => (
                  <span key={t} className="chip" style={{ fontSize: 11 }}>
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </div>
          {album.chapters && (
            <div style={{ marginTop: 16 }}>
              <strong>Chapters</strong>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                {album.chapters.map((c) => (
                  <button key={c} className="chip">
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="card" style={{ marginBottom: 16 }}>
          <h3 style={{ marginTop: 0 }}>Photo grid (demo)</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 8 }}>
            {Array.from({ length: Math.min(album.photos, 12) }).map((_, i) => (
              <div
                key={i}
                style={{
                  aspectRatio: '1',
                  borderRadius: 10,
                  background: `hsl(${30 + i * 12}, 25%, ${88 - (i % 4) * 4}%)`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#888',
                  fontSize: 12,
                }}
              >
                #{i + 1}
              </div>
            ))}
          </div>
          <p style={{ color: '#666', fontSize: 13, marginTop: 8 }}>
            Full theatre lightbox, product hotspots, 360° and before/after sliders ship with image storage.
          </p>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Comments (Most Liked first)</h3>
          <div style={{ marginBottom: 12, padding: 10, background: '#F7F4EF', borderRadius: 10 }}>
            <strong>Pinned by creator</strong>
            <p style={{ margin: '4px 0 0', fontSize: 14 }}>
              Full specs, area, timeline and contact will appear here. Ask about any photo by number.
            </p>
          </div>
          {user ? (
            <>
              <Field label="Add a comment or question">
                <textarea value={comment} onChange={(e) => setComment(e.target.value)} style={textarea} placeholder="What tile brand is photo #7? Waterproofing detail on photo #14…" />
              </Field>
              <button
                className="chip selected"
                onClick={() => {
                  setOk('Comment submitted (demo — will attach to album when backend is live).');
                  setComment('');
                }}
              >
                Post comment
              </button>
              <Msg ok={ok} />
            </>
          ) : (
            <NeedLogin what="comment or ask about a photo" />
          )}
        </div>
        <p style={{ marginTop: 16 }}>
          <Link to="/photos">← All albums</Link>
        </p>
      </Page>
    </div>
  );
}

export function NewAlbum() {
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [type, setType] = useState('Residential');
  const [city, setCity] = useState('');
  const [ok, setOk] = useState('');
  const [err, setErr] = useState('');

  if (!user) {
    return (
      <div>
        <ModuleTabs active="photos" />
        <Page title="Create album">
          <NeedLogin what="create a project album" />
        </Page>
      </div>
    );
  }

  return (
    <div>
      <ModuleTabs active="photos" />
      <Page title="Create project album" sub="Upload bulk photos later. Start with title, type and city.">
        <div className="card">
          <Field label="Album title">
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. 3BHK villa — foundation to handover" style={{ width: '100%' }} />
          </Field>
          <Field label="Project type">
            <select value={type} onChange={(e) => setType(e.target.value)}>
              {TYPES.filter((t) => t !== 'All').map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="City">
            <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" />
          </Field>
          <p style={{ color: '#666', fontSize: 13 }}>
            Image upload, chapters, before/after pairs and 360° support require object storage (next iteration). This creates the album shell.
          </p>
          <button
            className="chip selected"
            onClick={() => {
              if (!title.trim()) {
                setErr('Title is required');
                return;
              }
              setErr('');
              setOk('Album created (demo). It will appear in the gallery once moderation is complete.');
            }}
          >
            Create album
          </button>
          <Msg ok={ok} err={err} />
        </div>
        <p style={{ marginTop: 16 }}>
          <Link to="/photos">← Gallery</Link>
        </p>
      </Page>
    </div>
  );
}
