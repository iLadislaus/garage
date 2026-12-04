// GET /api/vin/:vin → расшифровка VIN через NHTSA vPIC (бесплатно), кэш на сутки.
const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;

export async function onRequestGet({ params }) {
  const vin = String(params.vin || '').toUpperCase();
  if (!VIN_RE.test(vin)) return Response.json({ error: 'bad vin' }, { status: 400 });
  const url = `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${vin}?format=json`;
  const res = await fetch(url, { cf: { cacheTtl: 86400, cacheEverything: true } });
  if (!res.ok) return Response.json({ error: 'upstream' }, { status: 502 });
  const j = await res.json();
  const r = (j.Results && j.Results[0]) || {};
  const out = {
    Make: r.Make || '', Model: r.Model || '', ModelYear: r.ModelYear || '',
    DisplacementL: r.DisplacementL || '', FuelTypePrimary: r.FuelTypePrimary || '',
  };
  return Response.json(out, { headers: { 'cache-control': 'public, max-age=86400' } });
}
