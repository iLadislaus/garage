// АЗС: каталог сетей по странам и бейджи (цвет фона, цвет букв).
// Сети по странам (строка через запятую).
export const CATALOG = {
 'Украина':'OKKO,WOG,UPG,SOCAR,Shell,БРСМ-Нафта,Укрнафта,KLO,Авиас,AMIC Energy,Motto,Glusco,Параллель,Катрал,Маршал,Chipo',
 'Польша':'Orlen,BP,Shell,Circle K,Moya,Amic,Huzar,Avia,Lotos,Total,Pieprzyk,MOL',
 'Германия':'Aral,Shell,Esso,TotalEnergies,Jet,Star,Avia,HEM,Eni,Tamoil,Westfalen,Raiffeisen,bft,Globus,Q1,Hoyer',
 'Чехия':'Benzina Orlen,MOL,Shell,OMV,EuroOil,Robin Oil,Globus,Tank ONO,Prim',
 'Словакия':'Slovnaft,Shell,OMV,MOL,Orlen,Jurki',
 'Венгрия':'MOL,Shell,OMV,Orlen,Mobil Petrol,Auchan,Avia',
 'Румыния':'Petrom,OMV,Rompetrol,MOL,Lukoil,SOCAR,Gazprom',
 'Молдова':'Petrom,Rompetrol,Bemol,Tirex Petrol,Lukoil,Vento',
 'Австрия':'OMV,Shell,BP,Eni,Avanti,Turmöl,Jet,Genol,Avia,Diskont',
 'Италия':'Eni,Q8,IP,Tamoil,Esso,Api,Repsol,Shell,Total Erg',
 'Франция':'TotalEnergies,Esso,BP,Avia,Intermarché,E.Leclerc,Carrefour,Auchan,Super U,Dyneff',
 'Испания':'Repsol,Moeve (Cepsa),BP,Galp,Shell,Petronor,Plenoil,Ballenoil,Petroprix',
 'Португалия':'Galp,Repsol,BP,Prio,Moeve,Intermarché',
 'Нидерланды':'Shell,BP,Esso,TotalEnergies,Tango,TinQ,Tamoil,Texaco,Gulf,Avia',
 'Бельгия':'TotalEnergies,Q8,Shell,Esso,Lukoil,Gabriëls,DATS 24,Octa+,Maes',
 'Литва':'Circle K,Viada,Orlen,Neste,Baltic Petroleum,Emsi',
 'Латвия':'Circle K,Virši,Neste,Viada,Gotika',
 'Эстония':'Circle K,Olerex,Alexela,Neste,Terminal',
 'Турция':'Opet,Shell,BP,Petrol Ofisi,TotalEnergies,Aytemiz,Lukoil',
 'Грузия':'SOCAR,Gulf,Rompetrol,Wissol,Lukoil,Connect',
 'Хорватия':'INA,Petrol,Tifon,Crodux,Lukoil,Shell',
 'Словения':'Petrol,OMV,MOL,Shell',
 'Болгария':'Shell,OMV,Eko,Petrol,Rompetrol,Lukoil',
};

const COL = {OKKO:['#00843d','#ffd100'],WOG:['#00a651','#fff'],UPG:['#ff6a13','#fff'],SOCAR:['#0072bc','#fff'],Shell:['#ffd500','#dd1d21'],'БРСМ-Нафта':['#e30613','#fff'],'Укрнафта':['#005bbb','#ffd500'],KLO:['#1c1c1e','#ffcc00'],BP:['#009b3a','#ffe600'],Aral:['#0063ae','#fff'],Esso:['#fff','#e2001a'],TotalEnergies:['#ed0000','#fff'],Orlen:['#e30613','#fff'],'Benzina Orlen':['#e30613','#fff'],MOL:['#00843d','#fff'],OMV:['#00205b','#fff'],'Circle K':['#ee1c25','#fff'],Eni:['#ffd200','#111'],Q8:['#003d7d','#f7a600'],Repsol:['#ff6600','#fff'],Neste:['#00a3e0','#fff'],Lukoil:['#e30613','#fff'],Petrom:['#00205b','#fff'],Rompetrol:['#e30613','#fff'],Slovnaft:['#00843d','#fff'],Jet:['#ffd200','#e30613'],Opet:['#003da5','#fff'],Galp:['#ff6600','#fff'],Petrol:['#005eb8','#fff'],INA:['#0055a4','#fff']};

const PAL = ['#5e5ce6', '#ff9f0a', '#30b0c7', '#ff375f', '#34c759', '#8e8e93', '#bf5af2', '#0a84ff', '#a2845e'];

export const DEFAULT_MY_STATIONS = ['OKKO', 'WOG', 'UPG', 'SOCAR', 'Shell', 'БРСМ-Нафта', 'Укрнафта', 'KLO'];

const abbr = (n) => {
  const w = n.replace(/[()]/g, '').split(/[\s-]+/);
  return (w.length > 1 && w[1] ? w[0][0] + w[1][0] : n.length <= 3 ? n : n.slice(0, 2)).toUpperCase();
};

/** {name, abbr, bg, fg} */
export function badge(name) {
  const c = COL[name] || [PAL[[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % PAL.length], '#fff'];
  return { name, abbr: abbr(name), bg: c[0], fg: c[1] };
}

export const FUELS = ['А-92', 'А-95', 'А-95 премиум', 'ДП', 'Газ'];
export const WASH = ['Мойка кузова', 'Комплексная', 'Химчистка салона', 'Полировка', 'Керамика', 'Мойка двигателя', 'Мойка днища', 'Чернение шин', 'Воск'];
export const TIRE_TYPES = ['Покупка шин', 'Переобувка'];
