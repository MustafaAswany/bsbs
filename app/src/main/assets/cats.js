// Cat fit: squishy cats are the puzzle pieces. Fill the rug; cats with a wish (sun, pillow, a buddy)
// give the stars. One file, no dependencies: CatsGame.mount(host, options) returns { destroy }.
(function (root) {
  'use strict';

  // ---------------------------------------------------------------- geometry
  const K = (x, y) => x + ',' + y;
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const norm = (cs) => { const mx = Math.min(...cs.map((c) => c[0])); const my = Math.min(...cs.map((c) => c[1])); return cs.map((c) => [c[0] - mx, c[1] - my]); };
  const rot = (cs) => { const h = Math.max(...cs.map((c) => c[1])); return norm(cs.map((c) => [h - c[1], c[0]])); };
  const dims = (cs) => [Math.max(...cs.map((c) => c[0])) + 1, Math.max(...cs.map((c) => c[1])) + 1];
  const rowMajor = (a, b) => a[1] - b[1] || a[0] - b[0];
  const keyOf = (cs) => cs.slice().sort(rowMajor).join('|');
  // the same level number always gives the same puzzle, for everyone
  function mulberry(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function connected(cells) {
    if (!cells.length) return false;
    const keys = new Set(cells.map((c) => K(c[0], c[1])));
    const seen = new Set([K(cells[0][0], cells[0][1])]); const todo = [cells[0]];
    while (todo.length) { const c = todo.pop(); for (const d of N4) { const k = K(c[0] + d[0], c[1] + d[1]); if (keys.has(k) && !seen.has(k)) { seen.add(k); todo.push([c[0] + d[0], c[1] + d[1]]); } } }
    return seen.size === keys.size;
  }

  // ---------------------------------------------------------------- levels
  const SIZES = [[3, 3], [4, 3], [4, 4], [4, 4], [5, 4], [5, 5], [5, 5], [6, 5]];
  const SHAPES = ['corners', 'ell', 'donut', 'stairs', 'you', 'plus', 'nibble', 'rect'];
  // The outline of the rug: a different silhouette every level once the basics are learnt.
  function rugShape(kind, w, h, rnd) {
    const all = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) all.push([x, y]);
    const flipX = rnd() < 0.5; const flipY = rnd() < 0.5;
    const fx = (x) => (flipX ? w - 1 - x : x); const fy = (y) => (flipY ? h - 1 - y : y);
    let cut = () => false;
    if (kind === 'corners') { const n = 2 + Math.floor(rnd() * 3); const cs = [[0, 0], [w - 1, h - 1], [w - 1, 0], [0, h - 1]].slice(0, n); cut = (x, y) => cs.some((c) => c[0] === fx(x) && c[1] === fy(y)); }
    if (kind === 'ell') { const bw = Math.floor(w / 2); const bh = Math.floor(h / 2); cut = (x, y) => fx(x) >= w - bw && fy(y) < bh; }
    if (kind === 'donut') { const x0 = Math.floor((w - 1) / 2); const x1 = Math.ceil((w - 1) / 2); const y0 = Math.floor((h - 1) / 2); const y1 = Math.ceil((h - 1) / 2); cut = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1; }
    if (kind === 'stairs') { const s = Math.min(w, h) >= 6 ? 3 : 2; cut = (x, y) => fx(x) + fy(y) < s || (w - 1 - fx(x)) + (h - 1 - fy(y)) < s - 1; }
    if (kind === 'you') { const bh = Math.max(1, Math.floor(h / 2) - 1); cut = (x, y) => x >= 2 && x <= w - 3 && fy(y) < bh; }
    if (kind === 'plus') { const c = Math.max(1, Math.floor(Math.min(w, h) / 3) - (Math.min(w, h) < 6 ? 0 : 0)); const cc = Math.min(c, 2); cut = (x, y) => (x < cc || x >= w - cc) && (y < cc || y >= h - cc); }
    let cells = all.filter((c) => !cut(c[0], c[1]));
    if (kind === 'nibble') {
      let holes = 2 + Math.floor(rnd() * 4);
      for (let tries = 0; holes > 0 && tries < 80; tries++) {
        const keys = new Set(cells.map((c) => K(c[0], c[1])));
        const edge = cells.filter((c) => N4.some((d) => !keys.has(K(c[0] + d[0], c[1] + d[1]))));
        const pick = edge[Math.floor(rnd() * edge.length)];
        const rest = cells.filter((c) => c !== pick);
        if (connected(rest)) { cells = rest; holes--; }
      }
    }
    return cells.length >= 12 && connected(cells) ? cells : all;
  }
  // Cuts the rug into cats: grow a piece from the most cornered free cell, then fold leftovers into a neighbour.
  function partition(cells, sizes, minS, maxS, rnd) {
    const id = new Map(); cells.forEach((c) => id.set(K(c[0], c[1]), -1));
    const pieces = []; let free = cells.length;
    while (free > 0) {
      let seed = null; let low = 99;
      for (const c of cells) {
        if (id.get(K(c[0], c[1])) !== -1) continue;
        let nb = 0; for (const d of N4) if (id.get(K(c[0] + d[0], c[1] + d[1])) === -1) nb++;
        const score = nb + rnd() * 0.9;
        if (score < low) { low = score; seed = c; }
      }
      const want = sizes[Math.floor(rnd() * sizes.length)]; const pi = pieces.length; const pc = [seed];
      id.set(K(seed[0], seed[1]), pi); free--;
      while (pc.length < want) {
        const edge = [];
        for (const c of pc) for (const d of N4) { const x = c[0] + d[0]; const y = c[1] + d[1]; if (id.get(K(x, y)) === -1) edge.push([x, y]); }
        if (!edge.length) break;
        const nc = edge[Math.floor(rnd() * edge.length)];
        if (id.get(K(nc[0], nc[1])) !== -1) continue;
        id.set(K(nc[0], nc[1]), pi); pc.push(nc); free--;
      }
      pieces.push(pc);
    }
    for (let guard = 0; guard < 60; guard++) {
      const pi = pieces.findIndex((p) => p.length && p.length < minS);
      if (pi < 0) break;
      const near = new Set();
      for (const c of pieces[pi]) for (const d of N4) { const j = id.get(K(c[0] + d[0], c[1] + d[1])); if (j !== undefined && j !== pi) near.add(j); }
      const fit = [...near].filter((j) => pieces[j].length + pieces[pi].length <= maxS).sort((a, b) => pieces[a].length - pieces[b].length);
      if (!fit.length) return null;
      for (const c of pieces[pi]) { pieces[fit[0]].push(c); id.set(K(c[0], c[1]), fit[0]); }
      pieces[pi] = [];
    }
    const out = pieces.filter((p) => p.length);
    if (out.length < 3 || out.some((p) => p.length < minS || p.length > maxS)) return null;
    // long straight cats are dull: at most one bar of four or more
    const bars = out.filter((p) => p.length >= 4 && (dims(norm(p))[0] === 1 || dims(norm(p))[1] === 1)).length;
    return bars > 1 ? null : out;
  }
  const COLORS = [{ b: '#f2a35a', p: '#d9772e' }, { b: '#a9b2bc', p: '#6f7983' }, { b: '#3d3644', p: '#26212b', dark: 1 }, { b: '#f7f1e8', p: '#e9a25c' }, { b: '#ecd2a8', p: '#c79a62' }, { b: '#a8744f', p: '#6d4630', dark: 1 }, { b: '#f7f1e8', p: '#3d3644' }];
  const PALS = {
    classic: COLORS,
    candy: [{ b: '#f7b7c8', p: '#e8799a' }, { b: '#b9e3d6', p: '#6fbfa6' }, { b: '#cdbff2', p: '#9a84db' }, { b: '#fff3d6', p: '#f2b765' }, { b: '#bcd9f5', p: '#76a9de' }, { b: '#f9cfa8', p: '#e89a5a' }, { b: '#fdfbf7', p: '#e8799a' }],
    mono: [{ b: '#f7f4ee', p: '#2f2a33' }, { b: '#2f2a33', p: '#16131a', dark: 1 }, { b: '#8f8a93', p: '#5e5964' }, { b: '#f7f4ee', p: '#8f8a93' }, { b: '#4a4450', p: '#2a2530', dark: 1 }, { b: '#d9d5cf', p: '#2f2a33' }, { b: '#f7f4ee', p: '#2f2a33' }]
  };
  const ROOMS = {
    warm: { bg: '#f6dcc4', ink: '#4a2f2a', btn: '#fff7ef', sh: '#e2b99a', floor: '#f3d2b4', fl: 'rgba(180,120,80,.12)', glow: '255,244,200', ga: 0.55, basket: '#ecc39d', bl: '#d9a77c' },
    night: { bg: '#2a2440', ink: '#f3ecff', btn: '#40376a', sh: '#191429', floor: '#332c50', fl: 'rgba(255,255,255,.06)', glow: '160,150,255', ga: 0.28, basket: '#3f3763', bl: '#5d5390' },
    mint: { bg: '#d9efe6', ink: '#24443c', btn: '#f6fffb', sh: '#a9d2c4', floor: '#cfe9df', fl: 'rgba(40,120,100,.12)', glow: '255,255,220', ga: 0.5, basket: '#b9dfd0', bl: '#8cc4b1' },
    candy: { bg: '#fbdde6', ink: '#5a2a3c', btn: '#fff6f9', sh: '#eab0c2', floor: '#f8d3de', fl: 'rgba(200,90,120,.12)', glow: '255,240,220', ga: 0.5, basket: '#f3bccb', bl: '#dd94aa' }
  };
  const PATS = ['solid', 'tabby', 'spots', 'bib', 'calico', 'socks'];
  const THEMES = [
    { rug: '#f3a7b6', line: '#f7bfca', edge: '#d4607a', grid: 'rgba(200,90,115,.35)' },
    { rug: '#a8dcd2', line: '#c6ece5', edge: '#4fa898', grid: 'rgba(60,140,125,.35)' },
    { rug: '#cdbff2', line: '#dfd5f8', edge: '#8a74cf', grid: 'rgba(110,90,190,.32)' },
    { rug: '#f7b9a0', line: '#fbd2c2', edge: '#d9775a', grid: 'rgba(200,100,70,.32)' },
    { rug: '#b5d6f2', line: '#d0e6f8', edge: '#5d95c9', grid: 'rgba(70,120,180,.32)' }
  ];
  const WEAVES = ['zigzag', 'stripes', 'dots', 'checks'];

  // lv: the level the player sees; d: 0 easy, 1 medium, 2 hard. n is the stage of the medium ladder it borrows.
  function genLevel(lv, d) {
    d = d == null ? 1 : d;
    const n = d === 0 ? (lv <= 4 ? lv : 4 + ((lv - 5) % 3)) : d === 2 ? lv + 7 : lv;
    const size = n <= SIZES.length ? SIZES[n - 1] : [Math.min(7, 5 + Math.floor((n - 5) / 5) + (n % 2)), Math.min(7, 5 + Math.floor((n - 5) / 5))];
    const w = size[0]; const h = size[1];
    const sizes = n <= 2 || d === 0 ? [2, 3, 3, 4] : n <= 7 ? [3, 3, 4, 4, 5] : [3, 4, 4, 5, 5, 6];
    const minS = n <= 7 ? 2 : 3; const maxS = n <= 2 || d === 0 ? 4 : n <= 7 ? 5 : 6;
    const kind = n < 6 ? 'rect' : SHAPES[(lv + 2 + d * 3) % SHAPES.length];
    let rnd = null; let cells = null; let sol = null;
    for (let attempt = 0; attempt < 500 && !sol; attempt++) {
      rnd = mulberry(d * 1000003 + lv * 10007 + attempt * 31 + 17);
      cells = rugShape(kind, w, h, rnd);
      sol = partition(cells, sizes, attempt < 400 ? minS : 1, maxS, rnd);
    }
    if (!sol) sol = cells.map((c) => [c]);
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const shuffle = (list) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
    const cell = {}; cells.forEach((c) => { cell[K(c[0], c[1])] = { sun: 0, pillow: 0, toy: 0 }; });
    const owner = new Map(); sol.forEach((pc, i) => pc.forEach((c) => owner.set(K(c[0], c[1]), i)));
    const cats = sol.map((pc) => ({ cells: norm(pc), sol: pc.map((c) => c.slice()), ci: Math.floor(rnd() * 7), pat: pick(PATS), seed: rnd() * 1000, wish: null, buddy: 0, pitch: 0.8 + rnd() * 0.5 }));

    // wishes are read off the hidden solution, so three stars are always possible
    let wishes = n < 3 ? 0 : n === 3 ? 1 : Math.min(Math.ceil(cats.length * 0.6), d === 0 ? 2 : 1 + Math.floor(n / 3));
    let pair = 1;
    const give = (i, kind2) => {
      const c = cats[i];
      if (kind2 === 'buddy') {
        const near = new Set();
        for (const q of c.sol) for (const d of N4) { const j = owner.get(K(q[0] + d[0], q[1] + d[1])); if (j !== undefined && j !== i && !cats[j].wish) near.add(j); }
        if (!near.size) return false;
        const j = pick([...near]); c.wish = cats[j].wish = 'buddy'; c.buddy = cats[j].buddy = pair++; wishes -= 2; return true;
      }
      const at = pick(c.sol); cell[K(at[0], at[1])][kind2] = 1; c.wish = kind2; wishes--; return true;
    };
    const order = shuffle(cats.map((x, i) => i));
    if (n === 5) give(order[0], 'pillow');
    if (n === 7) give(order[0], 'buddy');
    for (const i of order) {
      if (wishes <= 0) break;
      if (cats[i].wish) continue;
      const r = rnd();
      if (n >= 7 && r < 0.3 && wishes >= 2 && pair <= 2 && give(i, 'buddy')) continue;
      give(i, n >= 5 && r > 0.62 ? 'pillow' : 'sun');
    }
    if (n >= 6) { // a few spots nobody asked for
      const bare = shuffle(cells.filter((c) => { const s = cell[K(c[0], c[1])]; return !s.sun && !s.pillow; }));
      const extra = Math.min(bare.length, Math.floor(rnd() * 3));
      for (let i = 0; i < extra; i++) cell[K(bare[i][0], bare[i][1])][rnd() < 0.6 ? 'sun' : 'pillow'] = 1;
    }
    if (n >= 4) { // clutter to tidy away first
      const count = n === 4 ? 2 : Math.min(5, 1 + Math.floor(n / 4));
      shuffle(cells.slice()).slice(0, count).forEach((c) => { cell[K(c[0], c[1])].toy = 1 + Math.floor(rnd() * 3); });
    }
    cats.forEach((c) => { for (let r = Math.floor(rnd() * 4); r > 0; r--) c.cells = rot(c.cells); });
    return { n: lv, d, stage: n, w, h, cells, cell, cats: shuffle(cats), theme: THEMES[(lv - 1) % THEMES.length], weave: WEAVES[(lv - 1) % WEAVES.length] };
  }

  // ---------------------------------------------------------------- solver
  // Can the cats in `rem` exactly fill what is still empty? Row by row: the first empty cell must be
  // covered by the first cell of some cat, so every branch is forced. ok: true / false / null (gave up).
  // accept(moves), when given, can turn down a complete filling (a cat without its wish) and the search goes on.
  function solve(cells, isFilled, rem, limit, accept) {
    const order = cells.slice().sort(rowMajor);
    const idx = new Map(); order.forEach((c, i) => idx.set(K(c[0], c[1]), i));
    const filled = order.map((c) => (isFilled(c[0], c[1]) ? 1 : 0));
    const opts = rem.map((p) => {
      const seen = new Set(); const list = []; let cs = norm(p.cells);
      for (let r = 0; r < 4; r++) {
        const s = cs.slice().sort(rowMajor); const key = s.join('|');
        if (!seen.has(key)) { seen.add(key); list.push({ cells: cs, ax: s[0][0], ay: s[0][1] }); }
        cs = rot(cs);
      }
      // same-shaped cats are interchangeable for filling, but not once one of them has a wish of its own
      return { p, list, key: [...seen].sort()[0] + (accept && p.wish ? '#' + p.i : '') };
    });
    const used = opts.map(() => false); const moves = []; let nodes = 0; let cut = false;
    const rec = (from) => {
      let e = from; while (e < order.length && filled[e]) e++;
      if (e === order.length) return !accept || accept(moves);
      if (++nodes > limit) { cut = true; return false; }
      const ex = order[e][0]; const ey = order[e][1]; const tried = new Set();
      for (let i = 0; i < opts.length; i++) {
        if (used[i] || tried.has(opts[i].key)) continue;
        tried.add(opts[i].key);
        for (const o of opts[i].list) {
          const gx = ex - o.ax; const gy = ey - o.ay; const at = []; let fits = true;
          for (const c of o.cells) { const j = idx.get(K(gx + c[0], gy + c[1])); if (j === undefined || filled[j]) { fits = false; break; } at.push(j); }
          if (!fits) continue;
          at.forEach((j) => { filled[j] = 1; }); used[i] = true; moves.push({ p: opts[i].p, cells: o.cells, gx, gy });
          if (rec(e + 1)) return true;
          if (cut) return false;
          moves.pop(); used[i] = false; at.forEach((j) => { filled[j] = 0; });
        }
      }
      return false;
    };
    const ok = rec(0);
    return { ok: cut ? null : ok, moves: ok ? moves : [] };
  }

  // ---------------------------------------------------------------- the game
  const CSS = `
.catsg{position:relative;display:flex;flex-direction:column;width:100%;height:100%;min-height:320px;background:var(--cg-bg);color:var(--cg-ink);border-radius:18px;overflow:hidden;user-select:none;-webkit-user-select:none;text-align:start;line-height:1.4}
.catsg *{box-sizing:border-box}
.catsg-bar{display:flex;align-items:center;gap:8px;padding:8px 10px}
.catsg-bar h2{font-size:22px;margin:0 4px;font-weight:800;line-height:1;white-space:nowrap}
.catsg-sp{flex:1}
.catsg button{font:inherit;font-weight:700;border:0;border-radius:13px;min-height:40px;min-width:40px;padding:0 10px;background:var(--cg-btn);color:var(--cg-ink);box-shadow:0 3px 0 var(--cg-sh);cursor:pointer;display:inline-grid;place-items:center}
.catsg button:active{transform:translateY(2px);box-shadow:0 1px 0 var(--cg-sh)}
.catsg button:focus-visible{outline:3px solid #e8798f;outline-offset:2px}
.catsg button:disabled{opacity:.35;cursor:default}
.catsg button svg{width:21px;height:21px;display:block}
.catsg button.off{opacity:.45}
.catsg-lvl{display:flex;align-items:center;background:var(--cg-btn);border-radius:99px;box-shadow:0 2px 0 var(--cg-sh);padding:2px;direction:ltr}
.catsg-lvl b{min-width:78px;text-align:center;font-size:15px;white-space:nowrap}
.catsg-lvl button{min-width:34px;min-height:34px;box-shadow:none;background:transparent;padding:0;font-size:20px;line-height:1}
.catsg-lvl button:active{box-shadow:none}
.catsg-best{display:flex;gap:1px;direction:ltr}
.catsg-best svg{width:17px;height:17px}
.catsg-stage{position:relative;flex:1;min-height:0}
.catsg-stage canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none}
.catsg-tip{padding:6px 12px 9px;text-align:center;font-size:13.5px;min-height:36px;transition:background .2s}
.catsg-tip.warn{background:#ffe2a6;color:#4a2f2a;font-weight:700}
.catsg-win{position:absolute;inset:0;display:none;place-items:center;background:#00000066;z-index:5}
.catsg-win.on{display:flex}
.catsg-win>*{margin:auto;flex:none}
.catsg-win.solid{background:var(--cg-bg)}
.catsg-win{overflow:auto;padding:10px 0}
.catsg-home{width:min(380px,90%);text-align:center}
.catsg-home h3{font-size:44px;margin:0;font-weight:800;line-height:1.1}
.catsg-home p{margin:2px 0 14px;opacity:.8}
.catsg .catsg-diff{display:grid;grid-template-columns:1fr auto;align-items:center;gap:0 10px;width:100%;margin:0 0 10px;padding:10px 16px;text-align:start;min-height:64px;border-radius:18px}
.catsg-diff b{font-size:20px;font-weight:800}
.catsg-diff small{grid-column:1;font-weight:500;font-size:13px;opacity:.8}
.catsg-diff em{grid-row:1/3;grid-column:2;font-style:normal;font-size:13px;background:var(--cg-bg);border-radius:99px;padding:3px 10px;white-space:nowrap}
.catsg-card.catsg-set{width:min(600px,95%);text-align:start;padding:16px 22px}
.catsg-set h3{text-align:center}
.catsg-set h4{margin:9px 0 5px;font-size:14px;font-weight:700;opacity:.85}
.catsg-chips{display:flex;flex-wrap:wrap;gap:7px}
.catsg .catsg-chip{display:inline-flex;gap:6px;align-items:center;min-height:34px;padding:0 12px;font-size:14px;background:var(--cg-bg);box-shadow:none;border:2px solid transparent}
.catsg .catsg-chip.sel{border-color:#e8798f;background:var(--cg-btn)}
.catsg-chip i{width:16px;height:16px;border-radius:50%;border:1.5px solid #0003;flex:none}
.catsg-set .catsg-acts{margin-top:12px}
.catsg-set h3{font-size:22px;margin:0}
.catsg-groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:0 18px}
.catsg-card{background:var(--cg-btn);border-radius:26px;padding:22px 26px;text-align:center;box-shadow:0 9px 0 var(--cg-sh),0 30px 60px #0003;width:min(330px,88%);animation:catsg-pop .45s cubic-bezier(.3,1.6,.5,1)}
.catsg-card h3{font-size:28px;margin:0 0 4px;line-height:1.15;font-weight:800}
.catsg-card p{margin:0 0 14px;font-size:14.5px}
.catsg-stars{display:flex;justify-content:center;gap:6px;margin:6px 0 10px;direction:ltr}
.catsg-stars svg{width:44px;height:44px}
.catsg-acts{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
.catsg .catsg-go{background:#e8798f;color:#fff;box-shadow:0 4px 0 #b9506a;font-size:17px;padding:0 20px;min-height:44px}
.catsg .catsg-go:active{box-shadow:0 1px 0 #b9506a}
@keyframes catsg-pop{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}
@media(max-width:520px){.catsg-bar{gap:5px;padding:8px 6px}.catsg-bar h2{display:none}.catsg-lvl b{min-width:66px;font-size:14px}.catsg button{min-width:38px;padding:0 8px}.catsg-best{display:none}}
@media(prefers-reduced-motion:reduce){.catsg-card{animation:none}}`;
  const ICON = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l8-7 8 7"/><path d="M6 10v9h12v-9"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/></svg>',
    hint: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1.1 2h5c.1-.8.5-1.5 1.1-2A6 6 0 0 0 12 3z"/></svg>',
    redo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v4h4"/></svg>',
    music: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 17.5V5l11-2v12.5a3 3 0 1 1-2-2.8V7.3l-7 1.3v8.9a3 3 0 1 1-2-2.8z"/></svg>',
    sound: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'
  };
  const starSvg = (on) => `<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5L2.5 9.3l6.6-.8z" fill="${on ? '#ffc94a' : 'rgba(140,120,110,.22)'}" stroke="${on ? '#e09a1a' : 'rgba(140,120,110,.45)'}" stroke-width="1.5" stroke-linejoin="round"/></svg>`;

  function mount(host, options) {
    const opt = options || {};
    const T = (ar, en) => (opt.t ? opt.t(ar, en) : opt.lang === 'en' ? en : ar);
    const doc = host.ownerDocument;
    if (!doc.getElementById('catsg-css')) { const st = doc.createElement('style'); st.id = 'catsg-css'; st.textContent = CSS; doc.head.appendChild(st); }
    const el = (tag, cls, html) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
    const btn = (cls, html, label, fn) => { const b = el('button', cls, html); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label); b.addEventListener('click', fn); return b; };

    // ---- saved progress
    const store = opt.store || {
      load() { try { return JSON.parse(localStorage.getItem('bsbs-1') || '{}'); } catch (e) { return {}; } },
      save(data) { try { localStorage.setItem('bsbs-1', JSON.stringify(data)); } catch (e) { /* the game works without it */ } }
    };
    const saved = store.load() || {};
    saved.prog = saved.prog || {};
    [0, 1, 2].forEach((d) => { saved.prog[d] = saved.prog[d] || { top: 1, level: 1, stars: {} }; });
    let diff = saved.d === 0 || saved.d === 2 ? saved.d : 1;
    const prog = () => saved.prog[diff];
    let top = 1; let level = 1; // top: the furthest level that is open in this difficulty
    const pickDiff = (d) => { diff = d; top = Math.max(1, prog().top || 1); level = Math.min(top, Math.max(1, prog().level || top)); };
    let soundOn = saved.sound != null ? !!saved.sound : opt.sound !== false;
    let musicOn = !!saved.music;
    const persist = () => { const g0 = prog(); g0.top = top; g0.level = level; saved.d = diff; saved.sound = soundOn; saved.music = musicOn; store.save(saved); };
    const look = (key) => (key === 'sound' ? soundOn : key === 'music' ? musicOn : saved[key] != null ? saved[key] : { room: 'warm', pal: 'classic', eyes: 'round', rug: 'auto', style: 'jelly', decor: true }[key]);
    const room = () => ROOMS[look('room')] || ROOMS.warm;
    const pal = () => PALS[look('pal')] || PALS.classic;

    // ---- the frame
    const rootEl = el('div', 'catsg');
    const bar = el('div', 'catsg-bar');
    const lvlBox = el('div', 'catsg-lvl'); const lvlText = el('b');
    const prevB = btn('', '‹', T('المستوى اللي قبله', 'Previous level'), () => go(level - 1));
    const nextB = btn('', '›', T('المستوى اللي بعده', 'Next level'), () => go(level + 1));
    lvlBox.append(prevB, lvlText, nextB);
    const bestBox = el('div', 'catsg-best');
    const homeB = btn('', ICON.home, T('اختيار المستوى', 'Choose difficulty'), () => { wake(); home(); });
    const hintB = btn('', ICON.hint, T('تلميح', 'Hint'), () => { wake(); hint(); });
    const redoB = btn('', ICON.redo, T('ابدأ المستوى من الأول', 'Restart the level'), () => { wake(); startLevel(); mrrp(1); });
    const gearB = btn('', ICON.gear, T('الإعدادات', 'Settings'), () => { wake(); settings(false); });
    homeB.dataset.act = 'home'; hintB.dataset.act = 'hint'; redoB.dataset.act = 'redo'; gearB.dataset.act = 'settings';
    bar.append(homeB, lvlBox, bestBox, el('span', 'catsg-sp'), hintB, redoB, gearB);
    const stage = el('div', 'catsg-stage'); const cv = el('canvas'); stage.append(cv);
    const tip = el('div', 'catsg-tip');
    const winBox = el('div', 'catsg-win');
    rootEl.append(bar, stage, tip, winBox);
    host.replaceChildren(rootEl);
    const g = cv.getContext('2d');
    const applyLook = () => { const r = room(); rootEl.style.setProperty('--cg-bg', r.bg); rootEl.style.setProperty('--cg-ink', r.ink); rootEl.style.setProperty('--cg-btn', r.btn); rootEl.style.setProperty('--cg-sh', r.sh); if (opt.onLook) { try { opt.onLook(r); } catch (e) { /* the host's business */ } } };
    const sheet = (node, solid) => { winBox.replaceChildren(node); winBox.classList.toggle('solid', !!solid); winBox.classList.add('on'); };
    const closeSheet = () => winBox.classList.remove('on');
    const DIFFS = [['سهل', 'Easy', 'سجادة صغيرة وقطط صغيرة', 'A small rug and small cats'], ['متوسط', 'Medium', 'السجادة بتكبر وشكلها بيتغير', 'The rug grows and changes shape'], ['صعب', 'Hard', 'سجادة كبيرة وطلبات كتير من الأول', 'A big rug and many wishes from the start']];
    function home() {
      const box = el('div', 'catsg-home');
      const h3 = el('h3'); h3.textContent = opt.title || T('بسبس', 'Bsbs'); const sub = el('p'); sub.textContent = T('اختار المستوى اللي يناسبك', 'Pick your difficulty');
      box.append(h3, sub);
      DIFFS.forEach((x, d) => {
        const b = el('button', 'catsg-diff'); b.type = 'button'; b.dataset.diff = String(d);
        const name = el('b'); name.textContent = T(x[0], x[1]); const desc = el('small'); desc.textContent = T(x[2], x[3]); const at = el('em'); at.textContent = T('مستوى', 'Level') + ' ' + (saved.prog[d].top || 1);
        b.append(name, at, desc);
        b.addEventListener('click', () => { wake(); pickDiff(d); persist(); startLevel(); mrrp(1.1); });
        box.append(b);
      });
      const acts = el('div', 'catsg-acts'); const sb = btn('', '', T('الإعدادات', 'Settings'), () => { wake(); settings(true); }); sb.textContent = T('الإعدادات', 'Settings'); sb.dataset.act = 'settings';
      acts.append(sb); box.append(acts);
      sheet(box, true);
    }
    function settings(fromHome) {
      const card = el('div', 'catsg-card catsg-set'); const h3 = el('h3'); h3.textContent = T('الإعدادات', 'Settings'); const groups = el('div', 'catsg-groups'); card.append(h3, groups);
      const group = (label, key, items) => {
        const h4 = el('h4'); h4.textContent = label; const row = el('div', 'catsg-chips');
        items.forEach((it) => {
          const b = el('button', 'catsg-chip' + (look(key) === it[0] ? ' sel' : '')); b.type = 'button'; b.dataset.set = key + ':' + it[0];
          if (it[2]) { const dot = el('i'); dot.style.background = it[2]; b.append(dot); }
          b.append(doc.createTextNode(it[1]));
          b.addEventListener('click', () => {
            wake();
            if (key === 'sound') soundOn = it[0]; else if (key === 'music') { musicOn = it[0]; } else saved[key] = it[0];
            persist(); applyLook(); if (key === 'music') music(); if (key === 'sound' && soundOn) meow(1, 0.3);
            row.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel')); b.classList.add('sel');
          });
          row.append(b);
        });
        const box = el('div'); box.append(h4, row); groups.append(box);
      };
      group(T('شكل البرنامج', 'Room'), 'room', [['warm', T('دافي', 'Warm'), ROOMS.warm.floor], ['night', T('ليل', 'Night'), ROOMS.night.floor], ['mint', T('نعناع', 'Mint'), ROOMS.mint.floor], ['candy', T('وردي', 'Pink'), ROOMS.candy.floor]]);
      group(T('ألوان القطط', 'Cat colours'), 'pal', [['classic', T('طبيعية', 'Natural'), '#f2a35a'], ['candy', T('حلويات', 'Candy'), '#cdbff2'], ['mono', T('أبيض وأسود', 'Black and white'), '#2f2a33']]);
      group(T('ستايل القطط', 'Cat style'), 'style', [['jelly', T('جيلي', 'Jelly')], ['flat', T('سادة', 'Flat')]]);
      group(T('عيون القطط', 'Cat eyes'), 'eyes', [['round', T('مدوّرة', 'Round')], ['big', T('كبيرة', 'Big')], ['dot', T('نقطة', 'Dots')]]);
      group(T('السجادة', 'Rug'), 'rug', [['auto', T('بتتغير كل مستوى', 'Changes every level')]].concat(THEMES.map((th, i) => [i, T(['وردي', 'تركواز', 'بنفسجي', 'مشمشي', 'سماوي'][i], ['Pink', 'Teal', 'Violet', 'Apricot', 'Sky'][i]), th.rug])));
      group(T('ديكور الأوضة', 'Room decor'), 'decor', [[true, T('ظاهر', 'Shown')], [false, T('مخفي', 'Hidden')]]);
      group(T('أصوات القطط', 'Cat sounds'), 'sound', [[true, T('شغّالة', 'On')], [false, T('مقفولة', 'Off')]]);
      group(T('الموسيقى', 'Music'), 'music', [[true, T('شغّالة', 'On')], [false, T('مقفولة', 'Off')]]);
      const acts = el('div', 'catsg-acts'); const ok = btn('catsg-go', '', T('تمام', 'Done'), () => (fromHome ? home() : closeSheet())); ok.textContent = T('تمام', 'Done'); ok.dataset.act = 'done';
      const reset = btn('', '', T('رجّع الإعدادات للأصل', 'Reset to default'), () => {
        wake(); ['room', 'pal', 'eyes', 'rug', 'style', 'decor'].forEach((k) => { delete saved[k]; });
        soundOn = opt.sound !== false; musicOn = false; persist(); applyLook(); music(); settings(fromHome);
      });
      reset.textContent = T('رجّع الإعدادات للأصل', 'Reset to default'); reset.dataset.act = 'reset';
      acts.append(reset, ok); card.append(acts);
      sheet(card, fromHome);
    }

    // ---- sound, all synthesized
    let AC = null; let master = null; let noise = null; let musicTimer = null; let beat = 0;
    function wake() {
      if (!AC) {
        try { AC = new (root.AudioContext || root.webkitAudioContext)(); } catch (e) { return; }
        master = AC.createGain(); master.gain.value = 0.55 * (opt.volume == null ? 1 : opt.volume); master.connect(AC.destination);
        noise = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
        const d = noise.getChannelData(0); let last = 0;
        for (let i = 0; i < d.length; i++) { const wn = Math.random() * 2 - 1; last = (last + 0.02 * wn) / 1.02; d[i] = last * 3.5; }
      }
      if (AC.state === 'suspended') AC.resume();
    }
    const env = (gn, t0, attack, peak, dur) => { gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(peak, t0 + attack); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); };
    function meow(p, vol) {
      if (!AC || !soundOn) return;
      const t0 = AC.currentTime; const d = 0.42 * (0.85 + Math.random() * 0.3);
      const o = AC.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(430 * p, t0); o.frequency.linearRampToValueAtTime(640 * p, t0 + d * 0.35); o.frequency.exponentialRampToValueAtTime(380 * p, t0 + d);
      const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3;
      f.frequency.setValueAtTime(800, t0); f.frequency.linearRampToValueAtTime(1900, t0 + d * 0.4); f.frequency.linearRampToValueAtTime(900, t0 + d);
      const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
      const gn = AC.createGain(); env(gn, t0, 0.05, vol || 0.35, d);
      o.connect(f); f.connect(lp); lp.connect(gn); gn.connect(master); o.start(t0); o.stop(t0 + d + 0.05);
    }
    function mrrp(p) {
      if (!AC || !soundOn) return;
      const t0 = AC.currentTime;
      const o = AC.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(360 * p, t0); o.frequency.exponentialRampToValueAtTime(620 * p, t0 + 0.16);
      const l = AC.createOscillator(); l.frequency.value = 32; const lg = AC.createGain(); lg.gain.value = 40 * p; l.connect(lg); lg.connect(o.frequency);
      const gn = AC.createGain(); env(gn, t0, 0.02, 0.22, 0.2); o.connect(gn); gn.connect(master); o.start(t0); l.start(t0); o.stop(t0 + 0.22); l.stop(t0 + 0.22);
    }
    function squish() {
      if (!AC || !soundOn) return;
      const t0 = AC.currentTime;
      const n = AC.createBufferSource(); n.buffer = noise; const f = AC.createBiquadFilter(); f.type = 'lowpass';
      f.frequency.setValueAtTime(900, t0); f.frequency.exponentialRampToValueAtTime(180, t0 + 0.2);
      const gn = AC.createGain(); env(gn, t0, 0.01, 0.5, 0.22); n.connect(f); f.connect(gn); gn.connect(master); n.start(t0); n.stop(t0 + 0.25);
      const o = AC.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(260, t0); o.frequency.exponentialRampToValueAtTime(80, t0 + 0.22);
      const g2 = AC.createGain(); env(g2, t0, 0.01, 0.35, 0.26); o.connect(g2); g2.connect(master); o.start(t0); o.stop(t0 + 0.3);
    }
    function purr(dur) {
      if (!AC || !soundOn) return;
      const t0 = AC.currentTime;
      const n = AC.createBufferSource(); n.buffer = noise; n.loop = true; const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
      const am = AC.createGain(); am.gain.value = 0.5; const l = AC.createOscillator(); l.frequency.value = 26; const lg = AC.createGain(); lg.gain.value = 0.5; l.connect(lg); lg.connect(am.gain);
      const gn = AC.createGain(); env(gn, t0, 0.15, 0.6, dur); n.connect(f); f.connect(am); am.connect(gn); gn.connect(master); n.start(t0); l.start(t0); n.stop(t0 + dur); l.stop(t0 + dur);
    }
    function pop() {
      if (!AC || !soundOn) return;
      const t0 = AC.currentTime; const o = AC.createOscillator(); o.frequency.setValueAtTime(500, t0); o.frequency.exponentialRampToValueAtTime(1400, t0 + 0.07);
      const gn = AC.createGain(); env(gn, t0, 0.005, 0.3, 0.1); o.connect(gn); gn.connect(master); o.start(t0); o.stop(t0 + 0.12);
    }
    function bell(fr, t0, vol, dur) {
      const o = AC.createOscillator(); o.type = 'triangle'; o.frequency.value = fr; const o2 = AC.createOscillator(); o2.frequency.value = fr * 2.01;
      const gn = AC.createGain(); env(gn, t0, 0.008, vol, dur); const g2 = AC.createGain(); g2.gain.value = 0.3; o.connect(gn); o2.connect(g2); g2.connect(gn); gn.connect(master);
      o.start(t0); o2.start(t0); o.stop(t0 + dur); o2.stop(t0 + dur);
    }
    function chime() { if (AC && soundOn) { const t0 = AC.currentTime; bell(880, t0, 0.14, 0.7); bell(1175, t0 + 0.09, 0.14, 0.9); } }
    function fanfare() {
      if (!AC || !soundOn) return;
      const t0 = AC.currentTime; [523, 659, 784, 1047, 1319].forEach((f, i) => bell(f, t0 + i * 0.11, 0.2, 1.4));
      later(() => meow(1.15, 0.3), 450); later(() => meow(0.9, 0.3), 700); later(() => purr(1.6), 900);
    }
    const SCALE = [392, 440, 523, 587, 659, 784, 880];
    function music() {
      clearInterval(musicTimer); musicTimer = null;
      if (!musicOn) return;
      musicTimer = setInterval(() => {
        if (!AC || !musicOn || doc.hidden) return;
        const t0 = AC.currentTime; beat++;
        if (beat % 2 || Math.random() < 0.5) bell(SCALE[Math.floor(Math.random() * SCALE.length)], t0, 0.07, 1.8);
        if (beat % 8 === 0) bell(196, t0, 0.06, 2.4);
      }, 300);
    }

    // ---- state
    let L = null; let P = []; let occ = {}; let parts = []; let won = false; let time = 0; let dead = false;
    let W = 0; let H = 0; let DPR = 1; let board = { ox: 0, oy: 0, cs: 50 }; let tray = { x: 0, y: 0, w: 0, h: 0 };
    let grab = null; let ghost = null; let stuck = false; let placedSeq = 0; let raf = 0; const timers = new Set();
    let hintsUsed = 0; // the stars: none used is three, one or two is two, more is one
    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); if (!dead) fn(); }, ms); timers.add(id); };
    const rand = (a, b) => a + Math.random() * (b - a);

    const TIPS = {
      1: ['اسحب كل قطة للسجادة لحد ما تتملي كلها. دوسة على القطة بتلفّها.', 'Drag each cat onto the rug until it is full. Tap a cat to turn it.'],
      2: ['مفيش وقت بيجري، خد راحتك. اللمبة بتساعدك لو وقفت، ومن غيرها بتاخد ٣ نجوم.', 'No clock here, take your time. The bulb helps when stuck; without it you get three stars.'],
      3: ['القطة اللي عليها علامة شمس لازم جزء منها يبقى فوق مربع شمس أصفر، وإلا المستوى مش هيخلص.', 'A cat with a sun badge must have part of it on a yellow sunbeam square, or the level will not finish.'],
      4: ['في لعب مرمية على السجادة: دوس عليها عشان تشيلها الأول.', 'There are toys on the rug: tap them away first.'],
      5: ['القطة اللي عليها علامة مخدة لازم جزء منها يبقى فوق مخدة زرقا.', 'A cat with a pillow badge must have part of it on a blue pillow.'],
      6: ['من هنا السجادة شكلها بيتغير كل مستوى.', 'From here on the rug changes shape every level.'],
      7: ['القطتين اللي عليهم قلب بنفس اللون أصحاب: لازم يبقوا لازقين في بعض.', 'Two cats with the same heart are buddies: they must touch.']
    };
    const HARD = ['شمس ومخدة = القطة عايزاهم تحتها · قلب = قطتين أصحاب يلزقوا في بعض · دوس على اللعب عشان تشيلها', 'Sun and pillow: the cat wants one under it · heart: two buddies must touch · tap toys away'];
    const tipOf = () => (diff === 1 ? TIPS[level] : diff === 0 ? TIPS[level <= 4 ? level : level === 6 ? 5 : level === 7 ? 6 : 0] : level === 1 ? HARD : null);
    const baseTip = () => { const x = tipOf() || ['اسحب القطط للسجادة · دوسة بتلف القطة · اللمبة بتساعدك لو وقفت', 'Drag cats onto the rug · tap to turn · the bulb helps when stuck']; return T(x[0], x[1]); };
    const say = (text, warn) => { tip.textContent = text; tip.classList.toggle('warn', !!warn); };

    function go(n) { if (n < 1 || n > top) return; wake(); level = n; persist(); startLevel(); mrrp(1.1); }
    function startLevel() {
      L = genLevel(level, diff); won = false; occ = {}; ghost = null; stuck = false; grab = null; parts = []; placedSeq = 0; hintsUsed = 0;
      winBox.classList.remove('on');
      P = L.cats.map((c, i) => ({ ...c, i, x: 0, y: 0, s: 0.6, ts: 0.6, tx: 0, ty: 0, placed: null, seq: 0, sq: 0, wob: 0, blink: rand(1, 5), drag: false, hmm: false, solKey: keyOf(c.sol) }));
      lvlText.textContent = T('مستوى', 'Level') + ' ' + level;
      prevB.disabled = level <= 1; nextB.disabled = level >= top;
      const st = prog().stars[level] || 0; bestBox.innerHTML = [0, 1, 2].map((i) => starSvg(i < st)).join('');
      say(baseTip());
      layout(true);
      P.forEach((p) => { p.y = H + 60; }); // the cats hop in from below
      if (level === 1 && diff < 2) { const p = P[0]; ghost = { p, cells: p.sol, until: Infinity }; p.cells = norm(p.sol); layoutTray(); }
    }
    function layout(snap) {
      const r = stage.getBoundingClientRect(); W = r.width; H = r.height; DPR = Math.min(2, root.devicePixelRatio || 1);
      cv.width = Math.max(1, Math.round(W * DPR)); cv.height = Math.max(1, Math.round(H * DPR));
      if (!L || W < 10 || H < 10) return;
      const wide = W > H * 1.15; const pad = 14; let bw; let bh;
      if (wide) { bw = W * 0.56 - pad * 2; bh = H - pad * 2; tray = { x: W * 0.56, y: pad, w: W * 0.44 - pad, h: H - pad * 2 }; } else { bh = H * 0.56 - pad; bw = W - pad * 2; tray = { x: pad, y: H * 0.56 + 4, w: W - pad * 2, h: H * 0.44 - pad }; }
      const cs = Math.max(18, Math.floor(Math.min(bw / (L.w + 0.6), bh / (L.h + 0.6), 84)));
      board = { cs, ox: wide ? pad + (bw - L.w * cs) / 2 : (W - L.w * cs) / 2, oy: wide ? (H - L.h * cs) / 2 : pad + (bh - L.h * cs) / 2 };
      layoutTray(snap);
      P.forEach((p) => { if (p.placed) { p.tx = board.ox + p.placed[0] * cs; p.ty = board.oy + p.placed[1] * cs; if (snap) { p.x = p.tx; p.y = p.ty; } } });
    }
    function layoutTray(snap) {
      const cs = board.cs; const list = P.filter((p) => !p.placed && !p.drag); let s = 0.78;
      for (let k = 0; k < 14; k++) {
        let x = 0; let y = 0; let rowH = 0; const gap = 14; const pos = [];
        for (const p of list) {
          const d = dims(p.cells); const pw = d[0] * cs * s; const ph = d[1] * cs * s;
          if (x + pw > tray.w - 24 && x > 0) { x = 0; y += rowH + gap + 8; rowH = 0; }
          pos.push([x, y, pw]); x += pw + gap + 6; rowH = Math.max(rowH, ph);
        }
        if (y + rowH > tray.h - 30 && k < 13) { s *= 0.9; continue; }
        const rows = {}; pos.forEach((q, i) => { (rows[q[1]] = rows[q[1]] || []).push(i); });
        Object.keys(rows).forEach((ry) => { const ids = rows[ry]; const end = pos[ids[ids.length - 1]]; const off = (tray.w - (end[0] + end[2])) / 2; ids.forEach((i) => { pos[i][0] += off; }); });
        const oy = tray.y + Math.max(14, (tray.h - (y + rowH)) / 2);
        list.forEach((p, i) => { p.ts = s; p.tx = tray.x + pos[i][0]; p.ty = oy + pos[i][1]; if (snap) { p.x = p.tx; p.y = p.ty; p.s = s; } });
        break;
      }
    }

    // ---- rules
    const canPlace = (p, gx, gy) => p.cells.every((c) => { const k = K(gx + c[0], gy + c[1]); const at = L.cell[k]; return at && !at.toy && (occ[k] === undefined || occ[k] === p.i); });
    function place(p, gx, gy) { p.placed = [gx, gy]; p.seq = ++placedSeq; p.cells.forEach((c) => { occ[K(gx + c[0], gy + c[1])] = p.i; }); p.tx = board.ox + gx * board.cs; p.ty = board.oy + gy * board.cs; p.ts = 1; }
    function unplace(p) { if (!p.placed) return; p.cells.forEach((c) => { const k = K(p.placed[0] + c[0], p.placed[1] + c[1]); if (occ[k] === p.i) delete occ[k]; }); p.placed = null; }
    const absCells = (p) => p.cells.map((c) => [p.placed[0] + c[0], p.placed[1] + c[1]]);
    function wishOk(p) {
      if (!p.placed) return false;
      if (!p.wish) return true;
      const at = absCells(p);
      if (p.wish === 'sun') return at.some((c) => L.cell[K(c[0], c[1])].sun);
      if (p.wish === 'pillow') return at.some((c) => L.cell[K(c[0], c[1])].pillow);
      const mate = P.find((q) => q !== p && q.buddy === p.buddy);
      return !!mate && !!mate.placed && at.some((c) => N4.some((d) => occ[K(c[0] + d[0], c[1] + d[1])] === mate.i));
    }
    // A cat that sits on the rug without what it asked for (a buddy only counts once both are down).
    function unmet(p) {
      if (!p.placed || !p.wish || wishOk(p)) return false;
      if (p.wish !== 'buddy') return true;
      const mate = P.find((q) => q !== p && q.buddy === p.buddy); return !!mate && !!mate.placed;
    }
    const WISH = {
      sun: ['القطة المكشّرة عايزة شمس: خلّي جزء منها فوق مربع شمس أصفر.', 'The frowning cat wants sun: put part of it on a yellow sunbeam square.', 'قطة عايزة جزء منها فوق مربع شمس أصفر', 'A cat wants part of it on a yellow sunbeam square'],
      pillow: ['القطة المكشّرة عايزة مخدة: خلّي جزء منها فوق مخدة زرقا.', 'The frowning cat wants a pillow: put part of it on a blue pillow.', 'قطة عايزة جزء منها فوق مخدة زرقا', 'A cat wants part of it on a blue pillow'],
      buddy: ['القطتين المكشّرين أصحاب (عليهم نفس القلب): لازم يبقوا لازقين في بعض.', 'The two frowning cats are buddies (same heart): they must touch.', 'القطتين اللي عليهم نفس القلب لازم يبقوا لازقين في بعض', 'The two cats with the same heart must touch']
    };
    // Said right when a cat lands without its wish, so the stars are no surprise at the end.
    function nag(p) { if (!stuck && !won && unmet(p)) { const x = WISH[p.wish]; say(T(x[0], x[1]), true); p.wob = 0.5; } }
    // the nearest spot around where the cat is held that it fits
    function snapSpot(p) {
      const fx = (p.x - board.ox) / board.cs; const fy = (p.y - board.oy) / board.cs; let best = null; let low = 0.62;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const gx = Math.round(fx) + dx; const gy = Math.round(fy) + dy; const d = Math.hypot(gx - fx, gy - fy);
        if (d < low && canPlace(p, gx, gy)) { low = d; best = [gx, gy]; }
      }
      return best;
    }
    const filledBut = (lifted) => (x, y) => { const o = occ[K(x, y)]; return o !== undefined && !lifted.has(o); };
    // The fewest cats to pick up so the rest can still be finished: lift the latest ones until it works,
    // then put back every one that was not really in the way.
    // Would every cat with a wish be content once these moves are added to the cats left on the rug?
    const content = (lifted) => (moves) => {
      const owner = new Map(); const where = new Map();
      P.forEach((p) => { if (p.placed && !lifted.has(p.i)) { const abs = absCells(p); where.set(p.i, abs); abs.forEach((c) => owner.set(K(c[0], c[1]), p.i)); } });
      moves.forEach((m) => { const abs = m.cells.map((c) => [m.gx + c[0], m.gy + c[1]]); where.set(m.p.i, abs); abs.forEach((c) => owner.set(K(c[0], c[1]), m.p.i)); });
      return P.every((p) => {
        const abs = where.get(p.i); if (!p.wish || !abs) return true;
        if (p.wish !== 'buddy') return abs.some((c) => L.cell[K(c[0], c[1])][p.wish]);
        const mate = P.find((q) => q !== p && q.buddy === p.buddy);
        return abs.some((c) => N4.some((d) => owner.get(K(c[0] + d[0], c[1] + d[1])) === mate.i));
      });
    };
    function inTheWay() {
      const rem = P.filter((p) => !p.placed);
      const placed = P.filter((p) => p.placed).sort((a, b) => b.seq - a.seq);
      const lifted = new Set(); const works = () => solve(L.cells, filledBut(lifted), rem.concat(P.filter((p) => lifted.has(p.i))), 60000, content(lifted)).ok === true;
      let ok = false;
      for (const q of placed) { lifted.add(q.i); if (works()) { ok = true; break; } }
      if (!ok) return placed;
      for (const q of placed.slice().reverse()) { if (!lifted.has(q.i) || lifted.size === 1) continue; lifted.delete(q.i); if (!works()) lifted.add(q.i); }
      return P.filter((p) => lifted.has(p.i));
    }
    // After every move: can the cats still waiting fill what is left? If not, point at the cat in the way.
    function review() {
      P.forEach((p) => { p.hmm = false; });
      stuck = false;
      const rem = P.filter((p) => !p.placed);
      if (won) { say(baseTip()); return; }
      const res = rem.length ? solve(L.cells, filledBut(new Set()), rem, 60000, content(new Set())) : { ok: !P.some(unmet) };
      if (res.ok !== false) { say(baseTip()); return; }
      stuck = true;
      // A question mark goes on at most two cats, and never on a frowning one: its own badge already says why.
      const block = rem.length ? inTheWay().filter((q) => !unmet(q)) : [];
      const show = block.length <= 2 ? block : [block.slice().sort((x, y) => y.seq - x.seq)[0]];
      show.forEach((q) => { q.hmm = true; });
      const picky = P.find(unmet);
      if (picky) { const x = WISH[picky.wish]; say(T(x[0], x[1]) + ' ' + T('أو دوس على اللمبة.', 'Or press the light bulb.'), true); return; }
      say(show.length ? T('بالترتيب ده مش هيفضل مكان للباقي. جرّب تحرّك القطة اللي عليها علامة استفهام، أو دوس على اللمبة.', 'This way the others will not fit. Try moving the cat with the question mark, or press the light bulb.') : T('بالترتيب ده مش هيفضل مكان للباقي. دوس على اللمبة توريك.', 'This way the others will not fit. Press the light bulb to see how.'), true);
    }
    function hint() {
      if (won || !L || grab) return;
      review();
      if (stuck) { // the bulb sends the cats that are in the way back to the basket
        inTheWay().forEach((p) => { unplace(p); p.ts = 0.6; p.sq = 0.8; }); P.forEach((p) => { p.hmm = false; });
        stuck = false; mrrp(0.9);
      }
      const offPlan = (p) => p.placed && keyOf(absCells(p)) !== p.solKey;
      if (P.every((p) => p.placed)) { // the rug is full but a wish is missing: lift what is out of place
        if (!P.some(unmet)) return;
        P.filter(offPlan).forEach((p) => { unplace(p); p.ts = 0.6; p.sq = 0.8; }); mrrp(0.9);
      }
      const rem = P.filter((p) => !p.placed);
      if (!rem.length) return;
      const planMove = (p) => ({ p, cells: norm(p.sol), gx: Math.min(...p.sol.map((c) => c[0])), gy: Math.min(...p.sol.map((c) => c[1])) });
      const onPlan = P.every((p) => !p.placed || keyOf(absCells(p)) === p.solKey);
      let move = null;
      // prefer the spot the level was made with (it grants every wish) whenever the rest still fits after it
      const free = onPlan ? null : rem.find((p) => p.sol.every((c) => occ[K(c[0], c[1])] === undefined) && solve(L.cells, (x, y) => occ[K(x, y)] !== undefined || p.sol.some((c) => c[0] === x && c[1] === y), rem.filter((q) => q !== p), 60000, (moves) => content(new Set())(moves.concat([planMove(p)]))).ok === true);
      if (onPlan) move = planMove(rem[0]); else if (free) move = planMove(free); else { const res = solve(L.cells, filledBut(new Set()), rem, 200000, content(new Set())); if (res.ok) move = res.moves[0]; }
      if (!move) { // the search gave up: go back to the way the level was made
        P.forEach((p) => { if (p.placed && keyOf(absCells(p)) !== p.solKey) { unplace(p); p.ts = 0.6; } });
        move = planMove(P.find((q) => !q.placed));
      }
      const cells = move.cells.map((c) => [move.gx + c[0], move.gy + c[1]]);
      move.p.cells = move.cells; move.p.sq = 0.8; layoutTray();
      ghost = { p: move.p, cells, until: time + 8 }; hintsUsed++;
      chime();
      if (cells.some((c) => L.cell[K(c[0], c[1])].toy)) say(T('شيل اللعبة الأول بدوسة، وبعدين حط القطة اللي بتتنطط في المكان المنوّر.', 'Tap the toy away first, then put the bouncing cat on the glowing spot.'));
      else say(T('حط القطة اللي بتتنطط في المكان المنوّر.', 'Put the bouncing cat on the glowing spot.'));
    }
    function checkWin() {
      if (won || !L.cells.every((c) => occ[K(c[0], c[1])] !== undefined)) return;
      const picky = P.find(unmet);
      if (picky) { // full, but a cat is not where it wants to be: the level is not done yet
        P.filter(unmet).forEach((p) => { p.wob = 1; }); meow(picky.pitch, 0.3);
        const x = WISH[picky.wish]; const n = P.filter(unmet).length; say(T('السجادة اتملت، بس لسه في ' + (n === 2 ? 'قطتين مش راضيين. ' : n > 2 ? n + ' قطط مش راضية. ' : 'قطة مش راضية. '), 'The rug is full, but ' + (n > 1 ? n + ' cats are' : 'one cat is') + ' not content. ') + T(x[0], x[1]) + ' ' + T('أو دوس على اللمبة.', 'Or press the light bulb.'), true);
        return;
      }
      won = true; ghost = null;
      const stars = hintsUsed === 0 ? 3 : hintsUsed <= 2 ? 2 : 1;
      prog().stars[level] = Math.max(prog().stars[level] || 0, stars);
      if (level >= top) top = level + 1;
      persist(); bestBox.innerHTML = [0, 1, 2].map((i) => starSvg(i < prog().stars[level])).join('');
      if (opt.onWin) { try { opt.onWin(level, stars, diff); } catch (e) { /* the host's business */ } }
      later(() => { fanfare(); burst(W / 2, H / 2, 'conf', 90); P.forEach((p) => { p.sq = 1.2; }); }, 350);
      later(() => {
        const perfect = stars === 3;
        const card = el('div', 'catsg-card');
        card.append(el('h3', '', perfect ? T('كل القطط مبسوطة!', 'Every cat is happy!') : T('برافو!', 'Well done!')), el('div', 'catsg-stars', [0, 1, 2].map((i) => starSvg(i < stars)).join('')));
        const line = el('p'); line.textContent = perfect ? T('حلّيتها من غير ولا تلميح.', 'Solved without a single hint.') : T('حلّيتها بمساعدة اللمبة. من غير تلميحات بتاخد ٣ نجوم.', 'Solved with help from the bulb. Without hints you get three stars.');
        const acts = el('div', 'catsg-acts');
        if (!perfect) acts.append(btn('', T('العب تاني', 'Play again'), T('العب تاني', 'Play again'), () => { startLevel(); mrrp(1); }));
        acts.append(btn('catsg-go', T('المستوى اللي بعده', 'Next level'), T('المستوى اللي بعده', 'Next level'), () => go(level + 1)));
        card.append(line, acts); sheet(card, false);
        prevB.disabled = level <= 1; nextB.disabled = level >= top;
      }, 1300);
    }
    function burst(x, y, kind, n) {
      for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2); const sp = kind === 'conf' ? rand(3, 11) : kind === 'puff' ? rand(0.6, 2) : rand(1, 3.5);
        parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'conf' ? 5 : kind === 'heart' ? 1.5 : 0), life: 1, kind, r: kind === 'puff' ? rand(5, 10) : rand(4, 8), c: ['#e8798f', '#ffc94a', '#7cc6b6', '#9d8cf0', '#f2a35a'][i % 5], rot: rand(0, 6) });
      }
    }

    // ---- drawing
    function bodyPath(cells, u, pad) {
      const path = new Path2D(); const i = u * 0.05 - pad; const r = u * 0.34 + pad; const set = new Set(cells.map((c) => K(c[0], c[1])));
      for (const c of cells) {
        const x = c[0]; const y = c[1];
        path.roundRect(x * u + i, y * u + i, u - 2 * i, u - 2 * i, r);
        if (set.has(K(x + 1, y))) path.rect(x * u + u / 2, y * u + i, u, u - 2 * i);
        if (set.has(K(x, y + 1))) path.rect(x * u + i, y * u + u / 2, u - 2 * i, u);
      }
      return path;
    }
    // The outline of a whole cat as one rounded shape (walks the outer edges clockwise).
    function outline(cells, u, x0, y0, r) {
      const set = new Set(cells.map((c) => K(c[0], c[1]))); const out = new Map();
      const add = (ax, ay, bx, by) => { const k = K(ax, ay); if (!out.has(k)) out.set(k, []); out.get(k).push([bx, by]); };
      for (const c of cells) {
        const x = c[0]; const y = c[1];
        if (!set.has(K(x, y - 1))) add(x, y, x + 1, y);
        if (!set.has(K(x + 1, y))) add(x + 1, y, x + 1, y + 1);
        if (!set.has(K(x, y + 1))) add(x + 1, y + 1, x, y + 1);
        if (!set.has(K(x - 1, y))) add(x, y + 1, x, y);
      }
      const path = new Path2D();
      while (out.size) {
        const first = out.keys().next().value.split(',').map(Number); let at = first; let dir = [0, 0]; const pts = [];
        for (let guard = 0; guard < 400; guard++) {
          const list = out.get(K(at[0], at[1])); if (!list) break;
          let pick = 0;
          if (list.length > 1) pick = Math.max(0, list.findIndex((n) => (n[0] - at[0]) * -dir[1] + (n[1] - at[1]) * dir[0] > 0)); // at a pinch, turn right
          const next = list.splice(pick, 1)[0]; if (!list.length) out.delete(K(at[0], at[1]));
          const nd = [next[0] - at[0], next[1] - at[1]];
          if (nd[0] !== dir[0] || nd[1] !== dir[1]) pts.push(at);
          dir = nd; at = next;
          if (at[0] === first[0] && at[1] === first[1]) break;
        }
        if (pts.length < 4) continue;
        const px = (p) => [x0 + p[0] * u, y0 + p[1] * u]; const n = pts.length; const a = px(pts[n - 1]); const b = px(pts[0]);
        path.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        for (let i = 0; i < n; i++) { const v = px(pts[i]); const w = px(pts[(i + 1) % n]); path.arcTo(v[0], v[1], (v[0] + w[0]) / 2, (v[1] + w[1]) / 2, r); }
        path.closePath();
      }
      return path;
    }
    const shade = (hex, k) => { const v = parseInt(hex.slice(1), 16); const f = (c) => Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k))); return `rgb(${f(v >> 16)},${f((v >> 8) & 255)},${f(v & 255)})`; };
    function headTail(cells) {
      const set = new Set(cells.map((c) => K(c[0], c[1]))); const nb = (c) => N4.filter((d) => set.has(K(c[0] + d[0], c[1] + d[1]))).length;
      const head = cells.filter((c) => c[1] === 0).sort((a, b) => nb(a) - nb(b) || a[0] - b[0])[0];
      let tail = head; let far = -1;
      for (const c of cells) { const d = Math.abs(c[0] - head[0]) + Math.abs(c[1] - head[1]); if (d > far) { far = d; tail = c; } }
      const dir = [[0, 1], [1, 0], [-1, 0], [0, -1]].find((d) => !set.has(K(tail[0] + d[0], tail[1] + d[1])) && !(tail === head && d[1] === -1)) || [1, 0];
      return { head, tail, dir };
    }
    function heart(x, y, s, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + s * 0.7); g.bezierCurveTo(x - s * 1.2, y - s * 0.1, x - s * 0.5, y - s * 0.9, x, y - s * 0.3); g.bezierCurveTo(x + s * 0.5, y - s * 0.9, x + s * 1.2, y - s * 0.1, x, y + s * 0.7); g.fill(); }
    function drawCat(p, px, py, u) {
      const col = pal()[p.ci]; const eyes = look('eyes'); const jelly = look('style') === 'jelly'; const ht = headTail(p.cells); const dark = col.dark; const line = jelly ? shade(col.b, dark ? -0.55 : -0.42) : dark ? '#1c171f' : '#4a2f2a';
      const hx = (ht.head[0] + 0.5) * u; const hy = (ht.head[1] + 0.5) * u; const d = dims(p.cells); const cx = (d[0] * u) / 2; const cy = (d[1] * u) / 2;
      const breathe = 1 + Math.sin(time * 2 + p.seed) * 0.012;
      const sq = p.sq > 0 ? Math.sin(p.sq * 14) * p.sq * 0.14 : 0;
      const wob = (p.wob > 0 ? Math.sin(p.wob * 40) * p.wob * 0.12 : 0) + (p.hmm ? Math.sin(time * 9) * 0.035 : 0);
      const hop = ghost && ghost.p === p && !p.placed && !p.drag ? -Math.abs(Math.sin(time * 5)) * u * 0.18 : 0;
      const lift = p.drag ? 1.06 : 1;
      g.save(); g.translate(px + cx, py + cy + hop + (p.drag ? -4 : 0)); g.rotate(wob); g.scale((1 + sq) * breathe * lift, ((1 - sq) / breathe) * lift); g.translate(-cx, -cy);
      g.save(); g.translate(u * 0.04, u * (p.drag ? 0.16 : 0.07)); g.fillStyle = 'rgba(90,40,30,.22)'; g.fill(bodyPath(p.cells, u, 0)); g.restore();
      const happy = !!p.placed && wishOk(p); const sad = unmet(p);
      // tail
      const tx = (ht.tail[0] + 0.5) * u + ht.dir[0] * u * 0.42; const ty = (ht.tail[1] + 0.5) * u + ht.dir[1] * u * 0.42; const wag = Math.sin(time * (happy && p.wish ? 6 : 3) + p.seed) * 0.25 * u;
      const ex = tx + ht.dir[0] * u * 0.38 + ht.dir[1] * wag; const ey = ty + ht.dir[1] * u * 0.38 + ht.dir[0] * wag;
      const tailPath = () => { g.beginPath(); g.moveTo(tx - ht.dir[0] * u * 0.1, ty - ht.dir[1] * u * 0.1); g.quadraticCurveTo(tx + ht.dir[0] * u * 0.3 - ht.dir[1] * u * 0.25, ty + ht.dir[1] * u * 0.3 + ht.dir[0] * u * 0.25, ex, ey); };
      g.lineCap = 'round'; g.lineJoin = 'round';
      tailPath(); g.strokeStyle = line; g.lineWidth = u * 0.2; g.stroke(); tailPath(); g.strokeStyle = col.b; g.lineWidth = u * 0.12; g.stroke();
      // ears
      for (const s of [-1, 1]) {
        g.beginPath(); g.moveTo(hx + s * u * 0.36, hy - u * 0.12); g.lineTo(hx + s * u * 0.3, hy - u * 0.56); g.lineTo(hx + s * u * 0.04, hy - u * 0.34); g.closePath();
        g.strokeStyle = line; g.lineWidth = u * 0.08; g.stroke(); g.fillStyle = col.b; g.fill();
        g.beginPath(); g.moveTo(hx + s * u * 0.3, hy - u * 0.2); g.lineTo(hx + s * u * 0.28, hy - u * 0.45); g.lineTo(hx + s * u * 0.12, hy - u * 0.32); g.fillStyle = '#f4a6b4'; g.fill();
      }
      // body and coat
      const body = jelly ? outline(p.cells, u, 0, 0, u * 0.36) : bodyPath(p.cells, u, 0);
      if (jelly) { g.strokeStyle = line; g.lineWidth = u * 0.1; g.stroke(body); } else { g.fillStyle = line; g.fill(bodyPath(p.cells, u, u * 0.04)); }
      g.fillStyle = col.b; g.fill(body);
      g.save(); g.clip(body);
      let s0 = p.seed; const rnd = () => { s0 = (s0 * 9301 + 49297) % 233280; return s0 / 233280; };
      const isHead = (c) => c[0] === ht.head[0] && c[1] === ht.head[1];
      g.fillStyle = col.p; g.strokeStyle = col.p;
      if (p.pat === 'tabby') {
        g.lineWidth = u * 0.09;
        for (const c of p.cells) {
          if (isHead(c)) { for (const o of [-0.12, 0, 0.12]) { g.beginPath(); g.moveTo(hx + o * u, hy - u * 0.42); g.lineTo(hx + o * u, hy - u * 0.28); g.stroke(); } continue; }
          for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(c[0] * u + u * 0.5, c[1] * u + u * (0.1 + k * 0.33), u * 0.32, 0.4, Math.PI - 0.4); g.stroke(); }
        }
      } else if (p.pat === 'spots' || p.pat === 'calico') {
        for (const c of p.cells) for (let k = 0; k < (p.pat === 'calico' ? 2 : 1); k++) { g.fillStyle = p.pat === 'calico' && k ? '#3d3644' : col.p; g.beginPath(); g.ellipse(c[0] * u + (0.2 + rnd() * 0.6) * u, c[1] * u + (0.55 + rnd() * 0.35) * u, u * (0.18 + rnd() * 0.1), u * 0.17, rnd() * 3, 0, 7); g.fill(); }
      } else if (p.pat === 'bib') { g.fillStyle = '#fbf6ee'; g.beginPath(); g.ellipse(hx, hy + u * 0.3, u * 0.24, u * 0.2, 0, 0, 7); g.fill(); } else if (p.pat === 'socks') {
        g.fillStyle = '#fbf6ee';
        for (const c of p.cells) { if (isHead(c)) continue; g.beginPath(); g.ellipse(c[0] * u + u * 0.5, c[1] * u + u * 0.92, u * 0.34, u * 0.18, 0, 0, 7); g.fill(); }
        g.beginPath(); g.ellipse(hx, hy + u * 0.3, u * 0.22, u * 0.16, 0, 0, 7); g.fill();
      }
      if (jelly) { // soft belly shadow along the bottom edges, a glossy band along the top ones
        const cset = new Set(p.cells.map((c) => K(c[0], c[1]))); const lo = new Path2D(); const hi = new Path2D();
        for (const c of p.cells) {
          if (!cset.has(K(c[0], c[1] + 1))) { lo.moveTo(c[0] * u + u * 1.1, c[1] * u + u * 1.02); lo.ellipse(c[0] * u + u * 0.5, c[1] * u + u * 1.02, u * 0.6, u * 0.2, 0, 0, 7); }
          if (!cset.has(K(c[0], c[1] - 1))) { hi.moveTo(c[0] * u + u * 0.88, c[1] * u + u * 0.17); hi.ellipse(c[0] * u + u * 0.5, c[1] * u + u * 0.17, u * 0.38, u * 0.07, 0, 0, 7); }
        }
        g.fillStyle = dark ? 'rgba(0,0,0,.28)' : 'rgba(120,50,40,.16)'; g.fill(lo); g.fillStyle = dark ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.5)'; g.fill(hi);
      } else { const gr = g.createLinearGradient(0, 0, 0, d[1] * u); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(80,30,20,.12)'); g.fillStyle = gr; g.fillRect(0, 0, d[0] * u, d[1] * u); }
      g.restore();
      // face
      const ink = dark ? '#fbe9d0' : '#3a2522';
      g.fillStyle = 'rgba(244,120,140,.38)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(hx + s * u * 0.24, hy + u * 0.1, u * 0.08, u * 0.05, 0, 0, 7); g.fill(); }
      g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = u * 0.045;
      const blink = ((time + p.blink) % 4) < 0.12;
      for (const s of [-1, 1]) {
        const ex2 = hx + s * u * 0.15; const ey2 = hy - u * 0.04;
        if (happy) { g.beginPath(); g.arc(ex2, ey2 + u * 0.03, u * 0.06, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); } else if (blink) { g.beginPath(); g.moveTo(ex2 - u * 0.05, ey2); g.lineTo(ex2 + u * 0.05, ey2); g.stroke(); } else { const ew = eyes === 'big' ? 0.07 : eyes === 'dot' ? 0.032 : 0.045; const eh = eyes === 'big' ? 0.09 : eyes === 'dot' ? 0.032 : 0.06; g.beginPath(); g.ellipse(ex2, ey2, u * ew, u * (eh + (p.drag ? 0.015 : 0)), 0, 0, 7); g.fill(); if (eyes !== 'dot') { g.fillStyle = '#fff'; g.beginPath(); g.arc(ex2 + u * ew * 0.35, ey2 - u * eh * 0.35, u * ew * 0.36, 0, 7); g.fill(); g.fillStyle = ink; } }
      }
      g.fillStyle = '#f08a9c'; g.beginPath(); g.moveTo(hx - u * 0.04, hy + u * 0.06); g.lineTo(hx + u * 0.04, hy + u * 0.06); g.lineTo(hx, hy + u * 0.11); g.closePath(); g.fill();
      if (sad) { // a frown and slanted brows: this cat is not where it wants to be
        g.beginPath(); g.arc(hx, hy + u * 0.21, u * 0.06, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
        for (const s of [-1, 1]) { g.beginPath(); g.moveTo(hx + s * u * 0.23, hy - u * 0.16); g.lineTo(hx + s * u * 0.09, hy - u * 0.11); g.stroke(); }
      } else { g.beginPath(); g.arc(hx - u * 0.04, hy + u * 0.13, u * 0.04, 0, Math.PI); g.stroke(); g.beginPath(); g.arc(hx + u * 0.04, hy + u * 0.13, u * 0.04, 0, Math.PI); g.stroke(); }
      if (jelly) {
        g.fillStyle = shade(col.b, dark ? 0.25 : 0.45); g.strokeStyle = line; g.lineWidth = u * 0.035;
        for (const s of [-1, 1]) { g.beginPath(); g.ellipse(hx + s * u * 0.15, hy + u * 0.36, u * 0.09, u * 0.065, 0, 0, 7); g.fill(); g.stroke(); }
        g.strokeStyle = ink; g.lineWidth = u * 0.045;
      }
      if (p.drag) { g.fillStyle = '#c4506a'; g.beginPath(); g.ellipse(hx, hy + u * 0.2, u * 0.035, u * 0.045, 0, 0, 7); g.fill(); }
      // what it wishes for, or the question mark of a cat in the way
      const bx = hx + u * 0.4; const by = hy - u * 0.36; const br = u * 0.19;
      const qx = hx - u * 0.4;
      if (p.hmm) {
        g.fillStyle = '#ffd65a'; g.strokeStyle = '#4a2f2a'; g.lineWidth = u * 0.035; g.beginPath(); g.arc(qx, by, br, 0, 7); g.fill(); g.stroke();
        g.strokeStyle = '#4a2f2a'; g.lineWidth = u * 0.05; g.beginPath(); g.arc(qx, by - br * 0.22, br * 0.3, Math.PI * 1.1, Math.PI * 0.5); g.lineTo(qx, by + br * 0.2); g.stroke();
        g.fillStyle = '#4a2f2a'; g.beginPath(); g.arc(qx, by + br * 0.52, u * 0.028, 0, 7); g.fill();
      }
      if (p.wish) {
        const ok = p.placed && wishOk(p);
        g.fillStyle = ok ? '#8fdc9c' : '#fff'; g.strokeStyle = ok ? '#3f9a52' : sad ? '#e0566f' : '#4a2f2a'; g.lineWidth = u * (sad ? 0.065 : 0.035); g.beginPath(); g.arc(bx, by, br * (sad ? 1.08 + 0.12 * Math.abs(Math.sin(time * 5)) : 1), 0, 7); g.fill(); g.stroke();
        if (p.wish === 'sun') {
          g.fillStyle = '#ffb81f'; g.beginPath(); g.arc(bx, by, br * 0.38, 0, 7); g.fill(); g.strokeStyle = '#f09a0a'; g.lineWidth = u * 0.028;
          for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; g.beginPath(); g.moveTo(bx + Math.cos(a) * br * 0.55, by + Math.sin(a) * br * 0.55); g.lineTo(bx + Math.cos(a) * br * 0.8, by + Math.sin(a) * br * 0.8); g.stroke(); }
        } else if (p.wish === 'pillow') { g.fillStyle = '#6fa3e6'; g.beginPath(); g.roundRect(bx - br * 0.6, by - br * 0.42, br * 1.2, br * 0.84, br * 0.3); g.fill(); } else heart(bx, by + br * 0.05, br * 0.6, ['#e8798f', '#9d8cf0', '#3fae9c', '#f2a35a'][(p.buddy - 1) % 4]);
      }
      g.restore();
    }
    function drawToy(kind, x, y, cs, jump) {
      g.save(); g.translate(x, y + Math.sin(time * 3 + x) * 1.5 - Math.abs(Math.sin(jump * 12)) * jump * cs * 0.3);
      g.fillStyle = 'rgba(90,40,30,.2)'; g.beginPath(); g.ellipse(0, cs * 0.28, cs * 0.28, cs * 0.08, 0, 0, 7); g.fill();
      if (kind === 1) {
        g.fillStyle = '#7cc6b6'; g.beginPath(); g.arc(0, 0, cs * 0.27, 0, 7); g.fill(); g.strokeStyle = '#4c9e8d'; g.lineWidth = cs * 0.04;
        for (const a of [-0.6, 0, 0.6]) { g.beginPath(); g.ellipse(0, 0, cs * 0.27, cs * 0.12, a + 0.8, 0, 7); g.stroke(); }
        g.beginPath(); g.moveTo(cs * 0.2, cs * 0.18); g.quadraticCurveTo(cs * 0.4, cs * 0.3, cs * 0.36, cs * 0.38); g.stroke();
      } else if (kind === 2) {
        g.rotate(-0.4); g.fillStyle = '#9d8cf0'; g.beginPath(); g.roundRect(-cs * 0.12, -cs * 0.32, cs * 0.24, cs * 0.46, cs * 0.08); g.fill(); g.beginPath(); g.ellipse(cs * 0.04, cs * 0.16, cs * 0.2, cs * 0.12, 0, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.fillRect(-cs * 0.12, -cs * 0.2, cs * 0.24, cs * 0.06); g.fillRect(-cs * 0.12, -cs * 0.06, cs * 0.24, cs * 0.06);
      } else {
        g.fillStyle = '#ffc94a'; g.beginPath(); g.arc(0, 0, cs * 0.22, 0, 7); g.fill(); g.fillStyle = '#e8798f'; g.beginPath(); g.arc(0, 0, cs * 0.22, 0, Math.PI); g.fill();
        g.strokeStyle = '#4a2f2a'; g.lineWidth = cs * 0.035; g.beginPath(); g.arc(0, 0, cs * 0.22, 0, 7); g.stroke();
      }
      g.restore();
    }
    // Things around the room: window light on the floor, a plant, a food bowl and a trail of paw prints.
    function drawDecor(rm) {
      const wide = W > H * 1.15; const ax = wide ? W * 0.56 : W; const ay = wide ? H : H * 0.56; const k = Math.max(0.6, Math.min(1.15, Math.min(W, H) / 560));
      g.fillStyle = `rgba(${rm.glow},${rm.ga * 0.5})`;
      for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) { const x = ax * 0.06 + c * 74 * k + r * 34 * k; const y = 16 * k + r * 70 * k; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 66 * k, y); g.lineTo(x + 96 * k, y + 62 * k); g.lineTo(x + 30 * k, y + 62 * k); g.closePath(); g.fill(); }
      g.fillStyle = rm.fl; const paw = (x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); g.beginPath(); g.ellipse(0, 3, 7, 6, 0, 0, 7); g.fill(); for (const t of [-1, 0, 1]) { g.beginPath(); g.arc(t * 6.5, -6 - (t ? 0 : 3), 2.8, 0, 7); g.fill(); } g.restore(); };
      for (let i = 0; i < 6; i++) paw(ax * 0.9 - i * 30 * k, ay - 22 * k - (i % 2) * 14 * k - i * 3 * k, -1.2);
      // plant
      g.save(); g.translate(30 * k, ay - 34 * k); g.scale(k, k);
      g.fillStyle = 'rgba(90,40,30,.16)'; g.beginPath(); g.ellipse(4, 24, 30, 9, 0, 0, 7); g.fill();
      for (let i = 0; i < 6; i++) { const a = -1.9 + i * 0.5 + Math.sin(time * 1.2 + i) * 0.03; g.save(); g.rotate(a); g.fillStyle = i % 2 ? '#5fae7b' : '#3f9367'; g.beginPath(); g.ellipse(34, 0, 26, 9, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(12, 0); g.lineTo(54, 0); g.stroke(); g.restore(); }
      g.fillStyle = '#d98a62'; g.beginPath(); g.moveTo(-20, -4); g.lineTo(20, -4); g.lineTo(15, 26); g.lineTo(-15, 26); g.closePath(); g.fill(); g.fillStyle = '#e9a27c'; g.beginPath(); g.roundRect(-23, -10, 46, 10, 4); g.fill();
      g.restore();
      // bowl
      g.save(); g.translate(ax - 46 * k, 44 * k); g.scale(k, k);
      g.fillStyle = 'rgba(90,40,30,.16)'; g.beginPath(); g.ellipse(2, 12, 30, 9, 0, 0, 7); g.fill();
      g.fillStyle = '#7fb4e6'; g.beginPath(); g.moveTo(-26, -4); g.lineTo(26, -4); g.lineTo(20, 14); g.lineTo(-20, 14); g.closePath(); g.fill(); g.fillStyle = '#a9d0f3'; g.beginPath(); g.ellipse(0, -4, 26, 8, 0, 0, 7); g.fill();
      g.fillStyle = '#b9763f'; for (const q of [[-10, -5], [0, -7], [9, -4], [-3, -3], [5, -8]]) { g.beginPath(); g.arc(q[0], q[1], 4, 0, 7); g.fill(); }
      g.restore();
    }
    function drawBoard() {
      const ox = board.ox; const oy = board.oy; const cs = board.cs; const th = THEMES[look('rug')] || L.theme; const rm = room();
      g.fillStyle = rm.floor; g.fillRect(0, 0, W, H); g.strokeStyle = rm.fl; g.lineWidth = 2;
      for (let y = 0; y < H; y += 46) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); for (let x = ((y / 46) % 2) * 110; x < W; x += 220) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 46); g.stroke(); } }
      const lg = g.createRadialGradient(W * 0.15, -H * 0.1, 10, W * 0.15, -H * 0.1, H * 1.1); lg.addColorStop(0, `rgba(${rm.glow},${rm.ga})`); lg.addColorStop(1, `rgba(${rm.glow},0)`); g.fillStyle = lg; g.fillRect(0, 0, W, H);
      if (look('decor') !== false) drawDecor(rm);
      // the basket the cats wait in
      g.fillStyle = rm.basket; g.beginPath(); g.roundRect(tray.x, tray.y, tray.w, tray.h, 24); g.fill();
      g.strokeStyle = rm.bl; g.lineWidth = 3; g.setLineDash([10, 8]); g.beginPath(); g.roundRect(tray.x + 8, tray.y + 8, tray.w - 16, tray.h - 16, 18); g.stroke(); g.setLineDash([]);
      // the rug
      const rug = new Path2D(); const rim = new Path2D(); const b = Math.max(5, cs * 0.12);
      for (const c of L.cells) { rug.rect(ox + c[0] * cs, oy + c[1] * cs, cs + 0.5, cs + 0.5); rim.roundRect(ox + c[0] * cs - b, oy + c[1] * cs - b, cs + 2 * b, cs + 2 * b, b * 1.6); }
      g.save(); g.translate(0, 7); g.fillStyle = 'rgba(120,50,40,.18)'; g.fill(rim); g.restore();
      // tassels on the top and bottom edges
      const cellSet = new Set(L.cells.map((c) => K(c[0], c[1]))); g.strokeStyle = th.line; g.lineWidth = Math.max(2, cs * 0.045); g.lineCap = 'round';
      for (const c of L.cells) for (const side of [-1, 1]) {
        if (cellSet.has(K(c[0], c[1] + side))) continue;
        const y0 = oy + (c[1] + (side > 0 ? 1 : 0)) * cs + side * b * 0.6;
        for (let t = 0; t < 5; t++) { const x = ox + c[0] * cs + cs * (0.1 + t * 0.2); g.beginPath(); g.moveTo(x, y0); g.lineTo(x + Math.sin(t * 2.1 + c[0]) * 2, y0 + side * (b + cs * 0.1)); g.stroke(); }
      }
      g.fillStyle = th.edge; g.fill(rim); g.fillStyle = th.rug; g.fill(rug);
      g.save(); g.clip(rug); g.strokeStyle = th.line; g.fillStyle = th.line; const x1 = ox + L.w * cs; const y1 = oy + L.h * cs;
      if (L.weave === 'zigzag') { g.lineWidth = cs * 0.09; for (let y = oy; y < y1 + cs; y += cs * 0.5) { g.beginPath(); let k = 0; for (let x = ox - cs; x < x1 + cs; x += cs * 0.25) g.lineTo(x, y + (k++ % 2 ? cs * 0.12 : -cs * 0.12)); g.stroke(); } } else if (L.weave === 'stripes') { g.lineWidth = cs * 0.16; for (let x = ox - (y1 - oy); x < x1; x += cs * 0.5) { g.beginPath(); g.moveTo(x, y1); g.lineTo(x + (y1 - oy), oy); g.stroke(); } } else if (L.weave === 'dots') { for (let y = oy, r = 0; y < y1; y += cs * 0.25, r++) for (let x = ox + (r % 2) * cs * 0.25; x < x1; x += cs * 0.5) { g.beginPath(); g.arc(x + cs * 0.125, y + cs * 0.125, cs * 0.06, 0, 7); g.fill(); } } else { for (let y = oy, r = 0; y < y1; y += cs * 0.5, r++) for (let x = ox + (r % 2) * cs * 0.5; x < x1; x += cs) g.fillRect(x, y, cs * 0.5, cs * 0.5); }
      g.restore();
      const hem = outline(L.cells, cs, ox, oy, 2);
      g.save(); g.clip(hem); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = Math.max(4, cs * 0.1); g.setLineDash([cs * 0.12, cs * 0.1]); g.stroke(hem); g.setLineDash([]); g.restore();
      for (const c of L.cells) {
        const at = L.cell[K(c[0], c[1])]; const X = ox + c[0] * cs; const Y = oy + c[1] * cs;
        g.strokeStyle = th.grid; g.lineWidth = 1.5; g.strokeRect(X + 0.75, Y + 0.75, cs - 1.5, cs - 1.5);
        if (at.pillow) { g.fillStyle = 'rgba(60,80,130,.18)'; g.beginPath(); g.roundRect(X + cs * 0.1, Y + cs * 0.14, cs * 0.8, cs * 0.8, cs * 0.26); g.fill(); g.fillStyle = '#8fb6ea'; g.beginPath(); g.roundRect(X + cs * 0.1, Y + cs * 0.1, cs * 0.8, cs * 0.8, cs * 0.26); g.fill(); g.fillStyle = '#b9d3f5'; g.beginPath(); g.roundRect(X + cs * 0.18, Y + cs * 0.16, cs * 0.64, cs * 0.5, cs * 0.2); g.fill(); g.fillStyle = '#5f8fd0'; g.beginPath(); g.arc(X + cs / 2, Y + cs / 2, cs * 0.05, 0, 7); g.fill(); }
        if (at.sun) {
          g.fillStyle = `rgba(255,208,70,${0.62 + Math.sin(time * 2 + c[0] + c[1]) * 0.12})`; g.fillRect(X + 2, Y + 2, cs - 4, cs - 4);
          g.save(); g.beginPath(); g.rect(X + 2, Y + 2, cs - 4, cs - 4); g.clip(); g.strokeStyle = 'rgba(255,246,200,.85)'; g.lineWidth = cs * 0.07;
          for (let k = -1; k < 3; k++) { g.beginPath(); g.moveTo(X + cs * (k * 0.33 + 0.05), Y + cs); g.lineTo(X + cs * (k * 0.33 + 0.4), Y); g.stroke(); }
          g.restore();
        }
      }
      if (ghost && !ghost.p.placed) {
        const shape = outline(ghost.cells, cs, ox, oy, cs * 0.3);
        g.save(); g.translate(ox + L.w * cs / 2, oy + L.h * cs / 2); g.scale(0.985, 0.985); g.translate(-(ox + L.w * cs / 2), -(oy + L.h * cs / 2));
        g.globalAlpha = 0.4 + Math.abs(Math.sin(time * 4)) * 0.3; g.fillStyle = pal()[ghost.p.ci].b; g.fill(shape); g.globalAlpha = 1;
        g.save(); g.clip(shape); g.strokeStyle = '#fff'; g.lineWidth = 7; g.setLineDash([9, 7]); g.lineDashOffset = -time * 14; g.stroke(shape); g.restore();
        g.setLineDash([]); g.lineDashOffset = 0; g.restore();
      }
      for (const c of L.cells) { const at = L.cell[K(c[0], c[1])]; if (at.toy) drawToy(at.toy, ox + c[0] * cs + cs / 2, oy + c[1] * cs + cs / 2, cs, at.jump || 0); }
    }
    function drawParts() {
      for (const q of parts) {
        g.globalAlpha = Math.max(0, Math.min(1, q.life));
        if (q.kind === 'heart') heart(q.x, q.y, q.r, '#e8798f'); else if (q.kind === 'puff') { g.fillStyle = '#fff'; g.beginPath(); g.arc(q.x, q.y, q.r * (2 - q.life), 0, 7); g.fill(); } else { g.fillStyle = q.kind === 'spark' ? '#ffd65a' : q.c; g.save(); g.translate(q.x, q.y); g.rotate(q.rot); g.fillRect(-q.r / 2, q.kind === 'spark' ? -q.r / 2 : -q.r / 4, q.r, q.kind === 'spark' ? q.r : q.r / 2); g.restore(); }
      }
      g.globalAlpha = 1;
    }
    let last = 0;
    function frame(now) {
      if (dead) return;
      raf = root.requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; time += dt;
      if (!L || W < 10) return;
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      if (ghost && time > ghost.until) { ghost = null; if (!stuck) say(baseTip()); }
      const ease = Math.min(1, dt * 14);
      for (const p of P) {
        if (!p.drag) { p.x += (p.tx - p.x) * ease; p.y += (p.ty - p.y) * ease; }
        p.s += (p.ts - p.s) * ease;
        if (p.sq > 0) p.sq = Math.max(0, p.sq - dt * 1.6);
        if (p.wob > 0) p.wob = Math.max(0, p.wob - dt * 1.8);
      }
      for (const c of L.cells) { const at = L.cell[K(c[0], c[1])]; if (at.jump > 0) at.jump = Math.max(0, at.jump - dt * 1.5); }
      drawBoard();
      for (const p of P) if (!p.placed && !p.drag) drawCat(p, p.x, p.y, board.cs * p.s);
      for (const p of P) if (p.placed && !p.drag) drawCat(p, p.x, p.y, board.cs * p.s);
      // sun and pillows stay readable under a cat: a light tint and a small mark in the corner of the square
      for (const c of L.cells) {
        const at = L.cell[K(c[0], c[1])]; const o = occ[K(c[0], c[1])];
        if (o === undefined || (!at.sun && !at.pillow) || (P[o] && P[o].drag)) continue;
        const cs = board.cs; const X = board.ox + c[0] * cs; const Y = board.oy + c[1] * cs; const mx = X + cs * 0.2; const my = Y + cs * 0.8; const r = cs * 0.11;
        if (at.sun) {
          g.fillStyle = 'rgba(255,214,90,.3)'; g.beginPath(); g.roundRect(X + 3, Y + 3, cs - 6, cs - 6, cs * 0.2); g.fill();
          g.fillStyle = '#fff'; g.beginPath(); g.arc(mx, my, r * 1.45, 0, 7); g.fill(); g.fillStyle = '#ffb81f'; g.beginPath(); g.arc(mx, my, r * 0.6, 0, 7); g.fill();
          g.strokeStyle = '#f09a0a'; g.lineWidth = cs * 0.022; for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; g.beginPath(); g.moveTo(mx + Math.cos(a) * r * 0.8, my + Math.sin(a) * r * 0.8); g.lineTo(mx + Math.cos(a) * r * 1.15, my + Math.sin(a) * r * 1.15); g.stroke(); }
        } else {
          g.fillStyle = 'rgba(120,170,235,.28)'; g.beginPath(); g.roundRect(X + 3, Y + 3, cs - 6, cs - 6, cs * 0.2); g.fill();
          g.fillStyle = '#fff'; g.beginPath(); g.arc(mx, my, r * 1.45, 0, 7); g.fill(); g.fillStyle = '#6fa3e6'; g.beginPath(); g.roundRect(mx - r * 0.85, my - r * 0.6, r * 1.7, r * 1.2, r * 0.4); g.fill();
        }
      }
      for (const p of P) {
        if (!p.drag) continue;
        const spot = p.s > 0.9 ? snapSpot(p) : null;
        if (spot) { g.fillStyle = 'rgba(255,255,255,.5)'; for (const c of p.cells) { g.beginPath(); g.roundRect(board.ox + (spot[0] + c[0]) * board.cs + 4, board.oy + (spot[1] + c[1]) * board.cs + 4, board.cs - 8, board.cs - 8, 10); g.fill(); } }
        drawCat(p, p.x, p.y, board.cs * p.s);
      }
      for (const q of parts) { q.x += q.vx; q.y += q.vy; q.vy += q.kind === 'conf' ? 0.25 : q.kind === 'heart' ? -0.03 : 0; q.vx *= 0.97; q.rot += 0.1; q.life -= dt * (q.kind === 'conf' ? 0.5 : 1.2); }
      parts = parts.filter((q) => q.life > 0);
      drawParts();
    }

    // ---- hands on
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const hit = (p, mx, my) => { const u = board.cs * p.s; return p.cells.some((c) => mx >= p.x + c[0] * u - 3 && mx <= p.x + (c[0] + 1) * u + 3 && my >= p.y + c[1] * u - 3 && my <= p.y + (c[1] + 1) * u + 3); };
    function turn(p) { p.cells = rot(p.cells); p.sq = 0.7; mrrp(p.pitch * 1.1); if (ghost && ghost.p === p && ghost.until !== Infinity) ghost = null; }
    function down(e) {
      wake();
      if (won || !L || grab) return;
      const m = pos(e);
      const p = P.slice().reverse().find((q) => hit(q, m[0], m[1]));
      if (p) { const u = board.cs * p.s; grab = { p, id: e.pointerId, sx: m[0], sy: m[1], ox: (m[0] - p.x) / u, oy: (m[1] - p.y) / u, moved: false, touch: e.pointerType === 'touch' }; try { cv.setPointerCapture(e.pointerId); } catch (err) { /* fine without it */ } return; }
      const gx = Math.floor((m[0] - board.ox) / board.cs); const gy = Math.floor((m[1] - board.oy) / board.cs); const at = L.cell[K(gx, gy)];
      if (at && at.toy) { at.toy = 0; pop(); burst(m[0], m[1], 'spark', 14); burst(m[0], m[1], 'puff', 6); if (ghost && ghost.until !== Infinity) say(T('حط القطة اللي بتتنطط في المكان المنوّر.', 'Put the bouncing cat on the glowing spot.')); else review(); }
    }
    function move(e) {
      if (!grab || e.pointerId !== grab.id) return;
      const m = pos(e); const p = grab.p;
      if (!grab.moved && Math.hypot(m[0] - grab.sx, m[1] - grab.sy) > 7) { grab.moved = true; p.drag = true; p.hmm = false; unplace(p); p.ts = 1; mrrp(p.pitch); layoutTray(); }
      if (grab.moved) { grab.mx = m[0]; grab.my = m[1]; p.x = m[0] - grab.ox * board.cs * p.s; p.y = m[1] - grab.oy * board.cs * p.s - (grab.touch ? board.cs * 0.55 : 0); }
    }
    function up(e) {
      if (!grab || (e && e.pointerId !== grab.id)) return;
      const p = grab.p; const dragged = grab.moved; grab = null;
      if (!dragged) { // a tap turns the cat, on the rug too when the turned shape still fits around there
        const was = p.placed; unplace(p); turn(p);
        if (was) {
          const spot = [[0, 0], [-1, 0], [0, -1], [1, 0], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]].find((d) => canPlace(p, was[0] + d[0], was[1] + d[1]));
          if (spot) place(p, was[0] + spot[0], was[1] + spot[1]); else { p.ts = 0.6; meow(p.pitch, 0.25); }
        }
        layoutTray(); review(); nag(p); checkWin(); return;
      }
      p.drag = false;
      const spot = snapSpot(p);
      if (spot) {
        place(p, spot[0], spot[1]); p.sq = 1; squish(); if (opt.haptics && root.navigator && root.navigator.vibrate) { try { root.navigator.vibrate(12); } catch (e) { /* no motor */ } }
        const d = dims(p.cells); burst(p.tx + (d[0] * board.cs) / 2, p.ty + d[1] * board.cs, 'puff', 8);
        if (ghost && ghost.p === p) ghost = null;
        later(() => { if (p.placed && p.wish && wishOk(p)) { purr(0.9); burst(p.tx + (d[0] * board.cs) / 2, p.ty, 'heart', 6); } else if (Math.random() < 0.35) meow(p.pitch, 0.2); }, 150);
      } else {
        const gx = Math.round((p.x - board.ox) / board.cs); const gy = Math.round((p.y - board.oy) / board.cs);
        const over = p.cells.map((c) => L.cell[K(gx + c[0], gy + c[1])]).filter(Boolean);
        if (over.length) { p.wob = 1; meow(p.pitch, 0.3); }
        const toys = over.filter((at) => at.toy);
        if (toys.length && over.length === p.cells.length) { toys.forEach((at) => { at.jump = 1; }); say(T('في لعبة في السكة: دوس عليها عشان تشيلها الأول.', 'A toy is in the way: tap it away first.'), true); layoutTray(); checkWin(); return; }
      }
      layoutTray(); review(); if (p.placed) nag(p); checkWin();
    }
    function turnHeld() { if (!grab || !grab.moved) return false; const p = grab.p; turn(p); const d = dims(p.cells); grab.ox = d[0] / 2; grab.oy = d[1] / 2; p.x = grab.mx - grab.ox * board.cs * p.s; p.y = grab.my - grab.oy * board.cs * p.s - (grab.touch ? board.cs * 0.55 : 0); return true; }
    const onKey = (e) => { if ((e.key === 'r' || e.key === 'R' || e.key === ' ') && turnHeld()) e.preventDefault(); };
    const onMenu = (e) => { e.preventDefault(); turnHeld(); };
    const onWheel = (e) => { if (turnHeld()) e.preventDefault(); };
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('contextmenu', onMenu); cv.addEventListener('wheel', onWheel, { passive: false });
    doc.addEventListener('keydown', onKey);
    const ro = new root.ResizeObserver(() => layout(true)); ro.observe(stage);
    const onHide = () => { if (AC) { try { if (doc.hidden) AC.suspend(); else AC.resume(); } catch (e) { /* closed */ } } };
    doc.addEventListener('visibilitychange', onHide);

    applyLook(); pickDiff(diff); startLevel(); home(); if (musicOn) music();
    raf = root.requestAnimationFrame(frame);

    return {
      destroy() {
        dead = true; root.cancelAnimationFrame(raf); clearInterval(musicTimer); timers.forEach((id) => clearTimeout(id)); timers.clear();
        ro.disconnect(); doc.removeEventListener('keydown', onKey); doc.removeEventListener('visibilitychange', onHide);
        if (AC) { try { AC.close(); } catch (e) { /* already closed */ } AC = null; }
        rootEl.remove();
      },
      // for tests
      peek: () => ({ L, P, board, occ, won, stuck, level, top, ghost, diff }),
      hint, go, home,
      atHome: () => winBox.classList.contains('on') && winBox.classList.contains('solid') && !!winBox.querySelector('.catsg-home'),
      sheetOpen: () => winBox.classList.contains('on')
    };
  }

  root.CatsGame = { mount, genLevel, solve, norm, rot, keyOf };
  root.CatsGame.DIFF_KEYS = ['easy', 'mid', 'hard'];
})(typeof window !== 'undefined' ? window : globalThis);
