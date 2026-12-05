// Пробег машины = то, что пользователь ввёл последним (по дате), даже если меньше прежнего.
// Приложение само пробег не придумывает и не наращивает.

/**
 * Поля машины после нового показания одометра из траты.
 * Показание применяем, только если оно самое позднее по дате: трата задним числом пробег не меняет.
 * @param {object} car машина ({ km, kmAt, kmPerDay })
 * @param {{ km: number, at: string }} reading показание из траты
 * @param {{ details: { km: number }, at: string }[]} readings все показания машины из трат, от старых к новым
 * @returns {object} патч для машины (может быть пустым)
 */
export function kmPatch(car, reading, readings = []) {
  const patch = {};
  if (!(reading?.km > 0)) return patch;
  const latest = readings.at(-1);
  const newest = !latest || reading.at >= latest.at;
  const newer = !car.kmAt || reading.at >= car.kmAt;
  if (newest && newer) {
    Object.assign(patch, setKm(car, reading.km, reading.at));
  }
  // Сколько км в день проезжает машина: по первому и последнему показанию, если между ними неделя и больше.
  if (readings.length >= 2) {
    const a = readings[0], b = readings.at(-1);
    const days = (new Date(b.at) - new Date(a.at)) / 864e5;
    if (days >= 7 && b.details.km > a.details.km) {
      const kpd = Math.max(1, Math.round((b.details.km - a.details.km) / days));
      if (kpd !== car.kmPerDay) patch.kmPerDay = kpd;
    }
  }
  return patch;
}

/** Поля машины, когда пользователь ввёл пробег km (на момент at). Меньше прежнего — это исправление. */
export function setKm(car, km, at = new Date().toISOString()) {
  const patch = { km, kmAt: at };
  if (km < (car.km || 0) && car.plan) {
    const plan = clampPlan(car.plan, km);
    if (plan !== car.plan) patch.plan = plan;
  }
  return patch;
}

/**
 * Пробег исправили вниз: отметки регламента «на пробеге больше текущего» невозможны.
 * Такие пункты считаем кратно интервалу от нового пробега (как у новой машины), отметки проверки выше пробега убираем.
 */
export function clampPlan(plan, km) {
  let changed = false;
  const out = plan.map((p) => {
    if (p.unit !== 'км') return p;
    let q = p;
    if ((p.last || 0) > km) { q = { ...q, last: Math.floor(km / p.every) * p.every }; delete q.lastAt; }
    if (q.checked?.km > km) { q = { ...q }; delete q.checked; }
    if (q !== p) changed = true;
    return q;
  });
  return changed ? out : plan;
}
