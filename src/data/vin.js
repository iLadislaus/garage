// Проверка и расшифровка VIN.
// 1) локально: WMI (первые 3 символа) и модельный год (10-й символ);
// 2) онлайн: NHTSA vPIC (бесплатно) через наш /api/vin, если API недоступно, напрямую.
import { API } from './sync.js';

export const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;
export const cleanVin = (s) => s.toUpperCase().replace(/[^A-HJ-NPR-Z0-9]/g, '').slice(0, 17);

const WMI = {
  KMH: 'Hyundai', KMF: 'Hyundai', KM8: 'Hyundai', MAL: 'Hyundai', '5NP': 'Hyundai', '5NM': 'Hyundai', TMA: 'Hyundai', NLH: 'Hyundai', Z94: 'Hyundai',
  KNA: 'Kia', KNB: 'Kia', KNC: 'Kia', KND: 'Kia', '5XY': 'Kia', U5Y: 'Kia', U6Y: 'Kia', XWE: 'Kia',
  JTD: 'Toyota', JTE: 'Toyota', JTN: 'Toyota', JTM: 'Toyota', SB1: 'Toyota', NMT: 'Toyota', '4T1': 'Toyota', '5YF': 'Toyota', JTH: 'Lexus',
  WVW: 'Volkswagen', WVG: 'Volkswagen', WV1: 'Volkswagen', WV2: 'Volkswagen', '3VW': 'Volkswagen', '1VW': 'Volkswagen',
  TMB: 'Škoda', VSS: 'SEAT', WAU: 'Audi', WUA: 'Audi', WBA: 'BMW', WBS: 'BMW', WBX: 'BMW', WMW: 'MINI',
  WDB: 'Mercedes-Benz', WDD: 'Mercedes-Benz', W1K: 'Mercedes-Benz', W1N: 'Mercedes-Benz', WDC: 'Mercedes-Benz',
  VF1: 'Renault', VF3: 'Peugeot', VF7: 'Citroën', UU1: 'Dacia', VR3: 'Peugeot',
  W0L: 'Opel', W0V: 'Opel', WF0: 'Ford', '1FA': 'Ford', '1FM': 'Ford', '3FA': 'Ford',
  JN1: 'Nissan', SJN: 'Nissan', '5N1': 'Nissan', JMZ: 'Mazda', JM1: 'Mazda', JF1: 'Subaru', JF2: 'Subaru',
  JHM: 'Honda', SHH: 'Honda', '1HG': 'Honda', JMB: 'Mitsubishi', ZFA: 'Fiat', YV1: 'Volvo', YV4: 'Volvo',
  '5YJ': 'Tesla', '7SA': 'Tesla', LRW: 'Tesla', XTA: 'Lada', LVS: 'Ford', LGX: 'BYD', LFV: 'Volkswagen', LSV: 'Volkswagen',
  SAL: 'Land Rover', SAJ: 'Jaguar', KL1: 'Chevrolet', '1G1': 'Chevrolet', ZAR: 'Alfa Romeo',
};

/** Модельный год по 10-му символу (цикл 30 лет, берём последний не позже следующего года). */
export function modelYear(vin) {
  const L = 'ABCDEFGHJKLMNPRSTVWXY123456789';
  const i = L.indexOf(vin[9]);
  if (i < 0) return null;
  const max = new Date().getFullYear() + 1;
  let y = 1980 + i;
  while (y + 30 <= max) y += 30;
  return y;
}

/** Контрольная цифра (9-й символ). Обязательна для США, в Европе часто не соблюдается, поэтому только подсказка. */
export function checkDigitOk(vin) {
  const tr = { A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8, J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9, S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9 };
  const w = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];
  const sum = [...vin].reduce((a, ch, i) => a + (/\d/.test(ch) ? +ch : tr[ch]) * w[i], 0);
  const c = sum % 11;
  return vin[8] === (c === 10 ? 'X' : String(c));
}

export function decodeLocal(vin) {
  return { vin, make: WMI[vin.slice(0, 3)] || '', model: '', year: modelYear(vin), engine: '', source: 'local' };
}

const FUEL_RU = { Gasoline: 'бензин', Diesel: 'дизель', Electric: 'электро', 'Flexible Fuel Vehicle (FFV)': 'бензин/этанол', 'Compressed Natural Gas (CNG)': 'метан', 'Liquefied Petroleum Gas (propane or LPG)': 'газ' };

const pick = (r) => {
  if (!r || !r.Make) return null;
  const cap = (s) => (s ? s.charAt(0) + s.slice(1).toLowerCase() : '');
  const disp = r.DisplacementL ? `${(+r.DisplacementL).toFixed(1)} л` : '';
  return {
    make: /^[A-Z\- ]+$/.test(r.Make) ? cap(r.Make) : r.Make,
    model: r.Model || '',
    year: +r.ModelYear || null,
    engine: [disp, FUEL_RU[r.FuelTypePrimary] || r.FuelTypePrimary].filter(Boolean).join(', '),
  };
};

/** Полная расшифровка: локально + NHTSA (что найдётся). */
export async function decodeVin(vin) {
  const base = decodeLocal(vin);
  const urls = [`${API}/api/vin/${vin}`, `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${vin}?format=json`];
  for (const u of urls) {
    try {
      const res = await fetch(u, { signal: AbortSignal.timeout(6000) });
      if (!res.ok) continue;
      const j = await res.json();
      const r = pick(j.Results ? j.Results[0] : j);
      if (r) return { ...base, ...Object.fromEntries(Object.entries(r).filter(([, v]) => v)), source: 'nhtsa' };
    } catch {}
  }
  return base;
}
