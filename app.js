'use strict';
// Diagramdetektiven: the content of the app. core.js (stations, stars, sound, result) stays as it is.
// Five stations (drag, slide, sort, tap, reveal) and a final quiz; every round ends with a result.

// ---------- helpers ----------
const NS = 'http://www.w3.org/2000/svg';
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const sum = (a) => a.reduce((s, x) => s + x, 0);
const mean = (a) => sum(a) / a.length;
const sorted = (a) => [...a].sort((x, y) => x - y);
const median = (a) => { const b = sorted(a); const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const range = (a) => Math.max(...a) - Math.min(...a);
function modes(a) {
  const c = new Map(); for (const x of a) c.set(x, (c.get(x) || 0) + 1);
  const top = Math.max(...c.values()); if (top === 1) return [];
  return sorted([...c].filter(([, n]) => n === top).map(([v]) => v));
}
const near = (x, y) => Math.abs(x - y) < 1e-9;
// a number the Swedish way: whole numbers as they are, others with one decimal and ≈
const num = (x) => { if (near(Math.round(x), x)) return fmt(Math.round(x)); const r = Math.round(x * 10) / 10; return (near(r, x) ? '' : '≈ ') + fmt(r, 1); };
const eqn = (x) => (num(x).startsWith('≈') ? num(x) : '= ' + num(x));
const list = (a) => a.map((x) => fmt(x)).join(', ');
const modeText = (a) => { const m = modes(a); return m.length === 0 ? 'inget (alla värden är olika)' : m.length === 1 ? fmt(m[0]) : m.map((x) => fmt(x)).join(' och ') + ' (lika många)'; };
function S(tag, attrs, parent, text) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  parent?.append(e); return e;
}
const clear = (el) => { while (el.firstChild) el.firstChild.remove(); };
function svgPoint(svg, e) { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }
const OK = '✔ Rätt!'; const NO = '✘ Inte riktigt.';
const COLORS = ['#2a7f8e', '#d9622b', '#e0a526', '#7a5ba6', '#5b8c3a', '#8a6d52'];
const onColor = (k) => (k === 2 ? '#1c2a33' : '#fff'); // the yellow slice takes dark text

// show or hide the play area of a station and its result box
function playing(sec, on) { document.querySelectorAll(`#${sec} .play, #${sec} .feedback`).forEach((el) => { el.hidden = !on; }); const end = $(sec === 'extrem' ? 'ex-end' : sec === 'quiz' ? 'q-end' : sec + '-end'); if (on) end.innerHTML = ''; }

// ---------- the quiz bank: [question, right, three wrong, why] ----------
const BANK = [
  ['Data: 3, 5, 5, 6, 11. Vad är medelvärdet?', '6', '5', '5,5', '8', 'Summan delat med antalet: (3 + 5 + 5 + 6 + 11) / 5 = 30 / 5 = 6.'],
  ['Data: 2, 9, 4, 7, 3. Vad är medianen?', '4', '7', '5', '3', 'Sortera först: 2, 3, 4, 7, 9. Mittvärdet är 4.'],
  ['Data: 4, 6, 8, 10. Vad är medianen?', '7', '6', '8', '14', 'Jämnt antal värden: medianen är medelvärdet av de två mittersta, (6 + 8) / 2 = 7.'],
  ['Data: 1, 3, 3, 3, 8, 8. Vad är typvärdet?', '3', '8', '4,3', '1', 'Typvärdet är det vanligaste värdet. 3 finns tre gånger, 8 bara två.'],
  ['Data: 12, 7, 19, 4, 15. Vad är variationsbredden?', '15', '12', '19', '11', 'Variationsbredd = största − minsta = 19 − 4 = 15.'],
  ['Ett extremvärde läggs till i en datamängd. Vilket mått ändras oftast mest?', 'Medelvärdet', 'Medianen', 'Typvärdet', 'Inget av dem', 'Medelvärdet använder alla värden, så ett enda extremt värde drar iväg det. Medianen flyttar bara lite, eller inte alls.'],
  ['Fem kompisar har i genomsnitt 200 kr i veckopeng. Hur mycket har de tillsammans?', '1 000 kr', '200 kr', '40 kr', '205 kr', 'Medelvärde · antal = summa: 200 · 5 = 1 000 kr.'],
  ['Medelvärdet på fyra prov är 15 poäng. Efter ett femte prov är medelvärdet 16. Hur många poäng fick du på det femte?', '20', '16', '17', '21', 'Summan var 4 · 15 = 60. Nu är den 5 · 16 = 80. Femte provet: 80 − 60 = 20.'],
  ['Du vill visa hur temperaturen ändrats under ett år. Vilket diagram passar bäst?', 'Linjediagram', 'Cirkeldiagram', 'Spridningsdiagram', 'Bara en tabell', 'Förändring över tid visas tydligast med ett linjediagram: lutningen visar ökning och minskning.'],
  ['Du vill visa hur stor andel av klassen som har olika fritidsintressen (av 100 %). Vilket diagram passar bäst?', 'Cirkeldiagram', 'Linjediagram', 'Spridningsdiagram', 'Histogram', 'Delar av en helhet passar ett cirkeldiagram. Ett stapeldiagram fungerar också.'],
  ['Finns det ett samband mellan sömn och provresultat hos 30 elever? Vilket diagram passar bäst?', 'Spridningsdiagram', 'Cirkeldiagram', 'Linjediagram', 'Stapeldiagram', 'Varje elev blir en punkt (sömn, resultat). Bildar punkterna ett mönster finns ett samband.'],
  ['Ett stapeldiagram har en y-axel som börjar på 90. Staplarna visar 92 och 96. Vad är problemet?', 'Skillnaden ser mycket större ut än den är', 'Staplarna blir för höga', 'Det går inte att läsa av värdena', 'Inget – så ska det vara', 'Det syns bara 2 mot 6 – en tre gånger så hög stapel – fast 96 bara är cirka 4 % mer än 92.'],
  ['Varför kan ett cirkeldiagram i 3D vilseleda?', 'Bitarna längst fram ser större ut än de är', 'Procenten blir fel uträknade', 'Det får bara plats tre bitar', 'Färgerna blir otydliga', 'Lutningen och den synliga kanten gör de främre bitarna större för ögat och de bakre mindre.'],
  ['En graf visar bara de tre månader då försäljningen ökade. Vad kallas knepet?', 'Att välja ut en gynnsam period', 'Att kapa y-axeln', 'Att använda 3D', 'Att avrunda', 'Den som väljer period kan visa nästan vilken trend som helst. Fråga alltid: hur såg det ut före och efter?'],
  ['På ett företag är medianlönen 32 000 kr och medellönen 48 000 kr. Vad är troligast?', 'Några få har mycket höga löner', 'De flesta tjänar 48 000 kr', 'Ingen tjänar under 32 000 kr', 'Alla tjänar ungefär lika', 'När medelvärdet är mycket högre än medianen drar några höga värden upp medelvärdet.'],
  ['Vilket lägesmått går att använda för data som inte är tal, till exempel favoritfärg?', 'Typvärdet', 'Medelvärdet', 'Medianen', 'Variationsbredden', 'Det går inte att räkna ut ett medelvärde av färger, men den vanligaste färgen går att hitta.'],
  ['I ett cirkeldiagram är en bit 25 %. Hur stor är vinkeln?', '90°', '25°', '45°', '180°', '25 % av 360° = 0,25 · 360° = 90°.'],
  ['400 elever svarade. 15 % valde basket. Hur många är det?', '60', '15', '40', '85', '15 % av 400 = 0,15 · 400 = 60.'],
  ['Data: 5, 5, 5, 5, 5. Vad är variationsbredden?', '0', '5', '1', '25', 'Största och minsta är båda 5: 5 − 5 = 0. Ingen spridning alls.'],
  ['Två klasser har samma medelvärde på ett prov. Klass A har variationsbredden 4 och klass B 20. Vad betyder det?', 'Resultaten i B ligger mer utspridda', 'B fick bättre resultat', 'A har fler elever', 'Proven var olika svåra', 'Variationsbredden är ett spridningsmått: stor bredd betyder att resultaten ligger långt isär.'],
  ['Rubrik: "Antalet fall har fördubblats!" Det var 2 fall i fjol och 4 i år. Vad bör du tänka på?', 'Små tal ger stora procent – det är bara 2 fall fler', 'En fördubbling är alltid dramatisk', 'Rubriken måste vara påhittad', 'Det är 200 % fler fall', 'Från 2 till 4 är en ökning med 100 %, men bara 2 fall. Fråga alltid efter de verkliga talen.'],
  ['En x-axel har åren 2000, 2010, 2020, 2022, 2024 med lika långa steg. Vad kan hända?', 'Lutningen blir missvisande – samma steg betyder olika lång tid', 'Inget, årtal är årtal', 'Y-axeln blir fel', 'Linjen går inte att rita', 'Lika långa steg ska betyda lika lång tid. Annars ser förändringen de sista åren brantare ut än den är.'],
  ['Data: 7, 2, 9, 2, 5. Vad är medelvärdet?', '5', '2', '7', '4,5', '(7 + 2 + 9 + 2 + 5) / 5 = 25 / 5 = 5.'],
  ['Data: 10, 20, 30, 40, 1 000. Vilket mått beskriver ett typiskt värde bäst?', 'Medianen (30)', 'Medelvärdet (220)', 'Variationsbredden (990)', 'Summan (1 100)', 'Medianen påverkas inte av extremvärdet 1 000. Medelvärdet 220 är större än fyra av de fem värdena.'],
  ['Vad visar ett histogram?', 'Hur många värden som hamnar i olika intervall', 'Delar av en helhet', 'Samband mellan två storheter', 'Ett värde per dag', 'Ett histogram har staplar för intervall, till exempel hur många som sover 6–7 h, 7–8 h och 8–9 h.'],
  ['Ett stapeldiagram saknar siffror på y-axeln. Vad är problemet?', 'Du kan inte veta hur stora skillnaderna är', 'Det blir svårare att rita', 'Inget, staplarna räcker', 'Det blir ett cirkeldiagram', 'Utan skala vet du inte om skillnaden är 2 eller 2 000 – eller var axeln börjar.'],
];

// ---------- the stations ----------
const G = game({ id: 'diagramdetektiven', stations: [
  { id: 'lage', max: 6, start: startLage },
  { id: 'extrem', max: 6, start: startExtrem },
  { id: 'val', max: 6, start: startVal },
  { id: 'las', max: 6, start: startLas },
  { id: 'lur', max: 5, start: startLur },
  { id: 'quiz', max: 8, start: startQuiz },
] });
const { feedback, finish, choices } = G;

// a result in the station's end box, with a line that fits the score
function done(sid, endId, got, max) {
  const text = got === max ? 'rätt på första försöket – full pott!' : got >= max * 0.7 ? 'rätt på första försöket. Snyggt jobbat.' : 'rätt på första försöket. Kör igen – uppgifterna blir nya.';
  playing(sid, false); finish(sid, got, max, $(endId), text);
}

// ======================================================================
// Station 1: Lägesmåttlabbet – seven points on 0–12, drag them
// ======================================================================
const LAGE_CTX = [
  'Mål per match för ett fotbollslag (7 matcher)',
  'Timmar skärmtid i går för sju kompisar',
  'Poäng på ett glosförhör (max 12), sju elever',
  'Antal pass på gymmet under en månad, sju personer',
  'Antal sms före kl. 8 i morse, sju elever',
];
const LMAX = 12; const LX0 = 20; const LCW = 360 / (LMAX + 1); const LAXIS = 196;
const lx = (v) => LX0 + (v + 0.5) * LCW;

function lageTasks() {
  // each makes a task from the current data, or null when the data already fits
  return [
    (d) => { const T = pick([3, 4, 5, 6, 7, 8, 9].filter((t) => !near(mean(d), t))); return { text: `Ändra så att <b>medelvärdet</b> blir exakt ${T}.`, ok: (a) => near(mean(a), T),
      why: (a) => `Medelvärde = summa / antal = ${sum(a)} / 7 ${eqn(mean(a))}. För ${T} ska summan vara 7 · ${T} = ${7 * T}. ${sum(a) === 7 * T ? 'Summan stämmer – alltså är medelvärdet ' + T + '.' : 'Du behöver ' + (sum(a) < 7 * T ? 'flytta punkter totalt ' + (7 * T - sum(a)) + ' steg åt höger' : 'flytta punkter totalt ' + (sum(a) - 7 * T) + ' steg åt vänster') + '.'}` }; },
    (d) => { const T = pick([3, 4, 5, 6, 7, 8, 9].filter((t) => median(d) !== t)); return { text: `Ändra så att <b>medianen</b> blir ${T}.`, ok: (a) => median(a) === T,
      why: (a) => `Sortera: ${list(sorted(a))}. Medianen är det mittersta (det fjärde av sju) = ${fmt(median(a))}. Det fjärde värdet ska vara ${T}.` }; },
    (d) => { const T = pick([2, 3, 5, 6, 8, 9, 10].filter((t) => !(modes(d).length === 1 && modes(d)[0] === t))); return { text: `Ändra så att <b>typvärdet</b> blir ${T} – och bara ${T}.`, ok: (a) => modes(a).length === 1 && modes(a)[0] === T,
      why: (a) => `Typvärdet är det värde som finns flest gånger. Nu: ${modeText(a)}. ${T} måste finnas fler gånger än alla andra värden.` }; },
    (d) => { const R = pick([4, 5, 6, 8, 10, 12].filter((r) => range(d) !== r)); return { text: `Ändra så att <b>variationsbredden</b> blir ${R}.`, ok: (a) => range(a) === R,
      why: (a) => `Variationsbredd = största − minsta = ${Math.max(...a)} − ${Math.min(...a)} = ${range(a)}. Den ska vara ${R}.` }; },
    (d) => (mean(d) - median(d) >= 2 ? null : { text: 'Skapa ett <b>extremvärde</b>: gör medelvärdet minst 2 större än medianen.', ok: (a) => mean(a) - median(a) >= 2 - 1e-9,
      why: (a) => `Medelvärde ${num(mean(a))}, median ${fmt(median(a))}: skillnaden är ${num(mean(a) - median(a))}. Ett eller två värden långt till höger drar upp medelvärdet men flyttar knappt medianen.` }),
    (d) => (near(mean(d), median(d)) ? null : { text: 'Gör så att <b>medelvärdet och medianen blir lika</b>.', ok: (a) => near(mean(a), median(a)),
      why: (a) => `Medelvärde ${num(mean(a))}, median ${fmt(median(a))}. Tips: lägg punkterna symmetriskt runt mitten – lika långt åt vänster som åt höger.` }),
    (d) => { const T = pick([5, 6, 7]); const R = pick([4, 6, 8]); if (median(d) === T && range(d) === R) return null;
      return { text: `Två krav: <b>medianen ${T}</b> och <b>variationsbredden ${R}</b>.`, ok: (a) => median(a) === T && range(a) === R,
        why: (a) => `Nu: median ${fmt(median(a))} (sorterat: ${list(sorted(a))}) och variationsbredd ${Math.max(...a)} − ${Math.min(...a)} = ${range(a)}.` }; },
  ];
}

function startLage() {
  playing('lage', true);
  const svg = $('lage-svg'); let data = Array.from({ length: 7 }, () => rnd(2, 10)); let sel = null; let drag = null; let moved = false;
  $('lage-ctx').textContent = pick(LAGE_CTX);
  const order = shuffle(lageTasks()); const N = 6; let i = 0; let got = 0; let task = null; let missed = false; let used = 0;

  function draw() {
    clear(svg);
    S('line', { x1: 14, y1: LAXIS, x2: 386, y2: LAXIS, stroke: '#1c2a33', 'stroke-width': 2 }, svg);
    for (let v = 0; v <= LMAX; v++) { S('line', { x1: lx(v), y1: LAXIS, x2: lx(v), y2: LAXIS + 6, stroke: '#1c2a33', 'stroke-width': 1.5 }, svg); S('text', { x: lx(v), y: LAXIS + 24, 'text-anchor': 'middle', 'font-size': 15 }, svg, v); }
    // mean and median as lines, named so they do not rely on colour
    const m = mean(data); const md = median(data);
    S('line', { x1: lx(md), y1: 18, x2: lx(md), y2: LAXIS, stroke: '#2a7f8e', 'stroke-width': 2.5, 'stroke-dasharray': '2 5', 'stroke-linecap': 'round' }, svg);
    S('line', { x1: lx(m), y1: 18, x2: lx(m), y2: LAXIS, stroke: '#c4531f', 'stroke-width': 2.5, 'stroke-dasharray': '9 5' }, svg);
    const close = Math.abs(lx(m) - lx(md)) < 52;
    S('text', { x: lx(md) + (close ? (md <= m ? -4 : 4) : 0), y: 13, 'text-anchor': close && md <= m ? 'end' : close ? 'start' : 'middle', 'font-size': 13, 'font-weight': 700, fill: '#1f6a76' }, svg, 'median');
    S('text', { x: lx(m) + (close ? (m < md ? -4 : 4) : 0), y: 13, 'text-anchor': close && m < md ? 'end' : close ? 'start' : 'middle', 'font-size': 13, 'font-weight': 700, fill: '#a8441a' }, svg, 'medel');
    const stack = new Map();
    data.forEach((v, k) => { const h = stack.get(v) || 0; stack.set(v, h + 1);
      S('circle', { cx: lx(v), cy: LAXIS - 15 - h * 24, r: 11, fill: k === sel || k === drag ? '#d9622b' : '#2a7f8e', stroke: k === sel ? '#1c2a33' : '#fff', 'stroke-width': k === sel ? 3 : 2 }, svg); });
    const md2 = modes(data);
    $('lage-stats').innerHTML = `<div class="stat"><span><i class="sw" style="background:#c4531f"></i>Medelvärde</span><b>${num(m)}</b></div>`
      + `<div class="stat"><span><i class="sw" style="background:#2a7f8e"></i>Median</span><b>${fmt(md)}</b></div>`
      + `<div class="stat"><span>Typvärde</span><b>${md2.length ? md2.map((x) => fmt(x)).join(' och ') : 'inget'}</b></div>`
      + `<div class="stat"><span>Variationsbredd</span><b>${range(data)}</b></div>`
      + `<div class="sorted">Sorterat: <b>${sorted(data).map((x, k) => (k === 3 ? `[${x}]` : x)).join('  ')}</b> · summa ${sum(data)}</div>`;
  }
  const at = (e) => Math.max(0, Math.min(LMAX, Math.round((svgPoint(svg, e).x - LX0) / LCW - 0.5)));
  const topIn = (v) => { let k = -1; data.forEach((x, j) => { if (x === v) k = j; }); return k < 0 ? null : k; };
  svg.onpointerdown = (e) => {
    if (task === null) return; const v = at(e);
    if (sel !== null && data[sel] !== v) { data[sel] = v; sel = null; draw(); return; }
    const k = sel !== null ? sel : topIn(v); if (k === null) return;
    drag = k; moved = false; svg.setPointerCapture(e.pointerId); draw();
  };
  svg.onpointermove = (e) => { if (drag === null) return; const v = at(e); if (v !== data[drag]) { data[drag] = v; moved = true; sel = null; draw(); } };
  svg.onpointerup = svg.onpointercancel = () => { if (drag === null) return; if (!moved) sel = sel === drag ? null : drag; drag = null; draw(); };

  function next() {
    if (i >= N) { task = null; done('lage', 'lage-end', got, N); return; }
    task = null; while (!task && used < order.length * 3) { task = order[used % order.length](data); used++; }
    missed = false; $('lage-count').textContent = `${i + 1}/${N}`; $('lage-task').innerHTML = task.text;
    $('lage-fb').textContent = ''; $('lage-fb').className = 'feedback'; $('lage-check').hidden = false; $('lage-next').hidden = true; sel = null; draw();
  }
  $('lage-check').onclick = () => {
    if (!task) return;
    if (task.ok(data)) {
      if (!missed) got++; feedback($('lage-fb'), true, `${OK} ${task.why(data)}`);
      $('lage-check').hidden = true; $('lage-next').hidden = false; $('lage-next').textContent = i < N - 1 ? 'Nästa' : 'Se resultatet'; i++; $('lage-next').focus();
    } else { missed = true; sk('hint'); feedback($('lage-fb'), false, `${NO} Så här ser det ut nu: ${task.why(data)}`); }
  };
  $('lage-next').onclick = next;
  next();
}

// ======================================================================
// Station 2: Extremvärdet – six ordinary values and one on a slider
// ======================================================================
const EX = [
  { ctx: 'Veckopeng i en kompisgrupp', unit: 'kr', base: [100, 120, 150, 150, 200, 250], hi: 2000, step: 10, who: 'Ny kompis', the: 'den nya kompisen', typ: 'veckopeng' },
  { ctx: 'Månadslön på ett litet företag', unit: 'tusen kr', base: [26, 28, 30, 30, 32, 36], hi: 200, step: 1, who: 'Vd:n', the: 'vd:n', typ: 'lön' },
  { ctx: 'Restid till skolan', unit: 'min', base: [8, 10, 12, 12, 15, 20], hi: 120, step: 1, who: 'Ny elev', the: 'den nya eleven', typ: 'restid' },
  { ctx: 'Följare på sociala medier i en klass', unit: 'följare', base: [150, 180, 210, 240, 240, 300], hi: 5000, step: 10, who: 'Influencern', the: 'influencern', typ: 'antal följare' },
  { ctx: 'Timmar gaming per vecka', unit: 'h', base: [2, 4, 5, 5, 6, 8], hi: 60, step: 1, who: 'Ny spelare', the: 'den nya spelaren', typ: 'speltid' },
  { ctx: 'Pris på hus längs en gata', unit: 'miljoner kr', base: [3, 4, 4, 5, 5, 6], hi: 40, step: 1, who: 'Villan vid sjön', the: 'villan vid sjön', typ: 'huspris' },
];

function startExtrem() {
  playing('extrem', true);
  const svg = $('ex-svg'); const rg = $('ex-range'); const N = 6; let i = 0; let got = 0; let missed = false;
  const scen = shuffle(EX).slice(0, 3).map((s) => { const k = rnd(-1, 1) * s.step; return { ...s, base: s.base.map((x, j) => (j === 0 || j === 5 ? x + k : x)) }; });
  let sc = null; let v = 0; let task = null;
  const all = () => [...sc.base, v];
  const lo = () => Math.max(...sc.base);
  const xs = (x) => 24 + (x / sc.hi) * 352;
  function draw() {
    clear(svg); const a = all(); const m = mean(a); const md = median(a);
    S('line', { x1: 24, y1: 112, x2: 376, y2: 112, stroke: '#1c2a33', 'stroke-width': 2 }, svg);
    for (let t = 0; t <= 4; t++) { const x = (sc.hi / 4) * t; S('line', { x1: xs(x), y1: 112, x2: xs(x), y2: 118, stroke: '#1c2a33' }, svg); S('text', { x: xs(x), y: 136, 'text-anchor': t === 0 ? 'start' : t === 4 ? 'end' : 'middle', 'font-size': 14 }, svg, fmt(x)); }
    const stack = new Map();
    for (const b of sc.base) { const h = stack.get(b) || 0; stack.set(b, h + 1); S('circle', { cx: xs(b), cy: 104 - h * 9, r: 5, fill: '#2a7f8e', stroke: '#fff', 'stroke-width': 1.5 }, svg); }
    S('circle', { cx: xs(v), cy: 98, r: 10, fill: '#d9622b', stroke: '#fff', 'stroke-width': 2 }, svg);
    S('text', { x: Math.min(370, Math.max(30, xs(v))), y: 76, 'text-anchor': xs(v) > 300 ? 'end' : xs(v) < 60 ? 'start' : 'middle', 'font-size': 13, 'font-weight': 700, fill: '#a8441a' }, svg, sc.who);
    // markers above: median (dotted) and mean (dashed)
    S('line', { x1: xs(md), y1: 30, x2: xs(md), y2: 112, stroke: '#2a7f8e', 'stroke-width': 2.5, 'stroke-dasharray': '2 5', 'stroke-linecap': 'round' }, svg);
    S('line', { x1: xs(m), y1: 30, x2: xs(m), y2: 112, stroke: '#c4531f', 'stroke-width': 2.5, 'stroke-dasharray': '9 5' }, svg);
    // the outlier is never below the others, so the mean is never left of the median
    S('text', { x: Math.max(50, xs(md) - 4), y: 24, 'text-anchor': 'end', 'font-size': 13, 'font-weight': 700, fill: '#1f6a76' }, svg, 'median');
    S('text', { x: xs(m) + 4, y: 24, 'text-anchor': 'start', 'font-size': 13, 'font-weight': 700, fill: '#a8441a' }, svg, 'medel');
    $('ex-stats').innerHTML = `<div class="stat"><span><i class="sw" style="background:#c4531f"></i>Medelvärde</span><b>${num(m)} ${sc.unit}</b></div>`
      + `<div class="stat"><span><i class="sw" style="background:#2a7f8e"></i>Median</span><b>${fmt(md)} ${sc.unit}</b></div>`
      + `<div class="stat"><span>${sc.who}</span><b>${fmt(v)} ${sc.unit}</b></div>`
      + `<div class="stat"><span>Variationsbredd</span><b>${fmt(range(a))} ${sc.unit}</b></div>`;
  }
  const setV = (x) => { v = Math.max(lo(), Math.min(sc.hi, Math.round(x / sc.step) * sc.step)); rg.value = v; draw(); };
  rg.oninput = () => setV(Number(rg.value));
  $('ex-minus').onclick = () => setV(v - sc.step); $('ex-plus').onclick = () => setV(v + sc.step);
  const slider = (on) => { $('ex-slide').hidden = !on; $('ex-check').hidden = !on; };

  function sliderTask() {
    sc = scen[i / 2]; v = lo(); rg.min = lo(); rg.max = sc.hi; rg.step = sc.step; rg.value = v; $('ex-ctx').textContent = `${sc.ctx} (${sc.unit})`;
    // a target the slider can reach: the mean for an outlier somewhere in the upper part
    const target = Math.round(mean([...sc.base, Math.round((lo() + (sc.hi - lo()) * (0.35 + Math.random() * 0.5)) / sc.step) * sc.step]));
    const tol = Math.max(1, Math.round(sc.step / 2 + sc.hi / 400));
    task = { text: `Dra reglaget: vilket värde ska <b>${sc.the}</b> ha för att <b>medelvärdet</b> ska bli ${fmt(target)} ${sc.unit}? (± ${tol})`,
      ok: () => Math.abs(mean(all()) - target) <= tol,
      why: () => `Medelvärdet är nu ${num(mean(all()))} ${sc.unit}. Summan ska vara 7 · ${fmt(target)} = ${fmt(7 * target)}. De sex andra har tillsammans ${fmt(sum(sc.base))}, så ${sc.the} behöver ungefär ${fmt(7 * target)} − ${fmt(sum(sc.base))} = ${fmt(7 * target - sum(sc.base))} ${sc.unit}.` };
    $('ex-task').innerHTML = task.text; $('ex-choices').innerHTML = ''; slider(true); draw();
  }
  function questionTask() {
    const a = all(); const m = mean(a); const md = median(a); const r = range(a);
    const Q = [
      () => [`Medianen var ${fmt(md)} ${sc.unit} innan du drog. Vad hände med medianen när ${sc.the} fick ett högre värde?`, 'Den ändrades inte', 'Den ökade lika mycket som medelvärdet', 'Den ökade lite', 'Den minskade',
        `Medianen är det mittersta av de sju sorterade värdena. ${sc.who} ligger sist i ordningen hur högt värdet än blir, så det mittersta är fortfarande ${fmt(md)}.`],
      () => [`Vilket mått beskriver bäst en typisk ${sc.typ} i gruppen nu?`, `Medianen (${fmt(md)} ${sc.unit})`, `Medelvärdet (${num(m)} ${sc.unit})`, `Variationsbredden (${fmt(r)} ${sc.unit})`, `Det största värdet (${fmt(v)} ${sc.unit})`,
        `Sex av sju ligger mellan ${fmt(Math.min(...sc.base))} och ${fmt(lo())}. Medelvärdet dras upp av ett enda värde, medianen gör det inte.`],
      () => [`Vad är variationsbredden nu?`, `${fmt(r)} ${sc.unit}`, `${fmt(lo() - Math.min(...sc.base))} ${sc.unit}`, `${fmt(v)} ${sc.unit}`, `${fmt(Math.round(m) - md)} ${sc.unit}`,
        `Variationsbredd = största − minsta = ${fmt(v)} − ${fmt(Math.min(...sc.base))} = ${fmt(r)} ${sc.unit}. Ett extremvärde gör den stor.`],
      () => [`Medelvärdet är ${num(m)} och medianen ${fmt(md)}. Vad säger det om gruppen?`, 'Ett eller några få höga värden drar upp medelvärdet', 'De flesta har mer än medelvärdet', 'Hälften har mer än medelvärdet', 'Det har blivit fel i uträkningen',
        `Medianen visar mitten av gruppen. Medelvärdet dras upp av det höga värdet för ${sc.the}. När medelvärdet är mycket större än medianen finns det ett eller några höga extremvärden.`],
    ];
    const used = startExtrem.used || []; const pool = Q.map((_, k) => k).filter((k) => !used.includes(k));
    const k = pick(pool.length ? pool : [0, 1, 2, 3]); startExtrem.used = [...used, k];
    const [q, ...rest] = Q[k](); const why = rest.pop();
    task = null; $('ex-task').innerHTML = q; slider(false);
    choices($('ex-choices'), rest, (first) => { if (first && !missed) got++; feedback($('ex-fb'), true, `${OK} ${why}`); showNext(); },
      () => { missed = true; feedback($('ex-fb'), false, `${NO} ${why} Prova igen.`); });
  }
  function showNext() { $('ex-check').hidden = true; $('ex-next').hidden = false; $('ex-next').textContent = i < N - 1 ? 'Nästa' : 'Se resultatet'; i++; }
  function next() {
    if (i >= N) { done('extrem', 'ex-end', got, N); return; }
    missed = false; $('ex-count').textContent = `${i + 1}/${N}`; $('ex-fb').textContent = ''; $('ex-fb').className = 'feedback'; $('ex-next').hidden = true;
    if (i % 2 === 0) sliderTask(); else questionTask();
  }
  $('ex-check').onclick = () => {
    if (!task) return;
    if (task.ok()) { if (!missed) got++; feedback($('ex-fb'), true, `${OK} Medelvärdet är ${num(mean(all()))} ${sc.unit}. Se hur långt ${sc.the} fick dra – medianen stod still.`); task = null; showNext(); }
    else { missed = true; sk('hint'); feedback($('ex-fb'), false, `${NO} ${task.why()}`); }
  };
  $('ex-next').onclick = next;
  startExtrem.used = []; next();
}

// ======================================================================
// Station 3: Rätt diagram – sort situations into four diagram types
// ======================================================================
const TYPES = {
  stapel: { name: 'Stapeldiagram', when: 'jämföra olika kategorier med varandra' },
  linje: { name: 'Linjediagram', when: 'visa hur något förändras över tid' },
  cirkel: { name: 'Cirkeldiagram', when: 'visa delar av en helhet (100 %)' },
  punkt: { name: 'Spridningsdiagram', when: 'se om två mätvärden hänger ihop' },
};
const SITU = [
  ['Antal elever i varje klass på skolan', 'stapel', 'Klasserna är kategorier som jämförs: en stapel per klass.'],
  ['Hur många mål fem olika spelare gjorde i år', 'stapel', 'Fem spelare att jämföra – en stapel per spelare.'],
  ['Medeltemperaturen i juli i sex europeiska städer', 'stapel', 'Städerna är kategorier. Det är ingen tidsföljd, så en linje mellan dem betyder ingenting.'],
  ['Antal sålda biljetter till fyra olika filmer', 'stapel', 'Fyra filmer jämförs med varandra: staplar.'],
  ['Hur många röster varje sport fick när klassen röstade', 'stapel', 'Antal röster per sport – kategorier att jämföra. (Andelar i procent hade kunnat bli en cirkel.)'],
  ['Antal invånare i Sveriges fem största städer', 'stapel', 'Fem städer jämförs: en stapel för varje.'],
  ['Din längd varje år från 7 till 14 år', 'linje', 'Samma sak mätt år efter år – en linje visar hur du har vuxit.'],
  ['Temperaturen ute varje timme under ett dygn', 'linje', 'Timme efter timme är en tidsföljd: linjen visar när det blir varmare och kallare.'],
  ['Antal följare på ett konto, vecka för vecka', 'linje', 'Förändring vecka för vecka – lutningen visar hur snabbt kontot växer.'],
  ['Bensinpriset varje månad i två år', 'linje', 'Ett pris över tid: linjediagram.'],
  ['Antal besökare i simhallen varje dag i augusti', 'linje', 'Dag för dag är en tidsföljd. En linje visar toppar och dalar under månaden.'],
  ['Sveriges befolkning varje år sedan 1950', 'linje', 'Ett värde per år över lång tid – en linje visar trenden.'],
  ['Hur ditt dygn fördelar sig: sömn, skola, fritid och mat', 'cirkel', 'Dygnets 24 timmar är helheten. Varje del blir en bit.'],
  ['Hur stor andel av klassen som går, cyklar eller åker buss', 'cirkel', 'Andelar av hela klassen – delar av en helhet.'],
  ['Vad en månadsbudget går till, i procent', 'cirkel', 'Hela budgeten är 100 %. Bitarna visar hur stor del varje post tar.'],
  ['Andelen röster som varje parti fick i ett skolval', 'cirkel', 'Alla röster är helheten och varje parti en andel av den.'],
  ['Vad priset på en hamburgare går till: kött, bröd, lön och hyra', 'cirkel', 'Hela priset är helheten, uppdelat i delar.'],
  ['Hur stor del av jordens yta som är hav och hur stor som är land', 'cirkel', 'Två delar av samma helhet – jordens hela yta.'],
  ['Antal timmar plugg och provresultat för 30 elever', 'punkt', 'Två mätvärden för varje elev. Varje elev blir en punkt – syns ett mönster?'],
  ['Längd och skostorlek för alla i klassen', 'punkt', 'Två mått per person. Punkterna visar om långa ofta har större fötter.'],
  ['Temperatur och antal sålda glassar, dag för dag en sommar', 'punkt', 'Frågan är om två saker hänger ihop: varje dag blir en punkt (temperatur, glassar).'],
  ['Skärmtid och sömn för 50 elever', 'punkt', 'Två mätvärden per elev – ett spridningsdiagram visar om mer skärmtid hänger ihop med mindre sömn.'],
  ['Ålder och reaktionstid för 40 personer', 'punkt', 'Två mätvärden per person: punkterna visar sambandet.'],
  ['Bilars vikt och bensinförbrukning', 'punkt', 'Två mätvärden per bil – syns ett samband mellan vikt och förbrukning?'],
];
const binIcon = {
  stapel: '<svg viewBox="0 0 48 36" aria-hidden="true"><rect x="4" y="18" width="9" height="16" fill="#2a7f8e"/><rect x="17" y="6" width="9" height="28" fill="#2a7f8e"/><rect x="30" y="12" width="9" height="22" fill="#2a7f8e"/></svg>',
  linje: '<svg viewBox="0 0 48 36" aria-hidden="true"><polyline points="3,30 14,20 24,24 34,10 45,6" fill="none" stroke="#2a7f8e" stroke-width="3.5" stroke-linejoin="round"/></svg>',
  cirkel: '<svg viewBox="0 0 48 36" aria-hidden="true"><circle cx="24" cy="18" r="16" fill="#e0a526"/><path d="M24 18V2a16 16 0 0 1 15.2 21z" fill="#2a7f8e"/><path d="M24 18l15.2 5A16 16 0 0 1 14 30.5z" fill="#d9622b"/></svg>',
  punkt: '<svg viewBox="0 0 48 36" aria-hidden="true"><g fill="#2a7f8e"><circle cx="8" cy="29" r="3"/><circle cx="14" cy="25" r="3"/><circle cx="20" cy="22" r="3"/><circle cx="25" cy="24" r="3"/><circle cx="30" cy="15" r="3"/><circle cx="36" cy="13" r="3"/><circle cx="42" cy="7" r="3"/></g></svg>',
};

function startVal() {
  playing('val', true);
  const byType = Object.keys(TYPES).map((t) => shuffle(SITU.filter((s) => s[1] === t)));
  const first = byType.map((l) => l.pop()); const rest = shuffle(byType.flat()).slice(0, 2);
  const cards = shuffle([...first, ...rest]); const N = cards.length; let i = 0; let got = 0; let missed = false; let locked = false;
  const bins = $('val-bins'); const card = $('val-card');
  bins.innerHTML = Object.entries(TYPES).map(([k, t]) => `<button class="bin" type="button" data-t="${k}" aria-label="${t.name}">${binIcon[k]}<b>${t.name}</b></button>`).join('');
  function show() {
    const [text] = cards[i]; missed = false; locked = false; card.textContent = text; card.style.transform = ''; card.hidden = false;
    $('val-count').textContent = `${i + 1}/${N}`; $('val-fb').textContent = ''; $('val-fb').className = 'feedback'; $('val-next').hidden = true;
    bins.querySelectorAll('.bin').forEach((b) => { b.className = 'bin'; });
  }
  function drop(t) {
    if (locked) return; const [, right, why] = cards[i]; const b = bins.querySelector(`[data-t="${t}"]`);
    card.classList.add('back'); card.style.transform = ''; setTimeout(() => card.classList.remove('back'), 260);
    if (t === right) {
      locked = true; if (!missed) got++; b.className = 'bin right';
      feedback($('val-fb'), true, `${OK} ${TYPES[right].name}: ${why}`);
      $('val-next').hidden = false; $('val-next').textContent = i < N - 1 ? 'Nästa' : 'Se resultatet';
    } else {
      missed = true; sk('hint'); b.className = 'bin wrong';
      feedback($('val-fb'), false, `${NO} Ett ${TYPES[t].name.toLowerCase()} används för att ${TYPES[t].when}. Läs kortet igen: vad är det som ska visas?`);
    }
  }
  bins.onclick = (e) => { const b = e.target.closest('.bin'); if (b) drop(b.dataset.t); };
  // drag the card with a finger or a mouse; a drop on a bin counts
  let start = null;
  const binAt = (e) => { card.style.visibility = 'hidden'; const el = document.elementFromPoint(e.clientX, e.clientY); card.style.visibility = ''; return el?.closest?.('.bin'); };
  card.onpointerdown = (e) => { if (locked) return; start = { x: e.clientX, y: e.clientY }; card.setPointerCapture(e.pointerId); card.classList.add('lift'); };
  card.onpointermove = (e) => {
    if (!start) return; card.style.transform = `translate(${e.clientX - start.x}px, ${e.clientY - start.y}px) rotate(${Math.max(-6, Math.min(6, (e.clientX - start.x) / 30))}deg)`;
    const over = binAt(e); bins.querySelectorAll('.bin').forEach((b) => b.classList.toggle('hot', b === over));
  };
  card.onpointerup = card.onpointercancel = (e) => {
    if (!start) return; start = null; card.classList.remove('lift'); bins.querySelectorAll('.bin').forEach((b) => b.classList.remove('hot'));
    const over = e.type === 'pointerup' ? binAt(e) : null;
    if (over) drop(over.dataset.t); else { card.classList.add('back'); card.style.transform = ''; setTimeout(() => card.classList.remove('back'), 260); }
  };
  $('val-next').onclick = () => { i++; if (i < N) show(); else done('val', 'val-end', got, N); };
  show();
}

// ======================================================================
// Charts (SVG, 400 × 262): bars, lines and pies
// ======================================================================
const PL = 42, PR = 396, PT = 28, PB = 222;
function axes(svg, { yMin, yMax, yStep, labelStep, unit }) {
  const y = (v) => PB - ((v - yMin) / (yMax - yMin)) * (PB - PT);
  for (let v = yMin; v <= yMax + 1e-9; v += yStep) {
    const major = Math.abs(((v - yMin) / (labelStep || yStep)) - Math.round((v - yMin) / (labelStep || yStep))) < 1e-6;
    S('line', { x1: PL, y1: y(v), x2: PR, y2: y(v), stroke: major ? '#c9cfd2' : '#e3e6e8', 'stroke-width': 1 }, svg);
    if (major) S('text', { x: PL - 7, y: y(v) + 5, 'text-anchor': 'end', 'font-size': 14 }, svg, fmt(v));
  }
  S('line', { x1: PL, y1: PT - 4, x2: PL, y2: PB, stroke: '#1c2a33', 'stroke-width': 2 }, svg);
  S('line', { x1: PL, y1: PB, x2: PR, y2: PB, stroke: '#1c2a33', 'stroke-width': 2 }, svg);
  if (unit) S('text', { x: PL + 6, y: 14, 'font-size': 13, fill: '#5d6b73' }, svg, unit);
  return y;
}
function barChart(svg, { labels, values, yMin = 0, yMax, yStep, labelStep, unit, colors }) {
  clear(svg); const y = axes(svg, { yMin, yMax, yStep, labelStep, unit }); const n = labels.length; const cw = (PR - PL) / n; const cols = [];
  labels.forEach((l, k) => {
    const x = PL + k * cw; const bw = cw * 0.62; const top = y(Math.max(yMin, values[k]));
    S('rect', { x: x + (cw - bw) / 2, y: top, width: bw, height: PB - top, fill: colors?.[k] || '#2a7f8e', rx: 3 }, svg);
    S('text', { x: x + cw / 2, y: PB + 22, 'text-anchor': 'middle', 'font-size': n > 6 ? 13 : 14 }, svg, l);
    cols.push({ x, w: cw });
  });
  return cols;
}
function lineChart(svg, { labels, values, yMin, yMax, yStep, labelStep, unit, every = 1 }) {
  clear(svg); const y = axes(svg, { yMin, yMax, yStep, labelStep, unit }); const n = labels.length; const cw = (PR - PL) / n; const cols = [];
  const pts = values.map((v, k) => [PL + (k + 0.5) * cw, y(v)]);
  S('polyline', { points: pts.map((p) => p.join(',')).join(' '), fill: 'none', stroke: '#2a7f8e', 'stroke-width': 3, 'stroke-linejoin': 'round' }, svg);
  pts.forEach(([px, py], k) => {
    if (n <= 12) S('circle', { cx: px, cy: py, r: 4.5, fill: '#2a7f8e', stroke: '#fff', 'stroke-width': 1.5 }, svg);
    if (k % every === 0) S('text', { x: px, y: PB + 22, 'text-anchor': 'middle', 'font-size': 14 }, svg, labels[k]);
    cols.push({ x: PL + k * cw, w: cw, px, py });
  });
  return cols;
}
function pieFlat(svg, parts, showPct = true) {
  clear(svg); const cx = 200, cy = 128, r = 112; let a = -Math.PI / 2;
  parts.forEach((p, k) => {
    const a2 = a + (p.v / 100) * 2 * Math.PI; const big = a2 - a > Math.PI ? 1 : 0;
    S('path', { d: `M${cx},${cy} L${cx + r * Math.cos(a)},${cy + r * Math.sin(a)} A${r},${r} 0 ${big} 1 ${cx + r * Math.cos(a2)},${cy + r * Math.sin(a2)} Z`, fill: COLORS[k], stroke: '#fff', 'stroke-width': 2 }, svg);
    const m = (a + a2) / 2; const tx = cx + r * 0.62 * Math.cos(m); const ty = cy + r * 0.62 * Math.sin(m);
    S('text', { x: tx, y: ty - (showPct ? 2 : -5), 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700, fill: onColor(k) }, svg, p.name);
    if (showPct) S('text', { x: tx, y: ty + 16, 'text-anchor': 'middle', 'font-size': 15, fill: onColor(k) }, svg, `${p.v} %`);
    a = a2;
  });
}
// a tilted pie with perspective and a visible edge: the front slices look bigger than they are
function pie3d(svg, parts, front) {
  clear(svg); const cx = 200, cy = 112, rx = 150, ry = 70, depth = 34, k = 0.28;
  const P = (ang, dy = 0) => { const u = Math.cos(ang), w = Math.sin(ang); const s = 1 + k * w; return [cx + rx * u * s, cy + ry * w * (1 + k * 0.6 * w) + dy]; };
  // the front slice is centred on the angle pointing at the viewer (π/2)
  let off = 0; for (let j = 0; j < front; j++) off += parts[j].v; off += parts[front].v / 2;
  let a = Math.PI / 2 - (off / 100) * 2 * Math.PI; const sl = [];
  parts.forEach((p) => { const a2 = a + (p.v / 100) * 2 * Math.PI; sl.push([a, a2]); a = a2; });
  const arc = (a1, a2, dy = 0) => { const pts = []; const n = Math.max(2, Math.ceil((a2 - a1) / 0.05)); for (let j = 0; j <= n; j++) pts.push(P(a1 + ((a2 - a1) * j) / n, dy)); return pts; };
  const shade = (hex) => { const n = parseInt(hex.slice(1), 16); const f = (c) => Math.round(c * 0.72); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
  // edges of the slices that face the viewer (sin > 0)
  sl.forEach(([a1, a2], j) => {
    for (let t = 0; t < 3; t++) {
      const lo = Math.max(a1, t * 2 * Math.PI), hi = Math.min(a2, t * 2 * Math.PI + Math.PI); // the front half in each turn
      const lo2 = Math.max(a1, (t - 1) * 2 * Math.PI), hi2 = Math.min(a2, (t - 1) * 2 * Math.PI + Math.PI);
      for (const [p, q] of [[lo, hi], [lo2, hi2]]) if (q > p) { const top = arc(p, q); const bot = arc(p, q, depth).reverse();
        S('path', { d: 'M' + [...top, ...bot].map((pt) => pt.join(',')).join(' L') + ' Z', fill: shade(COLORS[j]), stroke: '#fff', 'stroke-width': 1 }, svg); }
    }
  });
  sl.forEach(([a1, a2], j) => {
    const pts = arc(a1, a2); S('path', { d: `M${cx},${cy} L` + pts.map((pt) => pt.join(',')).join(' L') + ' Z', fill: COLORS[j], stroke: '#fff', 'stroke-width': 2 }, svg);
    const [tx, ty] = P((a1 + a2) / 2); S('text', { x: cx + (tx - cx) * 0.6, y: cy + (ty - cy) * 0.6 + 5, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700, fill: onColor(j) }, svg, parts[j].name);
  });
}
// transparent columns on top of a chart, to tap
function tapCols(svg, cols, onTap) {
  const marks = [];
  cols.forEach((c, k) => { const r = S('rect', { x: c.x, y: PT - 6, width: c.w, height: PB - PT + 40, fill: 'transparent', 'data-k': k, style: 'cursor:pointer' }, svg); marks.push(r); });
  svg.onclick = (e) => { const k = e.target.getAttribute?.('data-k'); if (k != null) onTap(Number(k), marks[Number(k)]); };
  return marks;
}
function markCol(svg, c, ok) {
  S('rect', { x: c.x + 2, y: PT - 6, width: c.w - 4, height: PB - PT + 6, fill: ok ? '#1f8a6f22' : '#c0502a1f', stroke: ok ? '#1f8a6f' : '#c0502a', 'stroke-width': 2, rx: 6, 'pointer-events': 'none' }, svg);
  S('text', { x: c.x + c.w / 2, y: PT + 12, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 800, fill: ok ? '#1f8a6f' : '#c0502a', 'pointer-events': 'none' }, svg, ok ? '✔' : '✘');
}

// ======================================================================
// Station 4: Läs diagrammet
// ======================================================================
const BARS = [
  { ctx: 'Sålda biljetter till skolans disco', unit: 'st', labels: ['Mån', 'Tis', 'Ons', 'Tor', 'Fre'], what: 'biljetter', when: 'dag' },
  { ctx: 'Lånade böcker i skolbiblioteket', unit: 'st', labels: ['Mån', 'Tis', 'Ons', 'Tor', 'Fre'], what: 'böcker', when: 'dag' },
  { ctx: 'Mål under säsongen', unit: 'mål', labels: ['Alva', 'Noah', 'Elsa', 'Liam', 'Maja', 'Omar'], what: 'mål', when: 'spelare' },
  { ctx: 'Elever som valde varje språk', unit: 'elever', labels: ['Spanska', 'Tyska', 'Franska', 'Kinesiska'], what: 'elever', when: 'språk' },
  { ctx: 'Minuter skärmtid i går', unit: 'min', labels: ['Ali', 'Bea', 'Cleo', 'Dan', 'Eli', 'Fia'], what: 'minuter', when: 'person' },
];
const LINES = [
  { ctx: 'Besökare på en webbplats', unit: 'tusental', labels: ['Jan', 'Feb', 'Mar', 'Apr', 'Maj', 'Jun', 'Jul'], what: 'besökare (tusental)', min: 10, max: 60 },
  { ctx: 'Följare på ett nytt konto', unit: 'hundratal', labels: ['v. 1', 'v. 2', 'v. 3', 'v. 4', 'v. 5', 'v. 6', 'v. 7'], what: 'följare (hundratal)', min: 5, max: 50 },
  { ctx: 'Sålda glassar i en kiosk', unit: 'st', labels: ['Apr', 'Maj', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt'], what: 'glassar', min: 20, max: 90 },
];
const PIES = [
  { ctx: 'Så tar sig eleverna till skolan', names: ['Cykel', 'Buss', 'Gå', 'Bil'], who: 'elever' },
  { ctx: 'Favoritapp i årskurs 8', names: ['Video', 'Chatt', 'Spel', 'Musik'], who: 'elever' },
  { ctx: 'Vad klassens pengar till klassresan kom från', names: ['Kakor', 'Lotter', 'Disco', 'Gåva'], who: 'kronor (hundratal)' },
];
const uniqueArgMax = (a) => { const m = Math.max(...a); return a.filter((x) => x === m).length === 1 ? a.indexOf(m) : -1; };
const uniqueArgMin = (a) => { const m = Math.min(...a); return a.filter((x) => x === m).length === 1 ? a.indexOf(m) : -1; };
function barData(n) { let v; do v = Array.from({ length: n }, () => rnd(1, 11) * 5); while (uniqueArgMax(v) < 0 || uniqueArgMin(v) < 0); return v; }
function lineData(c) { let v; do { v = [rnd(c.min / 5, (c.min + c.max) / 10) * 5]; for (let k = 1; k < 7; k++) v.push(Math.max(c.min, Math.min(c.max, v[k - 1] + rnd(-3, 4) * 5))); }
  while (uniqueArgMax(v.slice(1).map((x, k) => x - v[k])) < 0 || Math.max(...v.slice(1).map((x, k) => x - v[k])) <= 0 || uniqueArgMin(v.slice(1).map((x, k) => x - v[k])) < 0 || Math.min(...v.slice(1).map((x, k) => x - v[k])) >= 0); return v; }
function pieData() { const a = rnd(6, 9), b = rnd(3, 6), c = rnd(2, 4); const d = 20 - a - b - c; return d >= 1 ? shuffle([a, b, c, d]).map((x) => x * 5) : pieData(); }
const numChoices = (right, wrongs, unit = '') => { const w = [...new Set(wrongs.filter((x) => x !== right && x >= 0))].slice(0, 3); while (w.length < 3) { const x = right + rnd(1, 6) * 5 * pick([1, -1]); if (x >= 0 && x !== right && !w.includes(x)) w.push(x); } return [right, ...w].map((x) => `${fmt(x)}${unit ? ' ' + unit : ''}`); };

const LAS = [
  // bars: tap the biggest or smallest
  () => { const c = pick(BARS); const v = barData(c.labels.length); const big = Math.random() < 0.6; const k = big ? uniqueArgMax(v) : uniqueArgMin(v);
    return { c, kind: 'bar', v, tap: k, q: `Tryck på den ${c.when} som har <b>${big ? 'flest' : 'minst'}</b> ${c.what}.`,
      why: `Jämför staplarnas höjd: ${c.labels.map((l, j) => `${l} ${v[j]}`).join(', ')}. ${big ? 'Högst' : 'Lägst'} är ${c.labels[k]} med ${v[k]}.` }; },
  // bars: a difference
  () => { const c = pick(BARS); const v = barData(c.labels.length); let a, b; do { a = rnd(0, v.length - 1); b = rnd(0, v.length - 1); } while (a === b || v[a] === v[b]); if (v[a] < v[b]) [a, b] = [b, a];
    const d = v[a] - v[b]; return { c, kind: 'bar', v, q: `Hur många fler ${c.what} har <b>${c.labels[a]}</b> än <b>${c.labels[b]}</b>?`, answers: numChoices(d, [v[a], v[b], d + 5, d - 5, v[a] + v[b]]),
      why: `Läs av: ${c.labels[a]} har ${v[a]} och ${c.labels[b]} har ${v[b]}. Skillnaden är ${v[a]} − ${v[b]} = ${d}.` }; },
  // bars: the total and the mean
  () => { const c = pick(BARS.filter((b) => b.labels.length <= 5)); const v = barData(c.labels.length); const t = sum(v);
    if (Math.random() < 0.5) return { c, kind: 'bar', v, q: `Hur många ${c.what} är det <b>totalt</b>?`, answers: numChoices(t, [t - 10, t + 10, Math.max(...v) * v.length, t - 5]), why: `Läs av varje stapel och addera: ${v.join(' + ')} = ${t}.` };
    const m = t / v.length; return Number.isInteger(m) ? { c, kind: 'bar', v, q: `Vad är <b>medelvärdet</b> per ${c.when}?`, answers: numChoices(m, [median(v), m + 5, m - 5, Math.max(...v) - Math.min(...v)]), why: `Summa / antal = (${v.join(' + ')}) / ${v.length} = ${t} / ${v.length} = ${fmt(m)}.` }
      : { c, kind: 'bar', v, q: `Hur många ${c.what} är det <b>totalt</b>?`, answers: numChoices(t, [t - 10, t + 10, t + 5, t - 5]), why: `Läs av varje stapel och addera: ${v.join(' + ')} = ${t}.` }; },
  // lines: tap the biggest rise or fall
  () => { const c = pick(LINES); const v = lineData(c); const ch = v.slice(1).map((x, k) => x - v[k]); const up = Math.random() < 0.6; const k = (up ? uniqueArgMax(ch) : uniqueArgMin(ch)) + 1;
    return { c, kind: 'line', v, tap: k, q: `Tryck på den punkt där det ${up ? '<b>ökade</b>' : '<b>minskade</b>'} mest jämfört med punkten innan.`,
      why: `${up ? 'Störst ökning' : 'Störst minskning'} är där linjen lutar brantast ${up ? 'uppåt' : 'nedåt'}. Förändringarna: ${ch.map((d, j) => `${c.labels[j + 1]} ${d > 0 ? '+' : ''}${d}`).join(', ')}. Svaret är ${c.labels[k]} (${ch[k - 1] > 0 ? '+' : ''}${ch[k - 1]}).` }; },
  // lines: read a value
  () => { const c = pick(LINES); const v = lineData(c); const k = rnd(0, 6); return { c, kind: 'line', v, q: `Hur många ${c.what} var det i <b>${c.labels[k]}</b>?`, answers: numChoices(v[k], [v[k] + 5, v[k] - 5, v[k] + 10, v[(k + 1) % 7]]),
    why: `Gå upp från ${c.labels[k]} till punkten och sedan vågrätt till y-axeln: ${v[k]}. Varje rutlinje är 5.` }; },
  // lines: the change between two points
  () => { const c = pick(LINES); const v = lineData(c); let a = rnd(0, 3); let b = rnd(a + 2, 6); for (let n = 0; v[a] === v[b] && n < 20; n++) { a = rnd(0, 3); b = rnd(a + 2, 6); } if (v[a] === v[b]) { a = 0; b = v.findIndex((x) => x !== v[0]); } const d = v[b] - v[a];
    return { c, kind: 'line', v, q: `Hur mycket ändrades det från <b>${c.labels[a]}</b> till <b>${c.labels[b]}</b>?`, answers: numChoices(Math.abs(d), [v[b], v[a], Math.abs(d) + 5, Math.abs(d) + 10]).map((x, j) => (j === 0 ? (d > 0 ? 'Ökade ' : 'Minskade ') + x : (Math.random() < 0.5 ? 'Ökade ' : 'Minskade ') + x)),
      why: `${c.labels[a]}: ${v[a]}, ${c.labels[b]}: ${v[b]}. ${v[b]} − ${v[a]} = ${d}, alltså ${d > 0 ? 'en ökning' : 'en minskning'} med ${Math.abs(d)}.` }; },
  // pies: from a share to a number
  () => { const c = pick(PIES); const p = pieData(); const parts = c.names.map((n, j) => ({ name: n, v: p[j] })); const N = pick([200, 300, 400, 500, 600]); const j = rnd(0, 3); const r = (N * p[j]) / 100;
    return { c: { ...c, ctx: `${c.ctx} (${fmt(N)} ${c.who} totalt)` }, kind: 'pie', parts, q: `Hur många ${c.who} hör till <b>${c.names[j]}</b>?`, answers: numChoices(r, [p[j], N - r, r * 2, r + N / 10]),
      why: `${p[j]} % av ${fmt(N)} = ${fmt(p[j] / 100, 2)} · ${fmt(N)} = ${fmt(r)}.` }; },
];

function startLas() {
  playing('las', true);
  const N = 6; const order = shuffle([0, 1, 2, 3, 4, 5, 6]).slice(0, N); let i = 0; let got = 0; let missed = false;
  const svg = $('las-svg');
  function show() {
    const t = LAS[order[i]](); missed = false;
    $('las-count').textContent = `${i + 1}/${N}`; $('las-task').innerHTML = t.q; $('las-ctx').textContent = t.c.ctx;
    $('las-fb').textContent = ''; $('las-fb').className = 'feedback'; $('las-next').hidden = true; $('las-choices').innerHTML = ''; svg.onclick = null;
    let cols = [];
    if (t.kind === 'bar') cols = barChart(svg, { labels: t.c.labels, values: t.v, yMin: 0, yMax: 60, yStep: 5, labelStep: 10, unit: t.c.unit });
    if (t.kind === 'line') cols = lineChart(svg, { labels: t.c.labels, values: t.v, yMin: Math.floor(t.c.min / 10) * 10 - 10 < 0 ? 0 : Math.floor(t.c.min / 10) * 10 - 10, yMax: Math.ceil(t.c.max / 10) * 10, yStep: 5, labelStep: 10, unit: t.c.unit });
    if (t.kind === 'pie') pieFlat(svg, t.parts, true);
    const win = () => { if (!missed) got++; feedback($('las-fb'), true, `${OK} ${t.why}`); $('las-next').hidden = false; $('las-next').textContent = i < N - 1 ? 'Nästa' : 'Se resultatet'; };
    if (t.tap != null) {
      let over = false;
      tapCols(svg, cols, (k) => { if (over) return; if (k === t.tap) { over = true; markCol(svg, cols[k], true); win(); } else { missed = true; sk('hint'); markCol(svg, cols[k], false); feedback($('las-fb'), false, `${NO} ${t.why} Tryck på rätt.`); } });
    } else {
      choices($('las-choices'), t.answers, () => win(), () => { missed = true; feedback($('las-fb'), false, `${NO} ${t.why} Välj rätt svar.`); });
    }
  }
  $('las-next').onclick = () => { i++; if (i < N) show(); else done('las', 'las-end', got, N); };
  show();
}

// ======================================================================
// Station 5: Lurade diagram – cut axis, 3D pie, chosen period, and honest ones
// ======================================================================
const TRICKS = { axis: 'Y-axeln börjar inte på 0', pie: '3D-lutningen gör bitarna längst fram större', period: 'Bara en kort, utvald period visas', none: 'Inget knep – diagrammet är ärligt' };
const AX_CTX = [
  { ctx: 'Sålda biljetter', a: 'I fjol', b: 'I år', unit: 'st', base: [400, 600], head: 'Rekordsuccé – försäljningen har rusat!' },
  { ctx: 'Nöjda kunder (av 1 000 tillfrågade)', a: 'Bolag A', b: 'Bolag B', unit: 'st', base: [780, 860], head: 'Bolag B krossar konkurrenten!' },
  { ctx: 'Elever som äter skollunch varje dag', a: 'Förra året', b: 'I år', unit: 'st', base: [300, 420], head: 'Skollunchen har blivit en hit!' },
  { ctx: 'Poäng i ett skolval', a: 'Lista 1', b: 'Lista 2', unit: 'röster', base: [200, 260], head: 'Jordskredsseger för Lista 2!' },
];
const PIE_CTX = [
  { ctx: 'Klassens favoritlunch', names: ['Pasta', 'Tacos', 'Soppa', 'Fisk'], head: 'Tacos är klassens klara favorit!' },
  { ctx: 'Hur eleverna tar sig till skolan', names: ['Cykel', 'Buss', 'Gå', 'Bil'], head: 'Bussen är nu vanligast!' },
  { ctx: 'Röster i omröstningen om klassresa', names: ['Gotland', 'Fjällen', 'Göteborg', 'Skåne'], head: 'Fjällen vann omröstningen!' },
];
const PER_CTX = [
  { ctx: 'Medlemmar i en förening', unit: 'st', headUp: 'Det går bara uppåt för föreningen!' },
  { ctx: 'Besökare i en butik per månad', unit: 'tusental', headUp: 'Butiken växer som aldrig förr!' },
  { ctx: 'Aktiva användare av en app', unit: 'tusental', headUp: 'Appen ökar stadigt!' },
];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

function lurAxis(honest) {
  const c = pick(AX_CTX); const a = c.base[0] + rnd(-4, 4) * 5; const b = Math.round(a * (1 + rnd(4, 9) / 100) / 5) * 5; const y0 = honest ? 0 : Math.floor((a - 20) / 10) * 10;
  return { c, kind: 'axis', head: honest ? `${c.a} ${fmt(a)}, ${c.b} ${fmt(b)}` : c.head, a, b, y0, honest };
}
function lurPie(honest) {
  const c = pick(PIE_CTX); const big = rnd(31, 34); const front = big - rnd(4, 6); const rest = 100 - big - front; const r1 = Math.floor(rest / 2) + rnd(0, 2); const r2 = rest - r1;
  // order: biggest at the back (index 0 at the far side), the runner-up at the front
  const vals = [big, r1, front, r2]; const names = shuffle(c.names); const parts = vals.map((v, j) => ({ name: names[j], v }));
  return { c, kind: 'pie', parts, front: 2, honest, head: honest ? `${c.ctx} – i procent` : `${names[2]} i topp!` };
}
function lurPeriod(honest) {
  const c = pick(PER_CTX); const down = !honest; const v = []; let x = down ? rnd(80, 95) : rnd(25, 35);
  for (let k = 0; k < 24; k++) { if (k < 19) x += down ? -rnd(2, 5) : rnd(0, 3); else x += rnd(2, 5); x = Math.max(8, x); v.push(x); }
  if (!down) for (let k = 1; k < 24; k++) v[k] = Math.max(v[k], v[k - 1]);
  return { c, kind: 'period', v, honest, full: honest, head: c.headUp };
}

function drawLur(svg, t, revealed) {
  if (t.kind === 'axis') {
    const y0 = revealed ? 0 : t.y0; const top = Math.ceil(t.b / 50) * 50 + (y0 > 0 ? 0 : 50); const span = top - y0; const step = span > 300 ? 50 : span > 120 ? 20 : 10;
    barChart(svg, { labels: [t.c.a, t.c.b], values: [t.a, t.b], yMin: y0, yMax: top, yStep: step, labelStep: step * (span / step > 8 ? 2 : 1), unit: t.c.unit, colors: ['#2a7f8e', '#d9622b'] });
    S('text', { x: PL + (PR - PL) / 4, y: PB - 8 - ((t.a - y0) / span) * (PB - PT) - 4, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700 }, svg, fmt(t.a));
    S('text', { x: PL + (3 * (PR - PL)) / 4, y: PB - 8 - ((t.b - y0) / span) * (PB - PT) - 4, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700 }, svg, fmt(t.b));
  } else if (t.kind === 'pie') {
    if (revealed || t.honest) pieFlat(svg, t.parts, true); else pie3d(svg, t.parts, t.front);
  } else {
    const all = revealed || t.full; const vs = all ? t.v : t.v.slice(19); const lab = (all ? t.v : vs).map((_, k) => { const m = (all ? k : k + 19); return MONTHS[m % 12]; });
    const lo = all ? 0 : Math.floor(Math.min(...vs) / 5) * 5 - 5; const hi = Math.ceil(Math.max(...(all ? t.v : vs)) / 10) * 10 + 10;
    lineChart(svg, { labels: lab, values: vs, yMin: Math.max(0, lo), yMax: hi, yStep: (hi - lo) > 60 ? 10 : 5, labelStep: (hi - lo) > 60 ? 20 : 10, unit: t.c.unit, every: all ? 6 : 1 });
  }
}

function startLur() {
  playing('lur', true);
  const N = 5; const plan = shuffle([['axis', 'size'], ['pie', 'which'], ['period', 'trend'], ['id', pick(['axis', 'pie', 'period'])], ['id', 'honest']]);
  let i = 0; let got = 0; let missed = false; const svg = $('lur-svg');
  function show() {
    const [kind, q] = plan[i]; missed = false; let t;
    if (kind === 'id') { const k = q === 'honest' ? pick(['axis', 'pie', 'period']) : q; t = (k === 'axis' ? lurAxis : k === 'pie' ? lurPie : lurPeriod)(q === 'honest'); }
    else t = (kind === 'axis' ? lurAxis : kind === 'pie' ? lurPie : lurPeriod)(false);
    $('lur-count').textContent = `${i + 1}/${N}`; $('lur-head').textContent = `”${t.head}”`; $('lur-ctx').textContent = t.c.ctx;
    $('lur-fb').textContent = ''; $('lur-fb').className = 'feedback'; $('lur-next').hidden = true;
    drawLur(svg, t, false);
    const ctl = $('lur-ctl'); ctl.innerHTML = '';
    const win = (why) => { if (!missed) got++; feedback($('lur-fb'), true, `${OK} ${why}`); $('lur-next').hidden = false; $('lur-next').textContent = i < N - 1 ? 'Nästa' : 'Se resultatet'; };
    const lose = (why) => { missed = true; feedback($('lur-fb'), false, `${NO} ${why}`); };
    let answers; let why;
    if (kind === 'id') {
      const right = t.honest ? TRICKS.none : TRICKS[t.kind];
      $('lur-task').innerHTML = 'Granska diagrammet. <b>Vad är knepet?</b>';
      answers = [right, ...Object.values(TRICKS).filter((x) => x !== right)];
      why = t.honest ? (t.kind === 'axis' ? 'Y-axeln börjar på 0 och siffrorna står på staplarna – rubriken stämmer med diagrammet.' : t.kind === 'pie' ? 'Platt cirkel, procenten utskrivna och de stämmer – inget fusk.' : 'Hela perioden visas, och den har faktiskt ökat hela tiden.')
        : t.kind === 'axis' ? `Y-axeln börjar på ${fmt(t.y0)}, så staplarna ser ut att skilja mycket. Egentligen är ${fmt(t.b)} bara ${Math.round(((t.b - t.a) / t.a) * 100)} % mer än ${fmt(t.a)}.`
          : t.kind === 'pie' ? `3D-lutningen gör att biten längst fram (${t.parts[t.front].name}, ${t.parts[t.front].v} %) ser störst ut. Störst är ${t.parts[0].name} med ${t.parts[0].v} %.`
            : 'Bara de senaste månaderna visas. Över hela perioden har det gått nedåt.';
      choices($('lur-choices'), answers, () => { win(why); reveal(); }, () => lose(`Titta på ${t.kind === 'axis' ? 'y-axeln: var börjar den?' : t.kind === 'pie' ? 'hur diagrammet är ritat – vilka bitar ser stora ut, och varför?' : 'x-axeln: hur lång tid visas?'}`));
      $('lur-choices').classList.add('wide');
    } else if (kind === 'axis') {
      const pct = Math.round(((t.b - t.a) / t.a) * 100); const look = Math.max(2, Math.round((t.b - t.y0) / (t.a - t.y0)));
      $('lur-task').innerHTML = `Dra <b>y-axelns start</b> ned till 0. Hur mycket fler är det egentligen?`;
      ctl.innerHTML = `<label for="lur-y">Y-axeln börjar på <span id="lur-yv">${fmt(t.y0)}</span></label><div class="slide"><input type="range" id="lur-y" min="0" max="${t.y0}" step="10" value="${t.y0}" aria-label="Var y-axeln börjar"></div>`;
      $('lur-y').oninput = () => { const y = Number($('lur-y').value); $('lur-yv').textContent = fmt(y); drawLur(svg, { ...t, y0: y }, false); };
      why = `${fmt(t.b)} − ${fmt(t.a)} = ${fmt(t.b - t.a)}, och ${fmt(t.b - t.a)} / ${fmt(t.a)} ≈ ${pct} %. Med y-axeln från ${fmt(t.y0)} ser stapeln ut att vara ${look} gånger så hög.`;
      choices($('lur-choices'), [`Ungefär ${pct} % fler`, `Ungefär ${look} gånger så många`, `Ungefär ${look + 1} gånger så många`, 'Ungefär hälften så många'], () => win(why), () => lose(`Läs siffrorna, inte staplarnas höjd. ${why}`));
      $('lur-choices').classList.add('wide');
    } else if (kind === 'pie') {
      $('lur-task').innerHTML = `Vilket alternativ är <b>egentligen</b> störst? Tryck på knappen för att se diagrammet platt.`;
      ctl.innerHTML = '<button type="button" id="lur-flat">Visa platt med procent</button>';
      $('lur-flat').onclick = () => { drawLur(svg, t, true); $('lur-flat').disabled = true; };
      why = `Platt med procent: ${t.parts.map((p) => `${p.name} ${p.v} %`).join(', ')}. ${t.parts[t.front].name} ligger längst fram och får en synlig kant – därför ser den större ut.`;
      choices($('lur-choices'), [t.parts[0].name, t.parts[2].name, t.parts[1].name, t.parts[3].name], () => { win(why); reveal(); }, () => lose(`Lita inte på 3D-bilden. ${why}`));
      $('lur-choices').classList.remove('wide');
    } else {
      $('lur-task').innerHTML = 'Stämmer rubriken? Tryck för att se hela perioden.';
      ctl.innerHTML = '<button type="button" id="lur-all">Visa hela perioden (24 månader)</button>';
      $('lur-all').onclick = () => { drawLur(svg, t, true); $('lur-all').disabled = true; };
      const fall = t.v[0] - t.v[18];
      why = `Under de första 19 månaderna minskade det från ${t.v[0]} till ${t.v[18]} (−${fall}). Bara de sista fem månaderna ökade det, till ${t.v[23]}. Hela perioden: från ${t.v[0]} till ${t.v[23]}.`;
      choices($('lur-choices'), ['Nej – över hela perioden har det minskat', 'Ja – det ökar hela tiden', 'Ja – det har fördubblats på två år', 'Det går inte att säga något alls'], () => { win(why); reveal(); }, () => lose(why));
      $('lur-choices').classList.add('wide');
    }
    function reveal() { if (!t.honest) drawLur(svg, t, true); ctl.innerHTML = t.honest ? '' : '<label>Så här ser det ut ärligt ritat.</label>'; }
  }
  $('lur-next').onclick = () => { i++; if (i < N) show(); else done('lur', 'lur-end', got, N); };
  show();
}

// ======================================================================
// The final quiz: eight from the bank, an explanation after every answer
// ======================================================================
function startQuiz() {
  playing('quiz', true);
  const N = 8; const qs = shuffle(BANK).slice(0, N); let i = 0; let got = 0;
  function show() {
    const [q, ...rest] = qs[i]; const why = rest.pop(); let missed = false;
    $('q-count').textContent = `${i + 1}/${N}`; $('q-text').innerHTML = q; $('q-fb').textContent = ''; $('q-fb').className = 'feedback'; $('q-next').hidden = true;
    choices($('q-choices'), rest, () => { if (!missed) got++; feedback($('q-fb'), true, `${OK} ${why}`); $('q-next').hidden = false; $('q-next').textContent = i < N - 1 ? 'Nästa fråga' : 'Se resultatet'; },
      () => { missed = true; feedback($('q-fb'), false, `${NO} Så här tänker du: ${why} Välj rätt svar.`); });
  }
  $('q-next').onclick = () => { i++; if (i < N) show(); else done('quiz', 'q-end', got, N); };
  show();
}
