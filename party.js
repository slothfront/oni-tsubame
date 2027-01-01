'use strict';
/* 3人以上の「生き残り」。game.js のあとに読む。
   鬼が雷の雲をこっそり決め、ツバメは順番にみんなの前で雲を取る。命が無くなった人は鬼の仲間になる */
const MAXB = 6, san = a => a.map(n => n + 'さん').join('と');
function newParty(o, first = 0) {
  const n = o.P;
  const s = { m: 'party', P: n, L: o.life, N: o.N, au: o.gold, names: Array.from({ length: n }, (_, i) => (o.pn[i] || '').trim() || `${i + 1}人目`), f: Array(n).fill(o.life),
    left: [], first, turn: 0, back: 0, win: null };
  refill(s); deal(s); return s;
}
const refill = s => { s.left = Array.from({ length: s.N }, (_, i) => i + 1); };
const living = s => s.f.map((v, i) => i).filter(i => s.f[i] > 0);
function deal(s) {                       // 次の番の支度：鬼・雷の数・隠れる順・金の雲
  const live = living(s), dead = s.f.map((v, i) => i).filter(i => s.f[i] <= 0), rot = (a, k) => a.slice(k % a.length).concat(a.slice(0, k % a.length));
  s.oni = dead.length ? dead : [(s.first + s.turn) % s.P];
  s.order = rot(live.filter(i => !s.oni.includes(i)), s.turn);
  const need = () => s.order.length + s.b + 1;
  s.b = Math.min(MAXB, Math.max(1, dead.length) + s.back); s.came = false;
  if (s.left.length < need()) { refill(s); s.back++; s.came = true; s.b = Math.min(MAXB, s.b + 1, s.N - s.order.length - 1); }
  s.gold = s.au ? s.left[Math.random() * s.left.length | 0] : 0;
  s.trap = []; s.pick = {}; s.k = 0; s.phase = 'pOni';
}
function judgeParty(s) {
  s.hit = s.order.filter(i => s.trap.includes(s.pick[i])); s.up = []; s.out = []; s.again = false;
  s.order.forEach(i => { if (s.hit.includes(i)) s.f[i]--; else if (s.pick[i] === s.gold && s.f[i] < s.L) { s.f[i]++; s.up.push(i); } });
  if (!living(s).length) { s.again = true; s.order.forEach(i => { s.f[i] = 1; }); }   // 残り全員が同時に落ちた
  else s.out = s.hit.filter(i => s.f[i] <= 0);
  s.left = s.left.filter(n => s.trap.includes(n) || !Object.values(s.pick).includes(n));
  const a = living(s); s.win = a.length === 1 ? a[0] : null; s.phase = 'result';
}

const turnNo = () => `<b>第${g.turn + 1}戦</b><small>雷${g.b}発</small>`;
function lives(el, rows) {               // 名前と残りの命。rows＝結果の画面（番号つき）
  el.className = 'lv' + (g.P > 4 ? ' many' : '') + (rows ? ' rs' : '');
  el.replaceChildren(...g.names.map((n, i) => {
    const d = document.createElement('div'), nm = document.createElement('span'), h = document.createElement('i'), isOni = g.oni.includes(i);
    nm.textContent = n; h.setAttribute('role', 'img'); h.setAttribute('aria-label', `命 残り${g.f[i]}`);
    h.innerHTML = Array.from({ length: g.L }, (_, k) => `<svg viewBox="0 0 24 22" class="${k < g.f[i] ? '' : 'no'}"><path d="M12 20C2 13 1 9 1.500 6.500 2.500 1 9 0 12 5c3-5 9.500-4 10.500 1.500C23 9 22 13 12 20z"/></svg>`).join('');
    d.className = (g.f[i] <= 0 ? 'dead ' : '') + (!rows && g.phase === 'pPick' && g.order[g.k] === i ? 'now ' : '') + (rows && g.hit.includes(i) ? 'hitp' : '');
    d.append(nm, h);
    const t = document.createElement('small');
    t.textContent = rows ? (g.order.includes(i) ? `${g.pick[i]}番 ` + (g.again ? '落雷' : g.out.includes(i) ? '脱落' : g.hit.includes(i) ? '命−1' : g.up.includes(i) ? '命＋1' : 'セーフ') : '鬼') : isOni ? '鬼' : g.pick[i] ? `${g.pick[i]}番` : '';
    d.append(t); return d;
  }));
}
function pCover() {
  $('#cover').className = 's art oni party'; show('cover');
  $('#cover .inn').innerHTML = turnNo();
  const team = g.oni.length > 1, q = san(g.oni.map(i => g.names[i]));
  $('#cover .who').replaceChildren(...(team ? [`鬼は${g.oni.length}人`] : [`${q}は`, '鬼']).map(t => Object.assign(document.createElement('span'), { textContent: t })));
  $('#cover .lead').textContent = (g.came ? '雲が全部もどり、雷が1発増えました。' : '') + (team ? `${q}で相談して、雷を落とす雲を${g.b}個決めます。` : `スマホを${q}へ。雷を落とす雲を${g.b}個決めます。`) + 'ほかの人は画面を見ないでください。';
  $('#bTake').textContent = '雷を落とす雲を選ぶ';
}
function pPick() {
  const o = g.phase === 'pOni'; sel = 0; if (o) g.trap = [];
  $('#pick').className = 's party ' + (o ? 'oni' : 'tori'); show('pick'); lives(PS);
  const rows = g.N === 12 ? 4 : g.N / 4, cols = g.N / rows, G = $('#pick .grid'), by = n => g.order.find(i => g.pick[i] === n);
  G.style.gridTemplate = `repeat(${rows},1fr)/repeat(${cols},1fr)`; G.style.setProperty('--w', `${58 / rows}dvh`);
  $('#pick .ask').textContent = o ? `雷を落とす雲を${g.b}個選ぶ` : `${g.names[g.order[g.k]]}さん、どこに隠れる？`;
  G.replaceChildren(...Array.from({ length: g.N }, (_, j) => {
    const n = j + 1, b = document.createElement('button'), on = g.left.includes(n), w = o ? undefined : by(n), au = n === g.gold;
    b.className = 'cl' + (on ? '' : ' gone') + (w !== undefined ? ' tk' : '') + (au ? ' au' : ''); b.disabled = !on || w !== undefined; b.dataset.n = n;
    b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', `${n}番の雲` + (au ? '（命が1つもどる金の雲）' : '') + (w !== undefined ? ` ${g.names[w]}さん` : ''));
    b.innerHTML = `<img class="t" src="img/swallow.webp" alt=""><img class="c" src="img/cloud${MAP[j % 12]}.webp" alt=""><b>${n}</b>` + (au ? '<em>命＋1</em>' : '');
    if (w !== undefined) b.append(Object.assign(document.createElement('u'), { textContent: g.names[w] }));
    return b;
  }));
  pBtn();
}
function pBtn() {
  const b = $('#bPick'), o = g.phase === 'pOni', r = g.b - g.trap.length;
  b.disabled = o ? r > 0 : !sel;
  b.textContent = o ? (r ? `あと${r}個選んでください` : g.b > 3 ? `${g.b}個の雲に雷を落とす` : `${g.trap.slice().sort((x, y) => x - y).join('・')}番に雷を落とす`) : sel ? `${sel}番に隠れる` : '雲を選んでください';
}
function pTap(b) {
  const n = +b.dataset.n;
  if (g.phase === 'pOni') {
    if (g.trap.includes(n)) g.trap = g.trap.filter(x => x !== n); else { if (g.trap.length >= g.b) g.trap.shift(); g.trap.push(n); }
  } else sel = n;
  $$('#pick .cl').forEach(c => { const x = +c.dataset.n, y = g.phase === 'pOni' ? g.trap.includes(x) : x === sel; c.classList.toggle('sel', y); c.setAttribute('aria-pressed', y); });
  pBtn();
}
function pDone() {
  if (g.phase === 'pOni') { if (g.trap.length < g.b) return; g.phase = 'pPick'; persist(); return pPick(); }
  if (!sel) return;
  g.pick[g.order[g.k]] = sel; g.k++;
  if (g.k < g.order.length) { persist(); return pPick(); }
  g.phase = 'pCount'; persist(); audio(); pCount();
}
function pCount() { countdown('全員、画面に指を置いて待つ', () => { judgeParty(g); persist(); pResult(true); }); }
function pResult(live) {
  const r = $('#res'), any = g.hit.length > 0;
  r.className = 's art party ' + (any ? 'hit' : 'safe'); show('res'); lives(RL, true); $('#res .tiles').innerHTML = '';
  const text = () => {
    r.style.backgroundImage = `url(img/${any ? 'zapped' : 'safe'}.jpg)`;
    $('#res .big').textContent = any ? 'ビリビリ！' : '全員セーフ';
    $('#res .tiles').innerHTML = g.trap.slice().sort((a, b) => a - b).map(n => tile((n - 1) % 12 + 1, 'zap' + (g.hit.some(i => g.pick[i] === n) ? ' bird' : ''), g.hit.some(i => g.pick[i] === n) ? '命中' : '空').replace(/<b>\d+/, `<b>${n}`)).join('');
    $('#res .lead').textContent = g.again ? '残り全員が同時に落ちたので、命1つでやり直し。' : g.out.length ? `${san(g.out.map(i => g.names[i]))}は脱落。` + (g.win === null ? '次から鬼の仲間です。' : '') : g.hit.length ? `${san(g.hit.map(i => g.names[i]))}の命が1つ減りました。` : g.up.length ? `${san(g.up.map(i => g.names[i]))}の命が1つもどりました。` : '雷はだれもいない雲に落ちました。';
  };
  $('#bNext').textContent = g.win !== null ? '結果を見る' : '次の戦いへ'; $('#bHome').hidden = true;
  if (live && any) strikeThen(text); else { text(); $('#bNext').disabled = false; if (live) chirp(); }
}
function pFinish() {
  g.phase = 'end'; save('game', null); const r = $('#res');
  r.className = 's art party'; r.style.backgroundImage = 'url(img/safe.jpg)'; show('res'); g.hit = []; lives(RL); $('#res .tiles').innerHTML = '';
  $('#res .big').textContent = '生き残り'; $('#res .lead').textContent = `${g.names[g.win]}さんの勝ち。${g.turn + 1}戦を生き抜きました。`;
  $('#bNext').textContent = '同じメンバーでもう一度'; $('#bNext').disabled = false; $('#bHome').hidden = false; chirp();
}
function pNext() {
  if (g.phase === 'end') return begin(newParty({ P: g.P, life: g.L, N: g.N, gold: g.au, pn: g.names }, (g.first + 1) % g.P));
  if (g.win !== null) return pFinish();
  g.turn++; deal(g); persist(); enter();
}
const pEnter = () => ({ pOni: pCover, pPick, pCount, result: () => pResult(false) })[g.phase]();

/* 設定 */
function drawParty() {
  $('#pnames').replaceChildren(...Array.from({ length: opt.P }, (_, i) => {
    const l = document.createElement('label'), x = document.createElement('input');
    l.textContent = `${i + 1}人目`; x.maxLength = 8; x.autocomplete = 'off'; x.value = opt.pn[i] || ''; x.oninput = () => { opt.pn[i] = x.value; save('opt', opt); }; l.append(x); return l;
  }));
  drawOpt();
}
$$('[data-k=P]').forEach(b => b.addEventListener('click', () => { opt.N = opt.P < 5 ? 16 : opt.P < 7 ? 20 : 24; save('opt', opt); drawParty(); }));
$('#bParty').onclick = () => { drawParty(); open('psetup'); };
$('#bPGo').onclick = () => { history.replaceState({ s: 'game' }, ''); begin(newParty(opt, Math.random() * opt.P | 0)); };
