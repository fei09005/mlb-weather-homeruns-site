// 天氣與全壘打網站：依 window.DATA（s06_site.py 產生）與下拉條件繪製各頁內容。
(function () {
  "use strict";
  const D = window.DATA, root = document.body.dataset.root, page = document.body.dataset.page;
  const KEY = "mlbw-state", DEF = { s: "all", v: "temp_game", u: "inn" };
  const VARS = { temp_game: { name: "氣溫", step: "每升 5°C" }, wind_game: { name: "風速", step: "每升 1 m/s" } };
  const CLS = { high: "明顯高於基準", near: "接近基準", low: "明顯低於基準" };
  const COLOR = { high: "#2f7de1", near: "#8a94a3", low: "#e4572e", base: "#10294a", open: "#2a9d8f", retr: "#f4a024", fixed: "#7b5ea7" };
  const card = (big, small, k) => `<div class="card kpi c-${k}"><b>${big}</b><span>${small}</span></div>`;
  // 氣溫分組的點：冷（藍）→ 溫（黃）→ 熱（紅）
  function heat(t) {
    const stops = [[5, [47, 125, 225]], [20, [244, 160, 36]], [32, [228, 87, 46]]];
    if (t <= stops[0][0]) return `rgb(${stops[0][1]})`;
    for (let i = 1; i < stops.length; i++) {
      const [t1, c1] = stops[i], [t0, c0] = stops[i - 1];
      if (t <= t1) { const f = (t - t0) / (t1 - t0); return `rgb(${c0.map((v, k) => Math.round(v + f * (c1[k] - v))).join(",")})`; }
    }
    return `rgb(${stops[stops.length - 1][1]})`;
  }
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---- 條件：URL 參數優先，其次 localStorage；改變後兩邊都寫，並帶到所有內部連結 ----
  function load() {
    const st = Object.assign({}, DEF);
    try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { /* 無法用 localStorage 時只靠 URL */ }
    const q = new URLSearchParams(location.search);
    for (const k of ["s", "v", "u"]) if (q.get(k)) st[k] = q.get(k);
    if (!D.scopes[st.s]) st.s = DEF.s;
    if (!VARS[st.v]) st.v = DEF.v;
    if (st.u !== "inn" && st.u !== "game") st.u = DEF.u;
    return st;
  }
  const st = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* 同上 */ }
    const qs = `?s=${st.s}&v=${st.v}&u=${st.u}`;
    try { history.replaceState(null, "", location.pathname + qs); } catch (e) { /* file:// 有時不允許 */ }
    document.querySelectorAll("a[href]").forEach((a) => {
      const h = a.getAttribute("href");
      if (!/^(https?:|mailto:|#)/.test(h)) a.setAttribute("href", h.split("?")[0] + qs);
    });
  }

  // ---- 數字格式 ----
  const S = () => D.scopes[st.s];
  const scopeName = () => (st.s === "all" ? `全部球季（${D.years[0]}–${D.years[D.years.length - 1]}）` : `${st.s} 球季`);
  const conv = (x, h) => (st.u === "inn" ? x : (x / 100) * h);
  const num = (x) => (st.u === "inn" ? `${x >= 0 ? "+" : ""}${x.toFixed(1)}%` : `${x >= 0 ? "+" : ""}${x.toFixed(2)} 支`);
  const unitLabel = () => `${VARS[st.v].name}${VARS[st.v].step}，${st.u === "inn" ? "每局全壘打變化（%）" : "每場（9 局）全壘打多幾支"}`;
  const fx = (e, h) => (e ? num(conv(e.pct, h)) : "—");
  const ci = (e, h) => (e ? `${num(conv(e.lo, h))} 至 ${num(conv(e.hi, h))}` : "—");
  const full = (e, h) => (e ? `${fx(e, h)}（95% CI ${ci(e, h)}，n = ${e.n.toLocaleString()}）` : "無法估計（場數不足或沒有比賽）");
  const base = () => S().models.main && S().models.main[st.v];
  const cls = (e, b) => (!e || !b ? null : e.lo > b.pct ? "high" : e.hi < b.pct ? "low" : "near");
  const parkHref = (code) => `${root}parks/${code}.html`;
  const roofName = (r) => D.roof[r] || r;
  const regionName = (r) => D.region[r] || r;

  // ---- 圖：點＋信賴區間（森林圖） ----
  function forest(rows, opt) {
    opt = opt || {};
    const W = 760, L = 210, R = 120, rowH = 26, top = 24, H = top + rows.length * rowH + 34;
    const vals = [0];
    rows.forEach((r) => { if (r.e) vals.push(conv(r.e.lo, r.h), conv(r.e.hi, r.h)); });
    if (opt.base != null) vals.push(opt.base);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const pad = (hi - lo) * 0.06 || 1; lo -= pad; hi += pad;
    const x = (v) => L + ((v - lo) / (hi - lo)) * (W - L - R);
    let g = "";
    ticks(lo, hi).forEach((t) => {
      g += `<line x1="${x(t)}" x2="${x(t)}" y1="${top - 6}" y2="${H - 28}" stroke="#e5e7eb"/>`;
      g += `<text x="${x(t)}" y="${H - 12}" text-anchor="middle" class="tick">${num(t)}</text>`;
    });
    g += `<line x1="${x(0)}" x2="${x(0)}" y1="${top - 6}" y2="${H - 28}" stroke="#9ca3af"/>`;
    if (opt.base != null) {
      g += `<line x1="${x(opt.base)}" x2="${x(opt.base)}" y1="${top - 6}" y2="${H - 28}" stroke="${COLOR.base}" stroke-dasharray="4 3"/>`;
      g += `<text x="${x(opt.base)}" y="${top - 10}" text-anchor="middle" class="tick">基準 ${num(opt.base)}</text>`;
    }
    rows.forEach((r, i) => {
      const y = top + i * rowH + rowH / 2, c = COLOR[r.c] || COLOR.near;
      const label = esc(r.label), short = esc(r.label.length > 26 ? r.label.slice(0, 25) + "…" : r.label);
      g += `<text x="${L - 8}" y="${y + 4}" text-anchor="end" class="lab"><title>${label}</title>${r.href ? `<a href="${r.href}">${short}</a>` : short}</text>`;
      if (!r.e) { g += `<text x="${L + 4}" y="${y + 4}" class="tick">無法估計</text>`; return; }
      const a = conv(r.e.lo, r.h), b = conv(r.e.hi, r.h), m = conv(r.e.pct, r.h);
      g += `<line x1="${x(a)}" x2="${x(b)}" y1="${y}" y2="${y}" stroke="${c}" stroke-width="2"/>`;
      g += `<circle cx="${x(m)}" cy="${y}" r="5" fill="${c}"><title>${label}：${full(r.e, r.h)}</title></circle>`;
      g += `<text x="${W - R + 8}" y="${y + 4}" class="tick">${num(m)}</text>`;
    });
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opt.title || unitLabel())}">${g}</svg><p class="axis">${esc(unitLabel())}；橫線是 95% 信賴區間。</p>`;
  }

  // ---- 圖：分組平均折線 ----
  function line(pts, xl, yl, scale, color) {
    if (!pts.length) return "<p>沒有足夠的比賽可以分組。</p>";
    const W = 760, H = 320, L = 60, R = 20, T = 16, B = 46;
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y * scale);
    let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const py = (y1 - y0) * 0.1 || 0.1; y0 -= py; y1 += py;
    if (x1 === x0) { x0 -= 1; x1 += 1; }
    const X = (v) => L + ((v - x0) / (x1 - x0)) * (W - L - R), Y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
    let g = "";
    ticks(y0, y1).forEach((t) => { g += `<line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}" stroke="#e5e7eb"/><text x="${L - 6}" y="${Y(t) + 4}" text-anchor="end" class="tick">${t.toFixed(scale > 1 ? 2 : 3)}</text>`; });
    ticks(x0, x1).forEach((t) => { g += `<text x="${X(t)}" y="${H - B + 18}" text-anchor="middle" class="tick">${t}</text>`; });
    const xy = pts.map((p) => `${X(p.x)},${Y(p.y * scale)}`).join(" "), lc = color ? "#f4a024" : COLOR.high;
    g += `<defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${lc}" stop-opacity=".35"/><stop offset="1" stop-color="${lc}" stop-opacity="0"/></linearGradient></defs>`;
    g += `<polygon fill="url(#fill)" points="${X(pts[0].x)},${H - B} ${xy} ${X(pts[pts.length - 1].x)},${H - B}"/>`;
    g += `<polyline fill="none" stroke="${color ? "#c77c00" : COLOR.high}" stroke-width="2.5" points="${xy}"/>`;
    pts.forEach((p) => { g += `<circle cx="${X(p.x)}" cy="${Y(p.y * scale)}" r="5.5" stroke="#fff" stroke-width="1.5" fill="${color ? color(p.x) : COLOR.high}"><title>${p.x}：${(p.y * scale).toFixed(3)}（${p.n} 場）</title></circle>`; });
    g += `<text x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle" class="lab">${esc(xl)}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(yl)}">${g}</svg><p class="axis">縱軸：${esc(yl)}；每點至少 10 場，滑鼠移到點上看場數。</p>`;
  }

  function ticks(lo, hi) {
    const span = hi - lo, raw = span / 5, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => span / s <= 6);
    const out = [];
    for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) out.push(+t.toFixed(10));
    return out;
  }

  function table(id, head, rows) {
    $(id).innerHTML = `<thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${i && /^[+\-−\d—]/.test(String(c)) ? " class=num" : ""}>${c}</td>`).join("")}</tr>`).join("")}</tbody>`;
  }

  // 露天球場與基準的比較，排行、首頁、球場清單共用
  function openParks() {
    const b = base();
    return Object.entries(S().parks)
      .filter(([k]) => D.parks[k].roof === "open")
      .map(([k, p]) => ({ code: k, name: D.parks[k].name, region: D.parks[k].region, games: p.games, h: p.hr9, e: p[st.v], c: cls(p[st.v], b) }));
  }

  // ---- 各頁 ----
  const render = {
    home() {
      const s = S(), m = s.models.main || {}, h = s.hr9.open, dome = (s.models.placebo_dome || {})[st.v];
      const c = openParks().filter((p) => p.e).map((p) => p.c);
      $("kpis").innerHTML =
        card(fx(m.temp_game, h), `氣溫每升 5°C（95% CI ${ci(m.temp_game, h)}，n = ${m.temp_game ? m.temp_game.n.toLocaleString() : 0}）`, "heat") +
        card(fx(m.wind_game, h), `風速每升 1 m/s（95% CI ${ci(m.wind_game, h)}，n = ${m.wind_game ? m.wind_game.n.toLocaleString() : 0}）`, "sky") +
        card((m.temp_game ? m.temp_game.n : 0).toLocaleString(), `主模型場數（露天球場，${scopeName()}）`, "navy") +
        card(fx(dome, s.hr9.fixed), `固定屋頂（安慰劑）：${VARS[st.v].name}${dome ? `，95% CI ${ci(dome, s.hr9.fixed)}，n = ${dome.n}` : "，這段期間沒有比賽"}`, "purple") +
        card(`${c.filter((x) => x === "high").length} 高 ／ ${c.filter((x) => x === "low").length} 低`, `明顯高於／低於基準的露天球場（${VARS[st.v].name}，共 ${c.length} 座有估計）`, "grass");
    },
    ranking() {
      const b = base(), reg = $("f-region").value, sort = $("f-sort").value;
      let rows = openParks().filter((p) => !reg || p.region === reg);
      const val = (p) => (p.e ? p.e.pct : -Infinity);
      rows.sort(sort === "asc" ? (a, c) => (a.e ? a.e.pct : Infinity) - (c.e ? c.e.pct : Infinity)
        : sort === "games" ? (a, c) => c.games - a.games : sort === "name" ? (a, c) => a.name.localeCompare(c.name) : (a, c) => val(c) - val(a));
      const est = rows.filter((p) => p.e), n = (k) => est.filter((p) => p.c === k).length;
      $("rank-summary").innerHTML = `${scopeName()}・${VARS[st.v].name}：<b class="hi">${n("high")}</b> 座明顯高於基準、<b class="lo">${n("low")}</b> 座明顯低於、${n("near")} 座接近基準（共 ${est.length} 座露天球場有估計${rows.length > est.length ? `；另 ${rows.length - est.length} 座場數不足 50 場，不估` : ""}）。基準＝${full(b, S().hr9.open)}。`;
      $("rank-chart").innerHTML = forest(rows.map((p) => ({ label: p.name, e: p.e, h: p.h, c: p.c, href: parkHref(p.code) })), { base: b ? conv(b.pct, S().hr9.open) : null });
      table("rank-table", ["球場", "地區", "場數", "效果", "95% CI", "÷ 基準", "判定"], rows.map((p) => [
        `<a href="${parkHref(p.code)}">${esc(p.name)}</a>`, regionName(p.region), p.games.toLocaleString(), fx(p.e, p.h), ci(p.e, p.h),
        p.e && b ? `${(p.e.pct / b.pct).toFixed(2)}×` : "—", p.c ? `<span class="tag ${p.c}">${CLS[p.c]}</span>` : "場數不足"]));
    },
    relation() {
      const s = S(), inn = st.u === "inn";
      $("bins-title").textContent = `${VARS[st.v].name}分組平均（露天球場，${scopeName()}）`;
      $("bins-chart").innerHTML = line(s.bins[st.v], st.v === "temp_game" ? "比賽時段平均氣溫（°C，每 2°C 一組）" : "比賽時段平均風速（m/s，每 1 m/s 一組）",
        inn ? "每局全壘打數（兩隊合計，支）" : "每場（9 局）全壘打數（兩隊合計，支）", inn ? 1 : 9, st.v === "temp_game" ? heat : null);
      const names = { baseline: "只有天氣（不控制球場、球隊）", main: "主模型", month_fe: "主模型＋月份", alt_station: "改用第二近測站", no_shortened: "排除提前結束的比賽",
        retractable: "開閉式屋頂球場", placebo_dome: "固定屋頂球場（安慰劑）" };
      const rows = [];
      for (const [mdl, label] of Object.entries(names)) {
        const e = (s.models[mdl] || {})[st.v];
        if (e) rows.push({ label, e, h: mdl === "retractable" ? s.hr9.retractable : mdl === "placebo_dome" ? s.hr9.fixed : s.hr9.open });
      }
      for (const r of Object.keys(D.region)) {
        const e = (s.models.region || {})[`${st.v}:region[${r}]`];
        if (e) rows.push({ label: `地區：${regionName(r)}`, e, h: s.hr9.open });
      }
      $("models-chart").innerHTML = forest(rows.map((r) => Object.assign({ c: r.e.lo > 0 ? "high" : r.e.hi < 0 ? "low" : "near" }, r)));
      table("models-table", ["模型", "效果", "95% CI", "p 值", "n"], rows.map((r) => [esc(r.label), fx(r.e, r.h), ci(r.e, r.h), r.e.p < 0.001 ? "< 0.001" : r.e.p.toFixed(3), r.e.n.toLocaleString()]));
    },
    roof() {
      const s = S(), m = s.models;
      const rows = [
        { label: "露天（主模型）", e: (m.main || {})[st.v], h: s.hr9.open },
        { label: "開閉式屋頂", e: (m.retractable || {})[st.v], h: s.hr9.retractable },
        { label: "固定屋頂（安慰劑）", e: (m.placebo_dome || {})[st.v], h: s.hr9.fixed }];
      ["open", "retr", "fixed"].forEach((k, i) => { rows[i].c = k; });
      $("roof-chart").innerHTML = forest(rows);
      const d = rows[2].e;
      $("roof-text").innerHTML = d
        ? `固定屋頂球場的 95% 信賴區間 ${ci(d, s.hr9.fixed)} <b>${d.lo < 0 && d.hi > 0 ? "包含 0" : "不包含 0"}</b>，${d.lo < 0 && d.hi > 0 ? "符合「室內不受室外天氣影響」的預期" : "和預期不符，需要留意"}（只有 1 座固定屋頂球場、${d.n} 場，區間很寬）。`
        : `${scopeName()}的資料裡沒有固定屋頂球場的比賽。`;
      table("roof-table", ["組別", "場數", "效果", "95% CI"], rows.map((r) => [r.label, r.e ? r.e.n.toLocaleString() : "0", fx(r.e, r.h), ci(r.e, r.h)]));
    },
    parks() {
      const b = base();
      const rows = Object.entries(D.parks).map(([k, p]) => ({ k, p, s: S().parks[k] })).sort((a, c) => a.p.name.localeCompare(c.p.name));
      table("parks-table", ["球場", "代碼", "屋頂", "地區", "場數", "效果", "95% CI", "和基準比"], rows.map(({ k, p, s }) => [
        `<a href="${parkHref(k)}">${esc(p.name)}</a>`, k, roofName(p.roof), regionName(p.region), s ? s.games.toLocaleString() : "0",
        s ? fx(s[st.v], s.hr9) : "—", s ? ci(s[st.v], s.hr9) : "—", s && s[st.v] && b ? `<span class="tag ${cls(s[st.v], b)}">${CLS[cls(s[st.v], b)]}</span>` : "—"]));
    },
    park() {
      const code = document.body.dataset.park, p = D.parks[code], s = S().parks[code], b = base();
      if (!s) { $("park-kpis").innerHTML = ""; $("park-chart").innerHTML = ""; $("park-text").textContent = `${scopeName()}這座球場沒有進入分析的比賽。`; return; }
      $("park-kpis").innerHTML = card(s.games.toLocaleString(), `場數（${scopeName()}）`, "navy") + card(`${s.temp}°C`, "比賽時段平均氣溫", "heat") +
        card(`${s.wind} m/s`, "比賽時段平均風速", "sky") + card(s.hr9.toFixed(2), "每 9 局全壘打（兩隊合計）", "grass");
      const e = s[st.v], c = cls(e, b);
      $("park-chart").innerHTML = forest([{ label: p.name, e, h: s.hr9, c }, { label: "基準（露天球場合併）", e: b, h: S().hr9.open, c: "base" }]);
      $("park-text").innerHTML = !e
        ? `這座球場${scopeName()}只有 ${s.games} 場，少於 50 場，不單獨估計天氣效果。`
        : `${VARS[st.v].name}${VARS[st.v].step}：${full(e, s.hr9)}。判定：<span class="tag ${c}">${CLS[c]}</span>` +
          (p.roof !== "open" ? `<br><span class="muted">注意：這是${roofName(p.roof)}球場，基準是露天球場合併的效果，排行只比露天球場。</span>` : "");
    },
    method() {},
  };

  // ---- 搜尋：點搜尋框打開球隊列表，可以滑動找，也可以輸入隊名或球場名篩選 ----
  function initSearch() {
    const q = $("q"), box = $("team-list");
    let html = `<p class="hint">滑動找球隊，或輸入隊名、球場名篩選</p>`, reg = null;
    D.teams.forEach((t) => {
      if (t.region !== reg) { reg = t.region; html += `<div class="grp g-${reg}">${esc(regionName(reg))}</div>`; }
      t.parks.forEach((pk, i) => {
        const p = D.parks[pk.code];
        const key = [t.zh, t.en, ...t.codes, p.name, pk.code].join(" ").toLowerCase();
        html += `<a class="opt${i ? " sub" : ""}" data-key="${esc(key)}" data-own="${esc((p.name + " " + pk.code).toLowerCase())}" data-t="${esc(t.zh)}" href="${parkHref(pk.code)}">` +
          (i ? `<span class="nm">↳ ${esc(p.name)}</span>`
            : `<span class="nm"><b>${esc(t.zh)}</b> <span class="en">${esc(t.en)}</span></span><span class="pk">${esc(p.name)}</span>`) +
          `<small>${roofName(p.roof)}・${pk.games} 場</small></a>`;
      });
    });
    box.innerHTML = html + `<p class="none" hidden>找不到符合的球隊或球場</p>`;
    const opts = [...box.querySelectorAll(".opt")], vis = () => opts.filter((o) => !o.hidden);
    const term = () => q.value.trim().toLowerCase();
    function filter() {
      const s = term(), hit = new Set(opts.filter((o) => o.dataset.key.includes(s)).map((o) => o.dataset.t));
      // 球隊的主球場那一列：只要該隊有任何一列符合就顯示，讓「↳ 其他球場」不會沒有隊名
      opts.forEach((o) => { o.hidden = !(o.dataset.key.includes(s) || (!o.classList.contains("sub") && hit.has(o.dataset.t))); });
      box.querySelectorAll(".grp").forEach((g) => {
        let n = g.nextElementSibling, any = false;
        while (n && n.classList.contains("opt")) { any = any || !n.hidden; n = n.nextElementSibling; }
        g.hidden = !any;
      });
      box.querySelector(".none").hidden = vis().length > 0;
    }
    const open = (v) => { box.hidden = !v; q.setAttribute("aria-expanded", String(v)); };
    q.addEventListener("focus", () => { filter(); open(true); });
    q.addEventListener("click", () => open(true));
    q.addEventListener("input", () => { filter(); open(true); $("q-msg").textContent = ""; box.scrollTop = 0; });
    document.addEventListener("click", (e) => { if (!e.target.closest(".combo")) open(false); });
    q.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); open(true); if (vis()[0]) vis()[0].focus(); }
      if (e.key === "Escape") open(false);
    });
    box.addEventListener("keydown", (e) => {
      const v = vis(), i = v.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); (v[i + 1] || v[i]).focus(); }
      if (e.key === "ArrowUp") { e.preventDefault(); if (i > 0) v[i - 1].focus(); else q.focus(); }
      if (e.key === "Escape") { open(false); q.focus(); }
    });
    document.querySelector("form.search").addEventListener("submit", (ev) => {
      ev.preventDefault();
      const s = term();
      if (!s) { open(true); return; }
      filter();
      // 優先跳到球場本身符合的那一列（例如輸入 TAM02 要去 Steinbrenner Field，不是光芒的主球場）
      const hit = vis().find((o) => o.dataset.own.includes(s)) || vis()[0];
      if (hit) location.href = hit.href;
      else $("q-msg").textContent = `找不到「${q.value}」`;
    });
  }

  function draw() { render[page](); save(); }
  for (const k of ["s", "v", "u"]) {
    const el = $(`sel-${k}`);
    if (!el) continue;
    el.value = st[k];
    el.addEventListener("change", () => { st[k] = el.value; draw(); });
  }
  ["f-region", "f-sort"].forEach((id) => $(id) && $(id).addEventListener("change", draw));
  initSearch();
  draw();
})();
