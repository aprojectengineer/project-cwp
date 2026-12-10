import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Page, Msg, Field, NeedLogin, ModuleTabs, STATES, fmtDate } from '../common';

type Tender = {
  id: string;
  title: string;
  ref: string;
  authority: string;
  sector: string;
  work: string;
  state: string;
  city: string;
  value: string;
  emd: string;
  published: string;
  deadline: string;
  status: 'Live' | 'Extended' | 'Closed' | 'Awarded';
  bidType: string;
  eligibility: string;
};

const SECTORS = ['All', 'Roads & Highways', 'Buildings & Housing', 'Water & Irrigation', 'Railways / Metro', 'Airports', 'Ports', 'Power', 'MEP', 'Architecture / PMC'];

const SEED: Tender[] = [
  {
    id: '1',
    title: 'Construction of 4-lane elevated corridor — Package 2',
    ref: 'NHAI/2026/ELV/047',
    authority: 'National Highways Authority of India',
    sector: 'Roads & Highways',
    work: 'Civil / Structural',
    state: 'Maharashtra',
    city: 'Pune',
    value: '₹ 482 Cr',
    emd: '₹ 4.82 Cr',
    published: '2026-11-15',
    deadline: '2026-12-28',
    status: 'Live',
    bidType: 'EPC',
    eligibility: 'Class I, similar work ≥ ₹200 Cr, turnover ≥ ₹150 Cr',
  },
  {
    id: '2',
    title: 'PMAY Housing — 420 dwelling units (G+3)',
    ref: 'KSHB/PMAY/TVM/2026-09',
    authority: 'Kerala State Housing Board',
    sector: 'Buildings & Housing',
    work: 'Composite',
    state: 'Kerala',
    city: 'Thiruvananthapuram',
    value: '₹ 68 Cr',
    emd: '₹ 68 L',
    published: '2026-11-28',
    deadline: '2026-12-20',
    status: 'Live',
    bidType: 'Item rate',
    eligibility: 'Class A/B, similar housing work, labour licence',
  },
  {
    id: '3',
    title: 'Lift irrigation scheme — civil works for pump house & pipeline',
    ref: 'WRD/LI/2026/118',
    authority: 'Water Resources Department',
    sector: 'Water & Irrigation',
    work: 'Civil',
    state: 'Karnataka',
    city: 'Ballari',
    value: '₹ 112 Cr',
    emd: '₹ 1.12 Cr',
    published: '2026-10-20',
    deadline: '2026-11-30',
    status: 'Closed',
    bidType: 'EPC',
    eligibility: 'Class I, irrigation experience preferred',
  },
  {
    id: '4',
    title: 'MEP package — IT park Phase 3 (HVAC, electrical, fire)',
    ref: 'PRIV/ITP/MEP/2026-12',
    authority: 'Private developer (via e-procurement)',
    sector: 'MEP',
    work: 'MEP',
    state: 'Telangana',
    city: 'Hyderabad',
    value: '₹ 95 Cr',
    emd: '₹ 95 L',
    published: '2026-12-01',
    deadline: '2026-12-22',
    status: 'Live',
    bidType: 'Item rate',
    eligibility: 'MEP specialist, similar commercial MEP ≥ ₹40 Cr',
  },
  {
    id: '5',
    title: 'Architectural design & PMC for district hospital',
    ref: 'PWD/ARCH/2026/DH-07',
    authority: 'Public Works Department',
    sector: 'Architecture / PMC',
    work: 'Consultancy',
    state: 'Gujarat',
    city: 'Rajkot',
    value: '₹ 4.2 Cr (fee)',
    emd: '₹ 4.2 L',
    published: '2026-11-10',
    deadline: '2026-12-15',
    status: 'Extended',
    bidType: 'QCBS',
    eligibility: 'COA registered, hospital design experience',
  },
];

export function TendersHome() {
  const [sector, setSector] = useState('All');
  const [state, setState] = useState('');
  const [status, setStatus] = useState('Live');
  const [q, setQ] = useState('');
  const { user } = useAuth();

  const filtered = SEED.filter((t) => {
    if (sector !== 'All' && t.sector !== sector) return false;
    if (state && t.state !== state) return false;
    if (status !== 'All' && t.status !== status) return false;
    if (q && !`${t.title} ${t.ref} ${t.authority} ${t.city}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  return (
    <div>
      <ModuleTabs active="tenders" />
      <Page
        title="Tenders & Projects"
        sub="One-stop for contractors — live tenders, deadlines, eligibility, EMD and award intel across dams, PWD, highways, housing, MEP and more."
      >
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          {['Live', 'Extended', 'Closed', 'Awarded', 'All'].map((s) => (
            <button key={s} className={`chip ${status === s ? 'selected' : ''}`} onClick={() => setStatus(s)}>
              {s}
            </button>
          ))}
        </div>
        <div className="card" style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', marginBottom: 12 }}>
          <input aria-label="Search tenders" placeholder="Search title, ref, authority…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select aria-label="Sector" value={sector} onChange={(e) => setSector(e.target.value)}>
            {SECTORS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select aria-label="State" value={state} onChange={(e) => setState(e.target.value)}>
            <option value="">All states</option>
            {STATES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <p style={{ color: '#555' }}>
          {filtered.length} tenders · {user ? <Link to="/tenders/watchlist">My watchlist</Link> : <Link to="/login">Log in for watchlist & alerts</Link>}
        </p>

        <div style={{ display: 'grid', gap: 12 }}>
          {filtered.map((t) => (
            <Link key={t.id} to={`/tenders/${t.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ color: '#888', fontSize: 13 }}>
                    {t.sector} · {t.work} · {t.bidType}
                  </div>
                  <span className={`chip ${t.status === 'Live' || t.status === 'Extended' ? 'selected' : ''}`} style={{ fontSize: 12 }}>
                    {t.status}
                  </span>
                </div>
                <h3 style={{ margin: '4px 0' }}>{t.title}</h3>
                <div style={{ fontSize: 13, color: '#555' }}>
                  {t.ref} · {t.authority}
                </div>
                <div style={{ marginTop: 6, fontSize: 14 }}>
                  📍 {t.city}, {t.state} · 💰 {t.value} · EMD {t.emd}
                </div>
                <div style={{ marginTop: 4, fontSize: 13, color: t.status === 'Live' || t.status === 'Extended' ? '#8B4513' : '#666' }}>
                  Deadline: {fmtDate(t.deadline)} · Published {fmtDate(t.published)}
                </div>
              </div>
            </Link>
          ))}
        </div>
        {filtered.length === 0 && <p style={{ color: '#666' }}>No tenders match the filters.</p>}
      </Page>
    </div>
  );
}

export function TenderDetail() {
  const { id } = useParams();
  const tender = SEED.find((t) => t.id === id) || SEED[0];
  const { user } = useAuth();
  const [ok, setOk] = useState('');

  return (
    <div>
      <ModuleTabs active="tenders" />
      <Page title={tender.title} sub={`${tender.ref} · ${tender.authority}`}>
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            <span className="chip selected">{tender.status}</span>
            <span className="chip">{tender.sector}</span>
            <span className="chip">{tender.bidType}</span>
          </div>
          <table style={{ width: '100%', fontSize: 14, borderCollapse: 'collapse' }}>
            <tbody>
              {[
                ['Work category', tender.work],
                ['Location', `${tender.city}, ${tender.state}`],
                ['Estimated value', tender.value],
                ['EMD', tender.emd],
                ['Published', fmtDate(tender.published)],
                ['Bid deadline', fmtDate(tender.deadline)],
                ['Eligibility', tender.eligibility],
              ].map(([k, v]) => (
                <tr key={k}>
                  <td style={{ padding: '6px 8px 6px 0', color: '#666', width: 140 }}>{k}</td>
                  <td style={{ padding: '6px 0' }}>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p style={{ color: '#666', fontSize: 13, marginTop: 12 }}>
            Always verify dates, EMD and eligibility on the official source portal before bidding. Document links and BOQ access will be added when data feeds are connected.
          </p>
          {user ? (
            <button
              className="chip selected"
              style={{ marginTop: 8 }}
              onClick={() => setOk('Added to watchlist (demo). You will get deadline reminders when alerts are live.')}
            >
              Save to watchlist
            </button>
          ) : (
            <NeedLogin what="save tenders and set deadline alerts" />
          )}
          <Msg ok={ok} />
        </div>
        <p>
          <Link to="/tenders">← All tenders</Link>
        </p>
      </Page>
    </div>
  );
}

export function TenderWatchlist() {
  const { user } = useAuth();
  if (!user) {
    return (
      <div>
        <ModuleTabs active="tenders" />
        <Page title="Watchlist">
          <NeedLogin what="view your tender watchlist" />
        </Page>
      </div>
    );
  }
  return (
    <div>
      <ModuleTabs active="tenders" />
      <Page title="My tender watchlist" sub="Saved tenders and deadline reminders (demo).">
        <div className="card">
          <p>No saved tenders yet. Open any live tender and click “Save to watchlist”.</p>
          <Link to="/tenders">
            <button className="chip">Browse tenders</button>
          </Link>
        </div>
      </Page>
    </div>
  );
}
