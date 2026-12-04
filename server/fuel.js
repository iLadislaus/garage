// Заправки из операций Aurum: какие операции — АЗС, и сколько на самом деле стоила заправка.
// АЗС (WOG и др.) сначала блокирует сумму с запасом, а через минуту-две возвращает лишнее
// отдельной операцией «Скасування. <сеть>». Заправка = списание минус возвраты.

// Сеть из каталога Garage → как она пишется в банке. Совпадение только целым словом:
// «UPG» не должен ловить «Upgrader».
const NETWORKS = [
  ['WOG', ['wog', 'вог']],
  ['OKKO', ['okko', 'окко']],
  ['UPG', ['upg']],
  ['SOCAR', ['socar', 'сокар']],
  ['Shell', ['shell']],
  ['БРСМ-Нафта', ['brsm', 'брсм']],
  ['Укрнафта', ['ukrnafta', 'укрнафта']],
  ['KLO', ['klo', 'кло']],
  ['Авиас', ['avias', 'авиас']],
  ['AMIC Energy', ['amic']],
  ['Motto', ['motto']],
  ['Glusco', ['glusco']],
  ['Параллель', ['parallel', 'паралель', 'параллель']],
  ['Катрал', ['katral', 'катрал']],
  ['Маршал', ['marshal', 'маршал']],
  ['Chipo', ['chipo']],
].map(([name, words]) => [name, new RegExp(`(^|[^\\p{L}\\p{N}])(${words.join('|')})(?=$|[^\\p{L}\\p{N}])`, 'iu')]);

const CANCEL = /^\s*(скасування|отмена|cancel(?:lation)?)\s*[.:]?\s*/iu;
const WINDOW = 30 * 60000; // возврат и повторная оплата приходят в течение 30 минут
const DOUBLE = 0.95; // вернули 95% и больше: оплата не прошла
const SMALL = 100; // меньше 100 ₴: показываем с пометкой «Проверьте»

/** Сеть АЗС по названию операции или null. */
export function stationOf(note) {
  const n = String(note || '').replace(CANCEL, '');
  for (const [name, re] of NETWORKS) if (re.test(n)) return name;
  return null;
}

const ms = (iso) => Date.parse(iso);
const round2 = (x) => Math.round(x * 100) / 100;

/**
 * @param {{id:string,date:string,action:'EXPENSE'|'RETURN',amount:number|string,note:string,account_id:number,account:string}[]} ops
 * @param {number} [now] сейчас, мс
 * @returns {{id:string,at:string,station:string,amount:number,exact:number,charge:number,refunds:string[],refunded:number,account:string,status:'ok'|'wait'|'small'|'norefund'}[]}
 */
export function findFuel(ops, now = Date.now()) {
  const rows = ops
    .map((o) => ({ ...o, amount: +o.amount, t: ms(o.date), station: stationOf(o.note) }))
    .filter((o) => o.station && Number.isFinite(o.t) && o.amount > 0)
    .sort((a, b) => a.t - b.t);
  const charges = rows.filter((o) => o.action === 'EXPENSE');
  const refunds = rows.filter((o) => o.action === 'RETURN');
  const used = new Set();

  const fills = charges.map((c) => {
    let left = c.amount;
    const mine = [];
    for (const r of refunds) {
      if (used.has(r.id) || r.account_id !== c.account_id || r.station !== c.station) continue;
      if (r.t < c.t || r.t - c.t > WINDOW || r.amount > left + 0.001) continue;
      used.add(r.id);
      mine.push(r);
      left -= r.amount;
    }
    return { c, mine, net: round2(left) };
  });

  const out = [];
  for (const f of fills) {
    const { c, mine, net } = f;
    if (net <= 0) continue; // покупку отменили целиком
    // двойная оплата: с одной карты почти всё вернули, а рядом та же сеть списала с другой карты
    const back = c.amount - net;
    if (back >= c.amount * DOUBLE) {
      const other = fills.some((g) => g !== f && g.c.station === c.station && g.c.account_id !== c.account_id && Math.abs(g.c.t - c.t) <= WINDOW && g.net > g.c.amount * (1 - DOUBLE));
      if (other) continue;
    }
    const wait = !mine.length && now - c.t < WINDOW;
    out.push({
      id: c.id,
      at: new Date(c.t).toISOString(),
      station: c.station,
      amount: Math.round(net),
      exact: net,
      charge: c.amount,
      refunds: mine.map((r) => r.id),
      refunded: round2(back),
      account: c.account || '',
      // wait: возврат ещё может прийти; small: подозрительно мало; norefund: возврата нет, сумма списания целиком
      status: wait ? 'wait' : net < SMALL ? 'small' : mine.length ? 'ok' : 'norefund',
    });
  }
  return out;
}
