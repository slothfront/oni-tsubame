'use strict';
/* 3人以上の点取り勝負。game.js のあとに読む。
   2人用と同じ形（番号が点・無事なら雲が消える・当たると点が半分・決めた回数で脱落）を人数ぶんに広げたもの。
   足したもの：ツバメは順番に取る／相乗り（1つの雲に2人まで・点は半分ずつ・端数は繰り上げ）／鬼の宣言（設定で切れる）／予想して復活。
   全員が1回ずつ鬼をしたら1周。点は1周目1倍・2周目2倍・3周目3倍、雷は2周目から2発（3人のときは3周目だけ2発）、3周で終わり。
   2027-01-01の試し遊び（フジ子とGemini）で直したこと：当たると0点→半分（全員0点で終わった）／雷3発は多すぎて読み合いにならない→2発まで／同じ番号を続けて宣言できない・脱落した人は「だれに雷が落ちるか」を当てれば命1つで復活
   宣言＝残った雲の高いほう半分から1つ「ここに落とす」と言う（うそでもよい）。その雲が無事なら2倍（落ちたらほかの雲と同じで半分。0点にすると怖くて入れず、試し遊びの評価が下がった）。
   高いほうに限るのは、自由にすると「1番」とうそを言い続けるのが最善になり、読み合いが消えるため（2027-01-01に計算で確かめた） */
const LAPS = 3, san = a => a.map(n => n + 'さん').join('と');
function newParty(o, first = 0) {
  const n = o.P, z = () => Array(n).fill(0);
  const s = { m: 'party', v: 6, P: n, L: o.life, N: o.N, goal: o.pg < NOGOAL ? o.pg : 0, names: Array.from({ length: n }, (_, i) => (o.pn[i] || '').trim() || `${i + 1}人目`), f: Array(n).fill(o.life),
    pts: z(), left: [], bluff: !!o.bluff, stage: !!o.stage, yes: z(), no: z(), oni: (first + n - 1) % n, first, turn: 0, lap: 0, last: 0, win: null, set3: !!o.pset3, set: 0, sum: z() };
  s.left = Array.from({ length: s.N }, (_, i) => i + 1); deal(s); return s;
}
function endSetP(s) {                    // 3セット制：点を合計に足す。脱落したまま終わった人はそのセット0点
  s.f.forEach((v, i) => { if (v > 0) s.sum[i] += s.pts[i]; });
  s.set++; s.phase = s.set >= 3 ? 'end' : 'setend';
}
const again = (s, set, sum) => Object.assign(newParty({ P: s.P, life: s.L, N: s.N, pg: s.goal || NOGOAL, bluff: s.bluff, stage: s.stage, pset3: s.set3, pn: s.names }, (s.first + 1) % s.P), { set, sum });
const living = s => s.f.map((v, i) => i).filter(i => s.f[i] > 0);
function deal(s) {                       // 次の番の支度：鬼・雷の数・隠れる順
  const was = s.lap;
  do { s.oni = (s.oni + 1) % s.P; if (s.turn && s.oni === s.first) s.lap++; } while (s.f[s.oni] <= 0); s.newLap = s.lap > was;
  const live = living(s), birds = live.filter(i => i !== s.oni), k = s.turn % birds.length;
  s.order = birds.slice(k).concat(birds.slice(0, k));
  s.dead = s.f.map((v, i) => i).filter(i => s.f[i] <= 0);
  s.b = Math.min(s.P > 3 ? s.lap + 1 : s.lap, 2) || 1; s.b = Math.min(s.b, Math.max(1, (s.left.length + 1 >> 1) - 1));   // 高いほう半分が雷で全部ふさがらない数まで
  s.trap = []; s.last = s.say || 0; s.say = 0; s.pick = {}; s.bet = {}; s.k = 0; s.phase = 'pOni';
}
const canSay = (s, n) => s.left.includes(n) && s.left.indexOf(n) >= s.left.length >> 1 && (n !== s.last || s.left.length < 4),
  mul = s => s.stage ? s.lap + 1 : 1,
  worth = (s, n) => n * (n === s.say ? 2 : 1) * mul(s);
const riders = (s, n) => s.order.filter(i => s.pick[i] === n), SEAT = 2;
function judgeParty(s) {
  s.hit = s.order.filter(i => s.trap.includes(s.pick[i])); s.got = Array(s.P).fill(0); s.was = s.pts.slice();
  if (s.bluff) { s.truth = s.trap.includes(s.say); (s.truth ? s.yes : s.no)[s.oni]++; }
  s.order.forEach(i => {
    const n = s.pick[i];
    if (s.hit.includes(i)) { s.f[i]--; s.pts[i] = Math.ceil(s.pts[i] / 2); } else { s.got[i] = Math.ceil(worth(s, n) / riders(s, n).length); s.left = s.left.filter(x => x !== n); }
  });
  s.got.forEach((v, i) => { s.pts[i] += v; });
  s.out = s.hit.filter(i => s.f[i] <= 0);
  s.back = s.dead.filter(i => s.hit.includes(s.bet[i])); s.back.forEach(i => { s.f[i] = 1; s.pts[i] = s.pts[s.bet[i]]; });       // 予想が当たったら、雷が落ちた人と同じ点（半分になった後）で復活
  const a = living(s), m = Math.max(...a.map(i => s.pts[i])), t = a.filter(i => s.pts[i] === m);
  s.reach = s.goal > 0 && m >= s.goal && t.length === 1;       // 勝つ得点に届いた首位が1人。同点なら続ける
  s.draw0 = m >= s.goal && t.length > 1;
  s.win = a.length === 1 ? a[0] : s.reach ? t[0] : null;
  let o = s.oni, end = false; do { o = (o + 1) % s.P; if (o === s.first) end = s.lap === LAPS - 1; } while (s.f[o] <= 0);   // 次の鬼が4周目になるなら、3周おわり
  s.fin = end; s.dry = s.win === null && (end || s.left.length < Math.max(2, (a.length - 1) / SEAT));   // 相乗りしても雲が足りないときもおしまい。もどさない
  if (s.dry) { const k = Math.max(...t.map(i => s.f[i])), u = t.filter(i => s.f[i] === k); s.win = u.length === 1 ? u[0] : -1; s.draw = u; }   // 同点ならビリビリの少ない人、それも同じなら引き分け
  s.phase = 'result';
}

const lapName = () => ['前半', '中盤', '終盤'][g.lap] + (mul(g) > 1 ? `・点数${mul(g)}倍` : '');
const turnNo = () => `<b>${g.lap + 1}周目</b><small>${g.set3 ? `第${g.set + 1}セット・` : ''}${lapName()}<br>雷${g.b}発・${g.goal ? `${g.goal}点で${g.set3 ? '終わり' : '勝ち'}` : '全3周'}</small>`;
function lives(el, rows) {               // 名前・命・点。rows＝結果の画面
  el.className = 'lv' + (g.P > 4 ? ' many' : '');
  el.replaceChildren(...g.names.map((n, i) => {
    const d = document.createElement('div'), nm = document.createElement('span'), h = document.createElement('i'), p = document.createElement('b'), t = document.createElement('small');
    nm.textContent = n; h.setAttribute('role', 'img'); h.setAttribute('aria-label', `命 残り${g.f[i]}`); p.textContent = g.f[i] > 0 ? g.pts[i] : '−';
    h.innerHTML = Array.from({ length: g.L }, (_, k) => `<svg viewBox="0 0 24 22" class="${k < g.f[i] ? '' : 'no'}"><path d="M12 20C2 13 1 9 1.500 6.500 2.500 1 9 0 12 5c3-5 9.500-4 10.500 1.500C23 9 22 13 12 20z"/></svg>`).join('');
    d.className = (g.f[i] <= 0 ? 'dead ' : '') + (!rows && g.phase === 'pPick' && g.order[g.k] === i ? 'now ' : '') + (rows && g.hit.includes(i) ? 'hitp' : '');
    t.textContent = rows ? (i === g.oni ? '鬼' : !g.order.includes(i) ? (g.back.includes(i) ? '復活' : '脱落') : `${g.pick[i]}番${g.P > 4 ? '\n' : ' '}` + (g.out.includes(i) ? '脱落' : g.hit.includes(i) ? (g.was ? `${g.was[i]}→${g.pts[i]}` : '命−1') : `＋${g.got[i]}`)) : g.f[i] <= 0 ? '脱落' : i === g.oni ? '鬼' : g.pick[i] ? `${g.pick[i]}番` : '';
    if (rows === 'sum') {                // セットの終わり：合計を大きく、このセットの点を下に
      p.textContent = g.sum[i]; t.textContent = `＋${g.f[i] > 0 ? g.pts[i] : 0}`; d.className = g.sum[i] === Math.max(...g.sum) ? 'hitp' : ''; d.append(nm, p, t); return d;
    }
    d.append(nm, p, h, t); return d;
  }));
}
function pCover() {
  $('#cover').className = 's art oni party'; show('cover'); $('#cover .inn').innerHTML = turnNo();
  const q = g.names[g.oni];
  $('#cover .who').replaceChildren(...[`${q}さんは`, '鬼'].map(t => Object.assign(document.createElement('span'), { textContent: t })));
  $('#cover .lead').textContent = `${g.lap && g.newLap ? `ここから${['', '中盤', '終盤'][g.lap]}。雷は${g.b}発${mul(g) > 1 ? `、点数は${mul(g)}倍` : ''}です。` : ''}スマホを${q}さんへ。雲はあと${g.left.length}個。雷を落とす雲を${g.b}個決め${g.bluff ? 'て、1つ宣言し' : ''}ます。ほかの人は画面を見ないでください。`;
  $('#bTake').textContent = '雷を落とす雲を選ぶ';
}
function pPick() {
  const ph = g.phase, o = ph === 'pOni', y = ph === 'pSay', G = $('#pick .grid'); sel = 0; if (o) g.trap = [];
  $('#pick').className = 's party ' + (o ? 'oni' : y ? 'say' : 'tori'); show('pick'); lives(PS);
  const cols = g.N === 12 ? 3 : g.N > 40 ? 6 : g.N > 24 ? 5 : 4, rows = Math.ceil(g.N / cols);
  G.style.gridTemplate = `repeat(${rows},1fr)/repeat(${cols},1fr)`; G.style.setProperty('--w', `${56 / rows}dvh`); G.style.minHeight = `${rows * 46}px`;
  const note = document.createElement('small');
  note.textContent = o ? 'まだ相手には見せないでください' : y ? 'うそでもかまいません。残った雲の高いほう半分から（前回と同じ番号は不可）' : !g.bluff ? `${mul(g) > 1 ? `${lapName()}。` : ''}雷は${g.b}発。` + (g.k ? '' : 'スマホは真ん中に置いてください') : `${mul(g) > 1 ? `${lapName()}。` : ''}鬼の宣言は${g.say}番（うそなら${worth(g, g.say)}点）` + (g.yes[g.oni] + g.no[g.oni] ? `。これまで本当${g.yes[g.oni]}・うそ${g.no[g.oni]}` : '');
  $('#pick .ask').replaceChildren(o ? `どの雲に雷を落とす？（${g.b}個）` : y ? 'どこに落とすと宣言する？' : `${g.names[g.order[g.k]]}さん、どの雲に隠れる？`, note);
  G.replaceChildren(...Array.from({ length: g.N }, (_, j) => {
    const n = j + 1, b = document.createElement('button'), w = o || y ? [] : riders(g, n), full = w.length >= SEAT, on = g.left.includes(n), sy = !o && !y && n === g.say, tr = y && g.trap.includes(n);
    b.className = 'cl' + (on ? '' : ' gone') + (w.length ? ' tk' : '') + (full ? ' full' : '') + (sy ? ' au' : '') + (tr ? ' tr' : '') + (y && !canSay(g, n) ? ' low' : ''); b.disabled = !on || full || (y && !canSay(g, n)); b.dataset.n = n;
    b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', `${n}番の雲` + (sy ? `（鬼が宣言した雲。無事なら${2 * mul(g)}倍）` : tr ? '（雷を落とす）' : '') + (w.length ? ` ${san(w.map(i => g.names[i]))}` + (full ? '（満員）' : '（相乗りできる）') : ''));
    b.innerHTML = `<img class="t" src="img/swallow.webp" alt=""><img class="c" src="img/cloud${MAP[j % 12]}.webp" alt=""><b>${n}</b>` + (sy ? `<em>宣言 ${2 * mul(g)}倍</em>` : tr ? '<em>雷</em>' : '');
    if (w.length) b.append(Object.assign(document.createElement('u'), { textContent: w.map(i => g.names[i]).join('・') }));
    return b;
  }));
  pBtn();
}
function pBtn() {
  const b = $('#bPick'), o = g.phase === 'pOni', r = g.b - g.trap.length;
  if (g.phase === 'pBet') { b.disabled = !sel; b.textContent = sel ? `${g.names[sel - 1]}さんに落ちると予想` : '1人選んでください'; return; }
  b.disabled = o ? r > 0 : !sel;
  b.textContent = o ? (r ? `あと${r}個選んでください` : g.b > 3 ? `${g.b}個の雲に雷を落とす` : `${g.trap.slice().sort((x, y) => x - y).join('・')}番に雷を落とす`)
    : g.phase === 'pSay' ? (sel ? `「${sel}番に落とす」と宣言` : '雲を選んでください') : sel && riders(g, sel).length ? `${sel}番に相乗り（${Math.ceil(worth(g, sel) / 2)}点ずつ）` : sel ? `${sel}番に隠れる` + (worth(g, sel) > sel ? `（${worth(g, sel)}点）` : '') : '雲を選んでください';
}
function pTap(b) {
  const n = +b.dataset.n, o = g.phase === 'pOni';
  if (o) { if (g.trap.includes(n)) g.trap = g.trap.filter(x => x !== n); else { if (g.trap.length >= g.b) g.trap.shift(); g.trap.push(n); } } else sel = n;
  $$('#pick .cl').forEach(c => { const x = +c.dataset.n, y = o ? g.trap.includes(x) : x === sel; c.classList.toggle('sel', y); c.setAttribute('aria-pressed', y); });
  pBtn();
}
function pDone() {
  if (g.phase === 'pOni') { if (g.trap.length < g.b) return; g.phase = g.bluff ? 'pSay' : 'pPick'; persist(); return pPick(); }
  if (!sel) return;
  if (g.phase === 'pBet') { g.bet[g.dead[g.k++]] = sel - 1; if (g.k >= g.dead.length) g.phase = 'pCount'; persist(); audio(); return enter(); }
  if (g.phase === 'pSay') { g.say = sel; g.phase = 'pTell'; persist(); return pTell(); }
  g.pick[g.order[g.k]] = sel; g.k++;
  if (g.k < g.order.length) { persist(); return pPick(); }
  g.k = 0; g.phase = g.dead.length ? 'pBet' : 'pCount'; persist(); audio(); enter();
}
function pBet() {                        // 脱落した人が「だれに雷が落ちるか」を予想。当たれば命1つで復活
  const d = g.dead[g.k], G = $('#pick .grid'); sel = 0;
  $('#pick').className = 's party bet'; show('pick'); lives(PS);
  G.style.gridTemplate = `repeat(${g.order.length},1fr)/1fr`; G.style.minHeight = `${g.order.length * 56}px`;
  $('#pick .ask').replaceChildren(`${g.names[d]}さん、`, Object.assign(document.createElement('span'), { className: 'nw', textContent: 'だれに雷が落ちる？' }), Object.assign(document.createElement('small'), { textContent: '当たれば、その人の半分になった点と命1つで復活。だれにも落ちなければ、また次の番に予想します' }));
  G.replaceChildren(...g.order.map(i => { const b = document.createElement('button'); b.className = 'cl man'; b.dataset.n = i + 1; b.setAttribute('aria-pressed', 'false'); b.textContent = `${g.names[i]}さん（${g.pick[i]}番）`; return b; }));
  pBtn();
}
function pTell() {                       // 宣言を全員に見せる
  $('#pick .grid').replaceChildren(); $('#cover').className = 's art oni party'; show('cover'); $('#cover .inn').innerHTML = turnNo();
  $('#cover .who').replaceChildren(...[`「${g.say}番に`, '落とす」'].map(t => Object.assign(document.createElement('span'), { textContent: t })));
  $('#cover .lead').textContent = `${g.names[g.oni]}さんの宣言です。スマホを真ん中に置いてください。本当か、うそか。問いつめてもかまいません。`;
  $('#bTake').textContent = '隠れる雲を選ぶ';
}
function pCount() { countdown('', () => { judgeParty(g); persist(); pResult(true); }); }
function reveal(done) {                  // 全員の雲を並べ、太鼓の連打のあと、全員同時に発表
  const r = $('#res'), f = $('#flash'), T = $('#res .tiles'), any = g.hit.length > 0, c = [...new Set(g.order.map(i => g.pick[i]))].sort((a, b) => a - b);
  const later = (fn, t) => timers.push(setTimeout(fn, t)), put = (big, bg) => { $('#res .big').textContent = big; $('#res .lead').textContent = ''; r.style.backgroundImage = `url(img/${bg}.jpg)`; };
  const label = fn => $$('.tile', T).forEach((t, k) => $('span', t).replaceChildren(...riders(g, c[k]).map(i => {
    const d = document.createElement('div'), p = fn(i); d.append(g.names[i]);
    if (p) d.append(Object.assign(document.createElement('b'), { textContent: p }));
    return d;
  })));
  $('#bNext').disabled = true; $('#bHome').hidden = true; r.className = 's art party open wait'; show('res'); put('雷が落ちるのは？', 'watch');
  T.innerHTML = c.map(n => tile((n - 1) % 12 + 1, 'bird', '').replace(/<b>\d+/, `<b>${n}`)).join(''); label(() => '');
  [0, 450, 800, 1080, 1300, 1480, 1630, 1760].forEach((t, k) => later(() => drum(.4 + k * .08), t));
  later(() => {
    r.className = 's art party open on' + (any ? ' hit shake' : ''); put(any ? 'ビリビリ！' : '全員セーフ', any ? 'strike-v2' : 'safe');
    $$('.tile', T).forEach((t, k) => { if (g.trap.includes(c[k])) t.classList.add('zap'); });
    label(i => g.hit.includes(i) ? `${g.was[i]}→${g.pts[i]}` : `＋${g.got[i]}`);
    $$('.tile', T).forEach((t, k) => {     // 点の計算を見せる（30×2を山分け）
      const n = c[k], m = worth(g, n) / n, two = riders(g, n).length > 1;
      if (!g.trap.includes(n) && (m > 1 || two)) $('span', t).prepend(Object.assign(document.createElement('div'), { className: 'calc', textContent: (m > 1 ? `${n}×${m}` : `${n}点`) + (two ? 'を山分け' : '') }));
    });
    if (any) { f.classList.remove('f'); void f.offsetWidth; f.classList.add('f'); buzz(); thunder(); later(() => r.classList.remove('shake'), 900); } else chirp();
    later(done, any ? 3000 : 2200);
  }, 2200);
}
function pResult(live) {
  if (live) return reveal(() => pResult(false));
  const r = $('#res'), any = g.hit.length > 0;
  r.className = 's art party ' + (any ? 'hit' : 'safe'); show('res'); lives(RL, true); $('#res .tiles').innerHTML = '';
  const text = () => {
    r.style.backgroundImage = `url(img/${any ? 'zapped' : 'safe'}.jpg)`;
    $('#res .big').textContent = any ? 'ビリビリ！' : '全員セーフ';
    $('#res .tiles').innerHTML = g.trap.slice().sort((a, b) => a - b).map(n => { const h = g.hit.some(i => g.pick[i] === n); return tile((n - 1) % 12 + 1, 'zap' + (h ? ' bird' : ''), h ? '命中' : '空').replace(/<b>\d+/, `<b>${n}`); }).join('');
    $('#res .lead').textContent = (g.bluff ? `${g.say}番の宣言は${g.truth ? '本当' : 'うそ'}でした。` : '') + (any ? 'ビリビリした人は点が半分、命が1つ減りました。' : '') + (g.out.length ? `${san(g.out.map(i => g.names[i]))}は脱落。` + (g.win === null ? '次から予想で復活をねらえます。' : '') : '') + (g.back.length ? g.back.map(i => `${g.names[i]}さんは予想が当たり、${g.names[g.bet[i]]}さんと同じ${g.pts[i]}点で復活！`).join('') : '') + (g.goal && g.win === null && g.draw0 ? `首位が${g.goal}点以上で同点なので、もう1戦。` : '');
  };
  $('#bNext').textContent = g.win !== null ? '結果を見る' : '次の戦いへ'; $('#bHome').hidden = true;
  text(); $('#bNext').disabled = false;
}
function pFinish() {
  const r = $('#res'), S3 = g.set3;
  if (g.phase === 'result') { if (S3) endSetP(g); else g.phase = 'end'; save('game', g.phase === 'end' ? null : g); }
  const more = g.phase === 'setend';
  r.className = 's art party'; r.style.backgroundImage = 'url(img/safe.jpg)'; show('res'); lives(RL, S3 ? 'sum' : true); $('#res .tiles').innerHTML = '';
  const dr = g.win < 0; $('#res .big').textContent = dr ? '引き分け' : '勝負あり'; $('#res .lead').textContent = dr ? `${g.fin ? '3周が終わりました' : '雲が無くなりました'}。${san(g.draw.map(i => g.names[i]))}が、点数もビリビリも同じでした。` : `${g.names[g.win]}さんの勝ち。` + (g.dry ? `${g.fin ? '3周が終わり' : '雲が無くなり'}、点数がいちばん多い人です。` : g.reach ? `${g.goal}点に届きました。` : '最後まで生き残りました。');
  if (S3) {
    const mx = Math.max(...g.sum), top = san(g.names.filter((_, i) => g.sum[i] === mx)), tie = g.sum.filter(v => v === mx).length > 1;
    if (more) { $('#res .big').textContent = `第${g.set}セット`; $('#res .lead').textContent = (dr ? '1位は同点でした。' : `1位は${g.names[g.win]}さん。`) + `合計の首位は${top}、${mx}点です。`; }
    else { $('#res .big').textContent = tie ? '引き分け' : '勝負あり'; $('#res .lead').textContent = tie ? `${top}が、3セットの合計${mx}点で並びました。` : `${top}の勝ち。3セットの合計は${mx}点です。`; }
  }
  $('#bNext').textContent = more ? `第${g.set + 1}セットへ` : '同じメンバーでもう一度'; $('#bNext').disabled = false; $('#bHome').hidden = more; chirp();
}
function pNext() {
  if (g.phase === 'setend') return begin(again(g, g.set, g.sum));
  if (g.phase === 'end') return begin(again(g, 0, Array(g.P).fill(0)));
  if (g.win !== null) return pFinish();
  g.turn++; deal(g); persist(); enter();
}
const pTake = () => { if (g.phase === 'pTell') { g.phase = 'pPick'; persist(); } pPick(); };
// 雷の雲が見える画面（宣言を選ぶ途中）で読み直したら、鬼に渡すところからやり直す
const pEnter = () => { if (g.phase === 'pSay') g.phase = 'pOni'; ({ pOni: pCover, pTell, pPick, pBet, pCount, result: () => pResult(false), setend: pFinish })[g.phase](); };

/* 設定 */
function drawParty() {
  $('#pnames').replaceChildren(...Array.from({ length: opt.P }, (_, i) => {
    const l = document.createElement('label'), x = document.createElement('input');
    l.textContent = `${i + 1}人目`; x.maxLength = 8; x.autocomplete = 'off'; x.value = opt.pn[i] || ''; x.oninput = () => { opt.pn[i] = x.value; save('opt', opt); }; l.append(x); return l;
  }));
  drawOpt();
}
$$('[data-k=P]').forEach(b => b.addEventListener('click', () => { [opt.N, opt.pg] = AUTO[opt.P]; save('opt', opt); drawParty(); }));
$('#bParty').onclick = () => { drawParty(); open('psetup'); };
$('#bPGo').onclick = () => { history.replaceState({ s: 'game' }, ''); begin(newParty(opt, Math.random() * opt.P | 0)); };
