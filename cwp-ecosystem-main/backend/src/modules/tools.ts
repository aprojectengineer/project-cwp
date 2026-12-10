import type { Express } from 'express';
import type { ModuleDeps } from './types';

/** Construction unit converter — pure calculation, no DB required. */
const CATEGORIES: Record<
  string,
  { id: string; label: string; toBase: number }[]
> = {
  length: [
    { id: 'km', label: 'Kilometre', toBase: 1000 },
    { id: 'm', label: 'Metre', toBase: 1 },
    { id: 'cm', label: 'Centimetre', toBase: 0.01 },
    { id: 'mm', label: 'Millimetre', toBase: 0.001 },
    { id: 'ft', label: 'Foot', toBase: 0.3048 },
    { id: 'in', label: 'Inch', toBase: 0.0254 },
    { id: 'yd', label: 'Yard', toBase: 0.9144 },
  ],
  area: [
    { id: 'm2', label: 'm²', toBase: 1 },
    { id: 'ft2', label: 'ft²', toBase: 0.09290304 },
    { id: 'yd2', label: 'yd²', toBase: 0.83612736 },
    { id: 'acre', label: 'Acre', toBase: 4046.8564224 },
    { id: 'ha', label: 'Hectare', toBase: 10000 },
  ],
  volume: [
    { id: 'm3', label: 'm³', toBase: 1 },
    { id: 'cft', label: 'Cubic foot', toBase: 0.0283168466 },
    { id: 'litre', label: 'Litre', toBase: 0.001 },
    { id: 'gallon_us', label: 'US Gallon', toBase: 0.0037854118 },
  ],
  weight: [
    { id: 'kg', label: 'Kilogram', toBase: 1 },
    { id: 't', label: 'Metric tonne', toBase: 1000 },
    { id: 'lb', label: 'Pound', toBase: 0.45359237 },
  ],
};

export function registerToolsRoutes(app: Express, _d: ModuleDeps) {
  app.get('/api/tools/units', (_req, res) => {
    res.json({
      categories: Object.entries(CATEGORIES).map(([id, units]) => ({
        id,
        name: id.charAt(0).toUpperCase() + id.slice(1),
        units,
      })),
    });
  });

  app.post('/api/tools/convert', (req, res) => {
    try {
      const category = String(req.body?.category || '').trim().toLowerCase();
      const fromUnit = String(req.body?.fromUnit || req.body?.from || '').trim();
      const toUnit = String(req.body?.toUnit || req.body?.to || '').trim();
      const value = Number(req.body?.value);
      if (!Number.isFinite(value)) return res.status(400).json({ error: 'Invalid value' });
      const units = CATEGORIES[category];
      if (!units) return res.status(400).json({ error: 'Unknown category' });
      const from = units.find((u) => u.id === fromUnit);
      const to = units.find((u) => u.id === toUnit);
      if (!from || !to) return res.status(400).json({ error: 'Unknown unit' });
      const base = value * from.toBase;
      const output = base / to.toBase;
      res.json({
        input: value,
        fromUnit,
        toUnit,
        category,
        output: Number(output.toFixed(6)),
      });
    } catch {
      res.status(500).json({ error: 'Conversion failed' });
    }
  });
}
