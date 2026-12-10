import { useMemo, useState } from 'react';
import { ModuleTabs, Page } from '../common';

type Unit = { id: string; label: string; toBase: number; offset?: number };
type Category = { id: string; name: string; units: Unit[]; defaultFrom: string; defaultTo: string };

// All factors convert TO the SI base of that category.
// Temperature uses offset: value_base = (value + offset) * toBase  (then reverse)
const CATS: Category[] = [
  {
    id: 'length',
    name: 'Length / Distance',
    defaultFrom: 'm',
    defaultTo: 'ft',
    units: [
      { id: 'km', label: 'Kilometre (km)', toBase: 1000 },
      { id: 'm', label: 'Metre (m)', toBase: 1 },
      { id: 'cm', label: 'Centimetre (cm)', toBase: 0.01 },
      { id: 'mm', label: 'Millimetre (mm)', toBase: 0.001 },
      { id: 'mile', label: 'Mile', toBase: 1609.344 },
      { id: 'yd', label: 'Yard (yd)', toBase: 0.9144 },
      { id: 'ft', label: 'Foot (ft)', toBase: 0.3048 },
      { id: 'in', label: 'Inch (in)', toBase: 0.0254 },
      { id: 'mil', label: 'Mil (0.001 in)', toBase: 0.0000254 },
    ],
  },
  {
    id: 'area',
    name: 'Area',
    defaultFrom: 'm2',
    defaultTo: 'ft2',
    units: [
      { id: 'km2', label: 'km²', toBase: 1e6 },
      { id: 'ha', label: 'Hectare (ha)', toBase: 10000 },
      { id: 'm2', label: 'm²', toBase: 1 },
      { id: 'cm2', label: 'cm²', toBase: 0.0001 },
      { id: 'mm2', label: 'mm²', toBase: 1e-6 },
      { id: 'acre', label: 'Acre', toBase: 4046.8564224 },
      { id: 'yd2', label: 'yd²', toBase: 0.83612736 },
      { id: 'ft2', label: 'ft²', toBase: 0.09290304 },
      { id: 'in2', label: 'in²', toBase: 0.00064516 },
      { id: 'guntha', label: 'Guntha / Gunta (≈ 1089 ft²)', toBase: 101.17141056 },
      { id: 'cent', label: 'Cent (≈ 435.6 ft²)', toBase: 40.468564224 },
      { id: 'ground', label: 'Ground (≈ 2400 ft²)', toBase: 222.967296 },
    ],
  },
  {
    id: 'volume',
    name: 'Volume / Capacity',
    defaultFrom: 'm3',
    defaultTo: 'cft',
    units: [
      { id: 'm3', label: 'm³', toBase: 1 },
      { id: 'L', label: 'Litre (L)', toBase: 0.001 },
      { id: 'mL', label: 'Millilitre (mL)', toBase: 1e-6 },
      { id: 'cm3', label: 'cm³', toBase: 1e-6 },
      { id: 'cft', label: 'Cubic foot / CFT', toBase: 0.028316846592 },
      { id: 'yd3', label: 'Cubic yard (yd³)', toBase: 0.764554857984 },
      { id: 'in3', label: 'Cubic inch', toBase: 1.6387064e-5 },
      { id: 'gal_us', label: 'US gallon', toBase: 0.003785411784 },
      { id: 'gal_imp', label: 'Imperial gallon', toBase: 0.00454609 },
    ],
  },
  {
    id: 'mass',
    name: 'Mass / Weight',
    defaultFrom: 'kg',
    defaultTo: 'lb',
    units: [
      { id: 'tonne', label: 'Tonne (metric)', toBase: 1000 },
      { id: 'kg', label: 'Kilogram (kg)', toBase: 1 },
      { id: 'g', label: 'Gram (g)', toBase: 0.001 },
      { id: 'lb', label: 'Pound (lb)', toBase: 0.45359237 },
      { id: 'oz', label: 'Ounce (oz)', toBase: 0.028349523125 },
      { id: 'ton_us', label: 'US short ton', toBase: 907.18474 },
      { id: 'ton_uk', label: 'UK long ton', toBase: 1016.0469088 },
    ],
  },
  {
    id: 'temp',
    name: 'Temperature',
    defaultFrom: 'C',
    defaultTo: 'F',
    units: [
      // Special: base is Kelvin. toBase multiplies after offset.
      { id: 'C', label: 'Celsius (°C)', toBase: 1, offset: 273.15 },
      { id: 'F', label: 'Fahrenheit (°F)', toBase: 5 / 9, offset: 459.67 },
      { id: 'K', label: 'Kelvin (K)', toBase: 1, offset: 0 },
    ],
  },
  {
    id: 'force',
    name: 'Force',
    defaultFrom: 'kN',
    defaultTo: 'lbf',
    units: [
      { id: 'N', label: 'Newton (N)', toBase: 1 },
      { id: 'kN', label: 'Kilonewton (kN)', toBase: 1000 },
      { id: 'MN', label: 'Meganewton (MN)', toBase: 1e6 },
      { id: 'kgf', label: 'Kilogram-force (kgf)', toBase: 9.80665 },
      { id: 'lbf', label: 'Pound-force (lbf)', toBase: 4.4482216152605 },
      { id: 'kip', label: 'Kip (1000 lbf)', toBase: 4448.2216152605 },
    ],
  },
  {
    id: 'pressure',
    name: 'Pressure / Stress',
    defaultFrom: 'MPa',
    defaultTo: 'psi',
    units: [
      { id: 'Pa', label: 'Pascal (Pa)', toBase: 1 },
      { id: 'kPa', label: 'Kilopascal (kPa)', toBase: 1000 },
      { id: 'MPa', label: 'Megapascal / N/mm²', toBase: 1e6 },
      { id: 'bar', label: 'Bar', toBase: 1e5 },
      { id: 'psi', label: 'psi', toBase: 6894.757293168 },
      { id: 'ksi', label: 'ksi', toBase: 6.894757293168e6 },
      { id: 'kgfcm2', label: 'kgf/cm²', toBase: 98066.5 },
    ],
  },
  {
    id: 'energy',
    name: 'Energy / Work',
    defaultFrom: 'kWh',
    defaultTo: 'MJ',
    units: [
      { id: 'J', label: 'Joule (J)', toBase: 1 },
      { id: 'kJ', label: 'Kilojoule (kJ)', toBase: 1000 },
      { id: 'MJ', label: 'Megajoule (MJ)', toBase: 1e6 },
      { id: 'Wh', label: 'Watt-hour (Wh)', toBase: 3600 },
      { id: 'kWh', label: 'Kilowatt-hour (kWh)', toBase: 3.6e6 },
      { id: 'cal', label: 'Calorie', toBase: 4.184 },
      { id: 'kcal', label: 'Kilocalorie (kcal)', toBase: 4184 },
      { id: 'BTU', label: 'BTU', toBase: 1055.05585262 },
    ],
  },
  {
    id: 'power',
    name: 'Power',
    defaultFrom: 'kW',
    defaultTo: 'hp',
    units: [
      { id: 'W', label: 'Watt (W)', toBase: 1 },
      { id: 'kW', label: 'Kilowatt (kW)', toBase: 1000 },
      { id: 'MW', label: 'Megawatt (MW)', toBase: 1e6 },
      { id: 'hp', label: 'Horsepower (hp)', toBase: 745.6998715822702 },
      { id: 'PS', label: 'Metric hp (PS)', toBase: 735.49875 },
      { id: 'TR', label: 'Ton of refrigeration (TR)', toBase: 3516.8528420667 },
      { id: 'BTUh', label: 'BTU/h', toBase: 0.29307107017222 },
    ],
  },
  {
    id: 'torque',
    name: 'Torque',
    defaultFrom: 'Nm',
    defaultTo: 'lbfft',
    units: [
      { id: 'Nm', label: 'N·m', toBase: 1 },
      { id: 'kNm', label: 'kN·m', toBase: 1000 },
      { id: 'kgfm', label: 'kgf·m', toBase: 9.80665 },
      { id: 'lbfft', label: 'lbf·ft', toBase: 1.3558179483314 },
      { id: 'lbfin', label: 'lbf·in', toBase: 0.1129848290276 },
    ],
  },
  {
    id: 'density',
    name: 'Density',
    defaultFrom: 'kgm3',
    defaultTo: 'lbft3',
    units: [
      { id: 'kgm3', label: 'kg/m³', toBase: 1 },
      { id: 'gcm3', label: 'g/cm³', toBase: 1000 },
      { id: 'lbft3', label: 'lb/ft³', toBase: 16.01846337396 },
    ],
  },
  {
    id: 'flow',
    name: 'Flow Rate',
    defaultFrom: 'm3h',
    defaultTo: 'CFM',
    units: [
      { id: 'm3s', label: 'm³/s', toBase: 1 },
      { id: 'm3h', label: 'm³/h', toBase: 1 / 3600 },
      { id: 'Ls', label: 'L/s', toBase: 0.001 },
      { id: 'Lmin', label: 'L/min', toBase: 0.001 / 60 },
      { id: 'CFM', label: 'CFM (ft³/min)', toBase: 0.00047194745 },
      { id: 'cusec', label: 'Cusec (ft³/s)', toBase: 0.028316846592 },
      { id: 'GPM', label: 'GPM (US gal/min)', toBase: 6.30901964e-5 },
    ],
  },
  {
    id: 'speed',
    name: 'Speed / Velocity',
    defaultFrom: 'ms',
    defaultTo: 'fts',
    units: [
      { id: 'ms', label: 'm/s', toBase: 1 },
      { id: 'kmh', label: 'km/h', toBase: 1 / 3.6 },
      { id: 'fts', label: 'ft/s', toBase: 0.3048 },
      { id: 'mph', label: 'mph', toBase: 0.44704 },
    ],
  },
  {
    id: 'angle',
    name: 'Angle',
    defaultFrom: 'deg',
    defaultTo: 'rad',
    units: [
      { id: 'deg', label: 'Degree (°)', toBase: Math.PI / 180 },
      { id: 'rad', label: 'Radian (rad)', toBase: 1 },
      { id: 'arcmin', label: 'Minute of arc', toBase: Math.PI / 180 / 60 },
      { id: 'arcsec', label: 'Second of arc', toBase: Math.PI / 180 / 3600 },
    ],
  },
  {
    id: 'illum',
    name: 'Illuminance (Lighting)',
    defaultFrom: 'lux',
    defaultTo: 'fc',
    units: [
      { id: 'lux', label: 'Lux (lx)', toBase: 1 },
      { id: 'fc', label: 'Foot-candle (fc)', toBase: 10.76391041671 },
    ],
  },
];

function convert(value: number, from: Unit, to: Unit): number {
  // to SI base
  const base = (value + (from.offset ?? 0)) * from.toBase;
  // from SI base
  return base / to.toBase - (to.offset ?? 0);
}

export function ToolsHome() {
  const [catId, setCatId] = useState('length');
  const cat = CATS.find((c) => c.id === catId)!;
  const [fromId, setFromId] = useState(cat.defaultFrom);
  const [toId, setToId] = useState(cat.defaultTo);
  const [input, setInput] = useState('1');
  const [precision, setPrecision] = useState(4);

  // reset pair when category changes
  const onCat = (id: string) => {
    const c = CATS.find((x) => x.id === id)!;
    setCatId(id);
    setFromId(c.defaultFrom);
    setToId(c.defaultTo);
  };

  const fromU = cat.units.find((u) => u.id === fromId) || cat.units[0];
  const toU = cat.units.find((u) => u.id === toId) || cat.units[1];
  const num = parseFloat(input);
  const result = useMemo(() => {
    if (!Number.isFinite(num)) return '';
    const r = convert(num, fromU, toU);
    return r.toFixed(precision).replace(/\.?0+$/, (m) => (m.startsWith('.') ? m.slice(0, -1) || '' : ''));
  }, [num, fromU, toU, precision]);

  const swap = () => {
    setFromId(toId);
    setToId(fromId);
    if (result !== '') setInput(result);
  };

  return (
    <div>
      <ModuleTabs active="tools" />
      <Page
        title="Construction Unit Converter"
        sub="Site-relevant units only — length, area, volume (CFT), pressure (MPa/psi), force, flow, illuminance and more. SI + Imperial + Indian land measures."
      >
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            {CATS.map((c) => (
              <button key={c.id} className={`chip ${catId === c.id ? 'selected' : ''}`} onClick={() => onCat(c.id)}>
                {c.name}
              </button>
            ))}
          </div>

          <div style={{ display: 'grid', gap: 12, gridTemplateColumns: '1fr auto 1fr', alignItems: 'end' }}>
            <div>
              <label style={{ fontSize: 13, fontWeight: 600 }}>From</label>
              <input
                type="number"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                style={{ width: '100%', marginTop: 4 }}
                aria-label="From value"
              />
              <select value={fromId} onChange={(e) => setFromId(e.target.value)} style={{ width: '100%', marginTop: 6 }} aria-label="From unit">
                {cat.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>

            <button type="button" className="chip" onClick={swap} style={{ marginBottom: 8 }} title="Swap">
              ⇄
            </button>

            <div>
              <label style={{ fontSize: 13, fontWeight: 600 }}>To</label>
              <div
                style={{
                  marginTop: 4,
                  padding: '10px 12px',
                  borderRadius: 14,
                  border: '1px solid #EDE8E0',
                  background: '#F7F4EF',
                  fontSize: 18,
                  fontWeight: 600,
                  minHeight: 42,
                }}
              >
                {result === '' ? '—' : result}
              </div>
              <select value={toId} onChange={(e) => setToId(e.target.value)} style={{ width: '100%', marginTop: 6 }} aria-label="To unit">
                {cat.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ marginTop: 12, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <label style={{ fontSize: 13 }}>
              Precision:{' '}
              <select value={precision} onChange={(e) => setPrecision(Number(e.target.value))}>
                {[2, 3, 4, 5, 6].map((p) => (
                  <option key={p} value={p}>
                    {p} decimals
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="chip"
              onClick={() => {
                if (result) navigator.clipboard?.writeText(result);
              }}
            >
              Copy result
            </button>
          </div>
        </div>

        <p style={{ color: '#666', fontSize: 13 }}>
          Defaults match Indian site practice (m ↔ ft, m³ ↔ CFT, MPa ↔ psi, kg ↔ lb). Bigha varies by state — treat regional land units as approximate.
          Temperature conversion uses correct offsets (not linear). Custom project units can be added in a later release.
        </p>
      </Page>
    </div>
  );
}
