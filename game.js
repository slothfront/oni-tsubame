'use strict';
const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
const KEY = 'oni-tsubame:';
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(KEY + k)) || d; } catch { return d; } };
const save = (k, v) => { try { v === null ? localStorage.removeItem(KEY + k) : localStorage.setItem(KEY + k, JSON.stringify(v)); } catch {} };
const LIM = { goal: [10, 60], max: [1, 5], inn: [3, 10], P: [3, 5], life: [1, 5], N: [12, 48], pg: [100, 550] };
const old = load('opt', {});
if (!old.v && old.goal === 30) delete old.goal;      // 初めの点数を30→40に変えた（2027-01-01）。前の初期値のまま残っている端末も40に
const opt = Object.assign({ goal: 40, max: 3, inn: 8, set3: false, pset3: false, zero: true, snd: true, names: ['', ''], P: 4, life: 3, N: 32, pg: 250, stage: true, bluff: true, pn: [] }, old, { v: 11 });
if (old.v === 3 && old.life === 2) opt.life = 3;      // 初めの回数を2人用と同じ3回に
const NOGOAL = 550;   // 勝つ得点の設定が550＝なし
const AUTO = { 3: [24, 200], 4: [32, 250], 5: [48, 400] };   // 3人以上：人数→[雲の数, 勝つ得点]。雲はもどらないので人数ぶん多くする
if (opt.P > 5) opt.P = 5;      // 3〜5人に絞った（2027-01-01）
if (old.P && old.v < 10) opt.N = AUTO[opt.P][0];
if (!(old.v >= 11)) opt.pg = AUTO[opt.P][1];
{ const s = load('game', null); if (s && s.m && s.v !== 6) save('game', null); }   // 前の生き残り勝負の途中は続けられない
const NOEND = 10;   // 回数の設定が10＝上限なし
const inning = s => `${(s.half >> 1) + 1}回${s.half % 2 ? '裏' : '表'}`, ofInn = s => s.inn < NOEND ? (s.half >> 1) + 1 === s.inn ? '最終回' : `全${s.inn}回` : '回数の上限なし';
const setNo = s => s.wins[0] + s.wins[1] + 1, innHtml = s => `<b>${inning(s)}</b><small>${ofInn(s)}</small>` + (s.set3 ? `<small class="st">第${setNo(s)}セット</small>` : '');
let g = null, cur = 'home', sel = 0, timers = [];
const PS = $('#pick .score'), RL = $('#res .line');
const MAP = [0, 1, 2, 3, 2, 0, 3, 1, 3, 2, 1, 0];

/* ---- 勝負の決まり（画面とは別） ---- */
function newGame(o) {
  return { names: o.names.map((n, i) => n.trim() || (i ? '2人目' : '1人目')), goal: o.goal, max: o.max, zero: o.zero, inn: o.inn, set3: !!o.set3, wins: [0, 0], sw: false, half: 0, log: [[], []],
    pts: [0, 0], zap: [0, 0], left: Array.from({ length: 12 }, (_, i) => i + 1), oni: 0, trap: 0, hide: 0, phase: 'coverOni', hit: false, win: null };
}
function judge(s) {
  const t = 1 - s.oni;
  s.hit = s.trap === s.hide;
  if (s.hit) { s.zap[t]++; if (s.zero) s.pts[t] = 0; } else { s.pts[t] += s.hide; s.left = s.left.filter(n => n !== s.hide); }
  s.log[t].push(s.hit ? 'z' : s.hide);
  s.win = s.zap[t] >= s.max ? s.oni : s.pts[t] >= s.goal ? t : null;
  const last = s.inn < NOEND && s.half >= s.inn * 2 - 1;   // 最後の回の裏まで終わった
  if (s.win === null && (last || s.left.length <= 1)) {
    s.byInn = last;
    const d = s.pts[0] - s.pts[1] || s.zap[1] - s.zap[0];
    s.win = d > 0 ? 0 : d < 0 ? 1 : 2;              // 2＝引き分け
  }
  s.phase = 'result';
}
function endSet(s) {                     // 3セット制：セットを数える。2つ取ったら勝負あり
  if (s.win < 2) s.wins[s.win]++;
  s.phase = !s.set3 || s.win < 2 && s.wins[s.win] >= 2 ? 'end' : 'setend';
}
function nextSet(s) {                    // 点・ビリビリ・雲を最初に戻し、先に鬼をする人を入れ替える
  return Object.assign(newGame(s), { names: [s.names[1], s.names[0]], wins: [s.wins[1], s.wins[0]], sw: !s.sw });
}
function nextRound(s) { s.half++; s.oni = 1 - s.oni; s.trap = s.hide = 0; s.phase = 'coverOni'; }

/* ---- 音・振動 ---- */
let ac = null;
function audio() {
  if (!opt.snd) return null;
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { ac = null; }
  return ac;
}
function drum(v = 1) {
  const a = audio(); if (!a) return;
  const o = a.createOscillator(), e = a.createGain(), t = a.currentTime;
  o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(46, t + .35);
  e.gain.setValueAtTime(v, t); e.gain.exponentialRampToValueAtTime(.001, t + .7);
  o.connect(e).connect(a.destination); o.start(t); o.stop(t + .7);
}
function thunder() {
  const a = audio(); if (!a) return;
  const t = a.currentTime, b = a.createBuffer(1, a.sampleRate * 2.4, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const n = a.createBufferSource(), f = a.createBiquadFilter(), e = a.createGain(); n.buffer = b; f.type = 'lowpass';
  f.frequency.setValueAtTime(7000, t); f.frequency.exponentialRampToValueAtTime(120, t + 1.4);
  e.gain.setValueAtTime(.9, t); e.gain.exponentialRampToValueAtTime(.3, t + .25); e.gain.exponentialRampToValueAtTime(.001, t + 2.4);
  n.connect(f).connect(e).connect(a.destination); n.start(t); drum(.8);
}
function chirp() {
  const a = audio(); if (!a) return;
  [0, .13, .3].forEach((w, i) => { const o = a.createOscillator(), e = a.createGain(), t = a.currentTime + w;
    o.frequency.setValueAtTime(2300 + i * 250, t); o.frequency.exponentialRampToValueAtTime(3500, t + .09);
    e.gain.setValueAtTime(.16, t); e.gain.exponentialRampToValueAtTime(.001, t + .11); o.connect(e).connect(a.destination); o.start(t); o.stop(t + .12); });
}
const BIRI = [350, 40, 120, 40, 120, 40, 700];
const buzz = () => { try { return !!navigator.vibrate && navigator.vibrate(BIRI); } catch { return false; } };

/* ---- 画面 ---- */
function show(id) { cur = id; $$('.s').forEach(s => s.classList.toggle('on', s.id === id)); $('#' + id).scrollTop = 0; }
const inGame = () => ['cover', 'pick', 'count', 'res'].includes(cur);
const bolt = on => `<svg viewBox="0 0 17 24" class="${on ? 'x' : ''}"><path d="M10 1 2 13h5l-2 10L15 9H9l4-8z"/></svg>`;
function score(el) {
  el.replaceChildren(...[0, 1].map(i => {
    const d = document.createElement('div'), n = document.createElement('span'), p = document.createElement('div'), z = document.createElement('div');
    n.textContent = g.names[i]; p.className = 'num'; p.textContent = g.pts[i]; z.className = 'bolts';
    z.setAttribute('role', 'img'); z.setAttribute('aria-label', `ビリビリ ${g.zap[i]}回／${g.max}回で負け`);
    z.innerHTML = Array.from({ length: g.max }, (_, k) => bolt(k < g.zap[i])).join(''); d.append(n, p, z); return d;
  }));
  const m = document.createElement('div'); m.className = 'inn'; m.innerHTML = innHtml(g).replace('セット</small>', `セット ${g.wins[0]}−${g.wins[1]}</small>`); el.children[0].after(m);
}
function board(el) {
  const now = g.half >> 1, cols = g.inn < NOEND ? g.inn : Math.max(5, now + 1), from = Math.max(0, cols - 9), ix = Array.from({ length: cols - from }, (_, i) => from + i);
  const t = document.createElement('table'), row = (head, cells, sum, cls) => { const r = t.insertRow(); r.className = cls || ''; r.append(head); cells.forEach(c => r.append(c)); r.append(...sum); };
  const cell = (tag, txt, c) => Object.assign(document.createElement(tag), { textContent: txt, className: c || '' });
  row(cell('th', '回'), ix.map(i => cell('th', i + 1, i === now ? 'now' : '')), [cell('th', '計'), ...(g.set3 ? [cell('th', 'セット')] : [])], 'hd');
  [1, 0].forEach(p => {                                  // 表に隠れる人（後から鬼）を上に
    const head = cell('th', ''), nm = cell('span', g.names[p]), z = cell('div', '', 'bolts');
    z.setAttribute('role', 'img'); z.setAttribute('aria-label', `ビリビリ ${g.zap[p]}回／${g.max}回で負け`);
    z.innerHTML = Array.from({ length: g.max }, (_, k) => bolt(k < g.zap[p])).join(''); head.append(nm, z);
    row(head, ix.map(i => { const v = g.log[p][i], c = cell('td', v === 'z' || v === undefined ? '' : v, i === now && (g.half % 2 === 0) === (p === 1) ? 'now' : ''); if (v === 'z') { c.innerHTML = bolt(true); c.setAttribute('aria-label', 'ビリビリ'); } return c; }), [cell('td', g.pts[p], 'sum'), ...(g.set3 ? [cell('td', g.wins[p], 'sum')] : [])]);
  });
  if (g.set3) t.className = 'st3'; el.replaceChildren(t);
}
const tile = (n, cls, label) => `<div class="tile ${cls}"><div><img class="t" src="img/swallow.webp" alt=""><img class="c" src="img/cloud${MAP[n - 1]}.webp" alt=""><b>${n}</b></div><span>${label}</span></div>`;
function cover() {
  const o = g.phase === 'coverOni', who = g.names[o ? g.oni : 1 - g.oni];
  $('#cover').className = 's art ' + (o ? 'oni' : 'tori'); show('cover');
  $('#cover .inn').innerHTML = innHtml(g);
  $('#cover .who').replaceChildren(...[`${who}さんは`, o ? '鬼' : 'ツバメ'].map(t => Object.assign(document.createElement('span'), { textContent: t })));
  $('#cover .lead').textContent = o ? `スマホを${who}さんへ。雲を選ぶ間、相手は画面を見ないでください。` : `鬼が雷を落とす雲を決めました。スマホを${who}さんへ渡してください。`;
  $('#bTake').textContent = o ? '雷を落とす雲を選ぶ' : '隠れる雲を選ぶ';
}
function pick() {
  if (g.m) return pPick();
  PS.className = 'score'; $('#pick .grid').removeAttribute('style');
  const o = g.phase === 'coverOni'; sel = 0;
  $('#pick').className = 's ' + (o ? 'oni' : 'tori'); show('pick'); score(PS);
  $('#pick .ask').textContent = o ? 'どの雲に雷を落とす？' : 'どの雲に隠れる？';
  $('#pick .grid').innerHTML = Array.from({ length: 12 }, (_, i) => `<button class="cl ${g.left.includes(i + 1) ? '' : 'gone'}" ${g.left.includes(i + 1) ? '' : 'disabled aria-hidden="true"'} data-n="${i + 1}" aria-pressed="false" aria-label="${i + 1}番の雲"><img class="t" src="img/swallow.webp" alt=""><img class="c" src="img/cloud${MAP[i]}.webp" alt=""><b>${i + 1}</b></button>`).join('');
  pickBtn();
}
function pickBtn() {
  const o = g.phase === 'coverOni', b = $('#bPick'); b.disabled = !sel;
  b.textContent = sel ? `${sel}番に${o ? '雷を落とす' : '隠れる'}` : '雲を選んでください';
}
function count() { countdown(`${g.names[1 - g.oni]}さんは${g.hide}番の雲に隠れた`, () => { judge(g); persist(); result(true); }); }
function countdown(msg, done) {
  show('count'); $('#count .lead').textContent = msg;
  const n = $('#count .num'); $$('img', n).forEach(m => m.classList.remove('on')); timers.forEach(clearTimeout);
  timers = [3, 2, 1].map((v, i) => setTimeout(() => { $$('img', n).forEach(m => m.classList.toggle('on', +m.dataset.v === v)); n.setAttribute('aria-label', '〇一二三'[v]); n.classList.remove('go'); void n.offsetWidth; n.classList.add('go'); drum(.6 + i * .2); }, i * 1000));
  timers.push(setTimeout(done, 3000));
}
function strikeThen(text) {            // 雷の場面→1.5秒後に文字
  const r = $('#res');
  $('#res .big').textContent = $('#res .lead').textContent = ''; r.style.backgroundImage = 'url(img/strike-v2.jpg)';
  r.classList.add('shake'); const f = $('#flash'); f.classList.remove('f'); void f.offsetWidth; f.classList.add('f');
  $('#bNext').disabled = true; buzz(); thunder();
  timers.push(setTimeout(() => { r.classList.remove('shake'); text(); $('#bNext').disabled = false; }, 1500));
}
function result(live) {
  const r = $('#res'), t = 1 - g.oni, over = g.win !== null;
  r.className = 's art ' + (g.hit ? 'hit' : 'safe'); show('res'); RL.className = 'line'; board(RL); $('#res .tiles').innerHTML = '';
  const text = () => {
    r.style.backgroundImage = `url(img/${g.hit ? 'zapped' : 'safe'}.jpg)`;
    $('#res .big').textContent = g.hit ? 'ビリビリ！' : 'セーフ';
    $('#res .tiles').innerHTML = g.hit ? tile(g.trap, 'zap bird', '隠れた雲に雷が落ちた') : tile(g.trap, 'zap', '雷が落ちた雲') + tile(g.hide, 'bird', 'ツバメが隠れた雲');
    $('#res .lead').textContent = g.hit ? (g.zero ? `${g.names[t]}さんの点数は0に戻ります。` : '点数はそのまま。') : `${g.names[t]}さんに${g.hide}点`;
  };
  $('#bNext').textContent = over ? '結果を見る' : '交代して次へ'; $('#bHome').hidden = true;
  if (live && g.hit) {
    strikeThen(text);
  } else { text(); $('#bNext').disabled = false; if (live) chirp(); }
}
function finish() {
  if (g.phase === 'result') { endSet(g); save('game', g.phase === 'end' ? null : g); }
  const more = g.phase === 'setend', n = setNo(g) - 1;
  const r = $('#res'), w = g.win, byZap = w < 2 && g.zap[1 - w] >= g.max;
  r.className = 's art'; r.style.backgroundImage = `url(img/${byZap ? 'strike-v2' : 'safe'}.jpg)`; show('res'); RL.className = 'line'; board(RL); $('#res .tiles').innerHTML = '';
  $('#res .big').textContent = w === 2 ? '引き分け' : more ? `第${n}セット` : '勝負あり';
  $('#res .lead').textContent = w === 2 ? (g.byInn ? `${g.inn}回が終わって、` : '') + '点数もビリビリも同じでした。' + (more ? 'このセットをやり直します。' : '') : (more ? `${g.names[w]}さんが取りました。` : g.set3 ? `${g.names[w]}さんが${g.wins[w]}対${g.wins[1 - w]}で勝ち。` : `${g.names[w]}さんの勝ち。`) + (byZap ? `${g.names[1 - w]}さんがビリビリ${g.max}回。` : g.pts[w] >= g.goal ? `${g.goal}点に届きました。` : g.byInn ? `${g.inn}回が終わりました。` : '雲が残り1つになりました。');
  $('#bNext').textContent = more ? `鬼を入れ替えて第${n + 1}セットへ` : '鬼を入れ替えてもう一度'; $('#bNext').disabled = false; $('#bHome').hidden = more;
}
const persist = () => save('game', g);
function enter() { if (g.m) return pEnter(); ({ coverOni: cover, coverTori: cover, count, result: () => result(false), setend: finish })[g.phase](); }
function home() { timers.forEach(clearTimeout); try { navigator.vibrate && navigator.vibrate(0); } catch {} g = null; const s = load('game', null); $('#bResume').hidden = !s; show('home'); }

/* ---- 設定 ---- */
function drawOpt() {
  for (const k in LIM) { $('#v' + k).textContent = (k === 'inn' && opt[k] === NOEND) || (k === 'pg' && opt[k] === NOGOAL) ? 'なし' : opt[k]; $$(`[data-k=${k}]`).forEach(b => b.disabled = opt[k] === LIM[k][+b.dataset.d > 0 ? 1 : 0]); }
  $$('[data-t]').forEach(b => b.setAttribute('aria-checked', opt[b.dataset.t])); [0, 1].forEach(i => { $('#n' + i).value = opt.names[i]; });
}
$$('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k; opt[k] = Math.max(LIM[k][0], Math.min(LIM[k][1], opt[k] + +b.dataset.d)); save('opt', opt); drawOpt(); });
$$('[data-t]').forEach(b => b.onclick = () => { opt[b.dataset.t] = !opt[b.dataset.t]; save('opt', opt); drawOpt(); if (b.dataset.t === 'snd') drum(); });
[0, 1].forEach(i => $('#n' + i).oninput = e => { opt.names[i] = e.target.value; save('opt', opt); });
$('#bTry').onclick = () => { $('#vmsg').textContent = buzz() ? '震えないときは、スマホの設定で振動がオフかもしれません' : 'このスマホのブラウザは振動に対応していません。音と光で知らせます'; };

/* ---- 操作 ---- */
const open = id => { history.pushState({ s: id }, ''); show(id); };
$('#bStart').onclick = () => { drawOpt(); open('setup'); };
$('#bRules').onclick = () => open('rules');
$$('[data-back]').forEach(b => b.onclick = () => history.back());
function begin(s) { g = s; if (!g.m && !g.wins) Object.assign(g, { set3: false, wins: [0, 0], sw: false }); if (!g.m && !g.log) Object.assign(g, { inn: NOEND, half: g.oni, log: [[], []] }); persist(); audio(); wake(); enter(); }
$('#bGo').onclick = () => { history.replaceState({ s: 'game' }, ''); begin(newGame(opt)); };
$('#bResume').onclick = () => { const s = load('game', null); if (s) { history.pushState({ s: 'game' }, ''); begin(s); } };
$('#bTake').onclick = () => g.m ? pTake() : pick();
$('#pick .grid').onclick = e => { const b = e.target.closest('.cl'); if (!b || b.disabled) return; if (g.m) return pTap(b); sel = +b.dataset.n; $$('.cl').forEach(c => { c.classList.toggle('sel', c === b); c.setAttribute('aria-pressed', c === b); }); pickBtn(); };
$('#bPick').onclick = () => {
  if (g.m) return pDone();
  if (!sel) return;
  if (g.phase === 'coverOni') { g.trap = sel; g.phase = 'coverTori'; sel = 0; $('#pick .grid').innerHTML = ''; persist(); cover(); }
  else { g.hide = sel; g.phase = 'count'; persist(); audio(); count(); }
};
$('#bNext').onclick = () => {
  if (g.m) return pNext();
  if (g.phase === 'setend') return begin(nextSet(g));
  if (g.phase === 'end') { if (!g.sw) opt.names = [opt.names[1], opt.names[0]]; save('opt', opt); const n = newGame(g); n.names = [g.names[1], g.names[0]]; return begin(n); }
  if (g.win !== null) return finish();
  nextRound(g); persist(); enter();
};
$('#bHome').onclick = () => history.back();

/* 戻る：勝負の途中は確認する。雷を落とす雲が見える画面へは戻らない */
const dlg = $('#quit'); let leaving = false;
history.replaceState({ s: 'home' }, '');
addEventListener('popstate', e => {
  const s = (e.state && e.state.s) || 'home';
  if (inGame() && g && g.phase !== 'end' && !leaving) { history.pushState({ s: 'game' }, ''); if (dlg.open) dlg.close(); else if (cur !== 'count') dlg.showModal(); return; }
  leaving = false; if (dlg.open) dlg.close();
  if (s === 'setup') { drawOpt(); show('setup'); } else if (s === 'psetup') { drawParty(); show('psetup'); } else if (s === 'rules') show('rules'); else { if (s === 'game') history.replaceState({ s: 'home' }, ''); home(); }
});
$('#bStay').onclick = () => dlg.close();
$('#bQuit').onclick = () => { leaving = true; dlg.close(); history.back(); };

let lock = null;
async function wake() { try { lock = await navigator.wakeLock.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && g) wake(); });

// 引っぱって更新（2026-11-29 本人「スマホの『戻る』と『更新』の操作を設定して」）
// いちばん上で指を下へ引くと「離すと更新」→離すと onRefresh()。入力欄の上・2本指・横スワイプでは動かない。
// ブラウザ自身の引っぱり更新とぶつからないよう、CSSで html { overscroll-behavior-y: none; } にしておく
function pullToRefresh(onRefresh) {
  const TH = 80, bar = document.createElement('div');
  bar.setAttribute('aria-hidden', 'true');
  bar.style.cssText = 'position:fixed;left:50%;top:0;z-index:9999;transform:translate(-50%,-60px);padding:8px 16px;border-radius:0 0 12px 12px;' +
    'background:rgba(30,30,30,.86);color:#fff;font:600 13px/1.4 system-ui,sans-serif;letter-spacing:.04em;pointer-events:none;opacity:0;transition:none;' +
    'padding-top:calc(8px + env(safe-area-inset-top,0px))';
  document.body.appendChild(bar);
  let y0 = null, x0 = 0, dy = 0, busy = false;
  const reset = () => { bar.style.transition = 'transform .2s, opacity .2s'; bar.style.transform = 'translate(-50%,-60px)'; bar.style.opacity = '0'; };
  addEventListener('touchstart', e => {
    const t = e.target;
    y0 = (!busy && e.touches.length === 1 && (document.scrollingElement || document.documentElement).scrollTop <= 0 &&
      !(t.closest && t.closest('input,textarea,select,[contenteditable],[data-noptr]'))) ? e.touches[0].clientY : null;
    x0 = e.touches[0].clientX; dy = 0; bar.style.transition = 'none';
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (y0 === null) return;
    dy = e.touches[0].clientY - y0;
    if (Math.abs(e.touches[0].clientX - x0) > Math.abs(dy)) { y0 = null; reset(); return; }   // 横に動かしたら引っぱりではない
    if (dy <= 0) { bar.style.opacity = '0'; return; }
    bar.textContent = dy > TH ? '↻ 離すと更新' : '↓ 引っぱって更新';
    bar.style.transform = 'translate(-50%,' + (Math.min(dy, TH + 40) * 0.6 - 60) + 'px)';
    bar.style.opacity = String(Math.min(1, dy / TH));
  }, { passive: true });
  addEventListener('touchend', () => {
    if (y0 !== null && dy > TH) {
      busy = true; bar.textContent = '更新しています…';
      Promise.resolve().then(onRefresh).catch(() => {}).then(() => { busy = false; reset(); });
    } else reset();
    y0 = null; dy = 0;
  });
}

pullToRefresh(async () => { try { const r = await navigator.serviceWorker.getRegistration(); if (r) await r.update(); } catch {} location.reload(); });
if (location.protocol === 'https:' && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
home();
['strike-v2', 'zapped', 'safe', 'watch', 'sky'].forEach(n => { new Image().src = `img/${n}.jpg`; });
