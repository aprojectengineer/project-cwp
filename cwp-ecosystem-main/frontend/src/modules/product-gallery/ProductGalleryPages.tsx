import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Page, Msg, Field, NeedLogin, ModuleTabs, textarea } from '../common';

type Product = {
  id: string;
  name: string;
  brand: string;
  category: string;
  city: string;
  priceHint: string;
  images: number;
  enquiries: number;
  verified: boolean;
  womenLed?: boolean;
  tags: string[];
};

const CATEGORIES = [
  'All',
  'Cement & Binders',
  'Tiles',
  'Sanitaryware',
  'Electrical',
  'Doors & Windows',
  'Paints',
  'Waterproofing',
  'Steel',
  'Handicraft / Artisan',
  'Green / Alternative',
];

const SEED: Product[] = [
  {
    id: '1',
    name: 'Vitrified floor tile 600×600 — matt series',
    brand: 'Kajaria',
    category: 'Tiles',
    city: 'Morbi / pan-India',
    priceHint: '₹45–65 / sqft',
    images: 8,
    enquiries: 124,
    verified: true,
    tags: ['vitrified', 'floor', 'matt'],
  },
  {
    id: '2',
    name: 'Acrylic polymer waterproofing membrane',
    brand: 'Fosroc',
    category: 'Waterproofing',
    city: 'Bengaluru',
    priceHint: 'On request',
    images: 5,
    enquiries: 67,
    verified: true,
    tags: ['terrace', 'membrane', 'coastal'],
  },
  {
    id: '3',
    name: 'Handcrafted terracotta jali — geometric',
    brand: 'Women SHG (Thrissur)',
    category: 'Handicraft / Artisan',
    city: 'Thrissur',
    priceHint: '₹180–320 / piece',
    images: 12,
    enquiries: 41,
    verified: true,
    womenLed: true,
    tags: ['jali', 'terracotta', 'facade'],
  },
  {
    id: '4',
    name: 'TMT bar Fe 550D — 8 mm to 32 mm',
    brand: 'Tata Tiscon',
    category: 'Steel',
    city: 'Pan-India',
    priceHint: 'Market linked',
    images: 4,
    enquiries: 210,
    verified: true,
    tags: ['TMT', '550D', 'structural'],
  },
  {
    id: '5',
    name: 'CPVC pipe & fittings — SDR 11',
    brand: 'Ashirvad',
    category: 'Sanitaryware',
    city: 'Pan-India',
    priceHint: '₹45–180 / m',
    images: 6,
    enquiries: 89,
    verified: true,
    tags: ['CPVC', 'plumbing'],
  },
  {
    id: '6',
    name: 'Low-VOC interior emulsion — anti-fungal',
    brand: 'Asian Paints',
    category: 'Paints',
    city: 'Pan-India',
    priceHint: '₹280–420 / L',
    images: 7,
    enquiries: 56,
    verified: true,
    tags: ['low-VOC', 'interior'],
  },
];

export function ProductsHome() {
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const [womenOnly, setWomenOnly] = useState(false);
  const { user } = useAuth();

  const filtered = SEED.filter((p) => {
    if (cat !== 'All' && p.category !== cat) return false;
    if (womenOnly && !p.womenLed) return false;
    if (q && !`${p.name} ${p.brand} ${p.tags.join(' ')} ${p.category}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  return (
    <div>
      <ModuleTabs active="products" />
      <Page
        title="Product Gallery"
        sub="Open listing for manufacturers, dealers, shopkeepers, artisans and women-led units. Image-first · enquiry & RFQ ready."
      >
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          {CATEGORIES.map((c) => (
            <button key={c} className={`chip ${cat === c ? 'selected' : ''}`} onClick={() => setCat(c)}>
              {c}
            </button>
          ))}
        </div>
        <div className="card" style={{ marginBottom: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            aria-label="Search products"
            placeholder="Search product, brand, material…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            style={{ flex: 1, minWidth: 200 }}
          />
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14 }}>
            <input type="checkbox" checked={womenOnly} onChange={(e) => setWomenOnly(e.target.checked)} />
            Women-led / artisan
          </label>
          {user ? (
            <Link to="/products/new">
              <button className="chip selected">List a product</button>
            </Link>
          ) : (
            <Link to="/login">
              <button className="chip">Log in to list</button>
            </Link>
          )}
        </div>

        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
          {filtered.map((p) => (
            <Link key={p.id} to={`/products/${p.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
              <div className="card" style={{ height: '100%' }}>
                <div
                  style={{
                    height: 100,
                    borderRadius: 10,
                    background: '#F0EBE3',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#888',
                    marginBottom: 8,
                  }}
                >
                  {p.images} images
                </div>
                <div style={{ color: '#888', fontSize: 13 }}>
                  {p.category}
                  {p.verified && <span className="chip" style={{ marginLeft: 6, fontSize: 11 }}>Verified</span>}
                  {p.womenLed && <span className="chip" style={{ marginLeft: 4, fontSize: 11 }}>Women-led</span>}
                </div>
                <h3 style={{ margin: '4px 0', fontSize: 15 }}>{p.name}</h3>
                <div style={{ fontSize: 13 }}>{p.brand}</div>
                <div style={{ marginTop: 6, fontSize: 13, color: '#555' }}>
                  {p.priceHint} · {p.city}
                </div>
                <div style={{ marginTop: 6, fontSize: 12, color: '#888' }}>{p.enquiries} enquiries</div>
              </div>
            </Link>
          ))}
        </div>
        {filtered.length === 0 && <p style={{ color: '#666' }}>No products match.</p>}
      </Page>
    </div>
  );
}

export function ProductDetail() {
  const { id } = useParams();
  const product = SEED.find((p) => p.id === id) || SEED[0];
  const { user } = useAuth();
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState('');
  const [err, setErr] = useState('');

  return (
    <div>
      <ModuleTabs active="products" />
      <Page title={product.name} sub={`${product.brand} · ${product.category}`}>
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <div
              style={{
                width: 200,
                height: 150,
                borderRadius: 12,
                background: '#F0EBE3',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#888',
              }}
            >
              {product.images} photos
            </div>
            <div>
              <div>
                {product.verified && <span className="chip selected" style={{ fontSize: 12 }}>Verified seller</span>}
                {product.womenLed && <span className="chip" style={{ fontSize: 12, marginLeft: 4 }}>Women-led</span>}
              </div>
              <p style={{ margin: '8px 0' }}>
                <strong>Price:</strong> {product.priceHint}
                <br />
                <strong>Availability:</strong> {product.city}
              </p>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {product.tags.map((t) => (
                  <span key={t} className="chip" style={{ fontSize: 11 }}>
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Send enquiry / RFQ</h3>
          {user ? (
            <>
              <Field label="Your requirement">
                <textarea
                  value={msg}
                  onChange={(e) => setMsg(e.target.value)}
                  style={textarea}
                  placeholder="Quantity, city, delivery timeline, preferred size / grade…"
                />
              </Field>
              <button
                className="chip selected"
                onClick={() => {
                  if (!msg.trim()) {
                    setErr('Please describe your requirement');
                    return;
                  }
                  setErr('');
                  setOk('Enquiry sent (demo). Seller will see it in their dashboard.');
                  setMsg('');
                }}
              >
                Send enquiry
              </button>
              <Msg ok={ok} err={err} />
            </>
          ) : (
            <NeedLogin what="send a product enquiry" />
          )}
        </div>
        <p style={{ marginTop: 16 }}>
          <Link to="/products">← All products</Link>
        </p>
      </Page>
    </div>
  );
}

export function NewProduct() {
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('Tiles');
  const [ok, setOk] = useState('');
  const [err, setErr] = useState('');

  if (!user) {
    return (
      <div>
        <ModuleTabs active="products" />
        <Page title="List a product">
          <NeedLogin what="list a product" />
        </Page>
      </div>
    );
  }

  return (
    <div>
      <ModuleTabs active="products" />
      <Page title="List a product" sub="Open to manufacturers, dealers, shopkeepers and artisans. Images & GST verification in next phase.">
        <div className="card">
          <Field label="Product name">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Vitrified floor tile 600×600" style={{ width: '100%' }} />
          </Field>
          <Field label="Brand / seller name">
            <input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Brand or unit name" style={{ width: '100%' }} />
          </Field>
          <Field label="Category">
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <button
            className="chip selected"
            onClick={() => {
              if (!name.trim() || !brand.trim()) {
                setErr('Name and brand are required');
                return;
              }
              setErr('');
              setOk('Product submitted for review (demo). It will appear after moderation.');
            }}
          >
            Submit listing
          </button>
          <Msg ok={ok} err={err} />
        </div>
        <p style={{ marginTop: 16 }}>
          <Link to="/products">← Gallery</Link>
        </p>
      </Page>
    </div>
  );
}
