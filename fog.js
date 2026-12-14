// Fog Decades: draws site/data/fog.json (made by build.py). Every number on the page
// is computed here from that file; nothing in the prose is typed in by hand.
"use strict";

const FOG = {
  // 0 = clear (pale sand), 8 = low cloud all day (slate grey)
  shade(v, dark) {
    if (v < 0) return null;
    const t = v / 8;
    const a = dark ? [58, 52, 40] : [244, 226, 186];
    const b = dark ? [196, 204, 214] : [84, 94, 108];
    return `rgb(${a.map((c, i) => Math.round(c + (b[i] - c) * t)).join(",")})`;
  },
  month(m) { return ["Jun", "Jul", "Aug"][m - 6]; },
  mean(xs) { return xs.reduce((s, x) => s + x, 0) / xs.length; },
  decade(stn, d) { return (stn.decades.find(x => x.decade === d) || {}).share; },
  // the sentence at the top: what changed, and when
  answer(data) {
    const s = data.stations.sfo, o = data.stations.oak;
    const f = x => x.toFixed(1);
    const sfoDrop = FOG.decade(s, 1950) - FOG.decade(s, 1960);
    const oakDrop = FOG.decade(o, 1950) - FOG.decade(o, 1960);
    const flat = Math.abs(s.slope_pp_per_decade) < 0.5;
    return `Not lately. At SFO, ${f(FOG.decade(s, 1950))}% of summer readings in the 1950s had low cloud; ` +
      `in the 1960s, ${f(FOG.decade(s, 1960))}% — a drop of ${f(sfoDrop)} points${oakDrop >= 1 ? ` (Oakland: ${f(oakDrop)})` : ", which Oakland does not share"}. ` +
      `Since ${data.trend_from} SFO has ${flat ? "barely moved" : "kept changing"} ` +
      `(${s.slope_pp_per_decade >= 0 ? "+" : ""}${f(s.slope_pp_per_decade)} points a decade), ` +
      `and Oakland has ${o.slope_pp_per_decade >= 0 ? "gained" : "lost"} ${f(Math.abs(o.slope_pp_per_decade))} points a decade.`;
  },
  // the middle half (25th to 75th percentile) of the summers since trend_from, linearly interpolated
  typical(st, from) {
    const xs = st.years.filter(r => r.year >= from).map(r => r.share).sort((a, b) => a - b);
    const q = p => { const i = (xs.length - 1) * p, lo = Math.floor(i); return xs[lo] + (xs[Math.ceil(i)] - xs[lo]) * (i - lo); };
    return [q(0.25), q(0.75)];
  },
  // one summer in words: its share, where it stands among the others, and one day if picked
  readout(data, key, year, day) {
    const st = data.stations[key], y = st.years.find(r => r.year === year);
    if (!y) return "";
    const clearer = st.years.filter(r => r.share < y.share).length;
    const name = key === "sfo" ? "SFO" : "Oakland";
    let s = `Summer ${y.year} at ${name}: ${y.share.toFixed(1)}% of readings had low cloud, ` +
      `foggier than ${clearer} of the ${st.years.length - 1} other summers on record.`;
    const [lo, hi] = FOG.typical(st, data.trend_from);
    s += ` The middle half of summers since ${data.trend_from} ran ${lo.toFixed(1)}–${hi.toFixed(1)}%, ` +
      `so this one was ${y.share < lo ? "clearer than usual" : y.share > hi ? "foggier than usual" : "typical"}.`;
    if (day != null && data.days[day]) {
      const [m, d] = data.days[day].split("-").map(Number);
      const when = `${FOG.month(m)} ${d}`, v = y.days[day];
      s += v < 0 ? ` ${when} has too few readings to say.` : ` ${when}: ${FOG.dayTimes(data, y, day)}.`;
    }
    return s;
  },
  // one date across the summers since trend_from: how many had low cloud at any reading that day (a day with too
  // few readings is left out), the same share over every summer day, and the likeliest and least likely dates
  dateShares(data, key) {
    const ys = data.stations[key].years.filter(r => r.year >= data.trend_from);
    return data.days.map((_, i) => { const vs = ys.map(r => r.days[i]).filter(v => v >= 0); return { i, low: vs.filter(v => v > 0).length, n: vs.length }; });
  },
  dateOdds(data, key, day) {
    const cs = FOG.dateShares(data, key), all = cs.filter(c => c.n), p = c => c.low / c.n;
    const low = all.reduce((s, c) => s + c.low, 0), n = all.reduce((s, c) => s + c.n, 0);
    return { ...cs[day], avg: n ? low / n : null,
      best: all.reduce((a, c) => (p(c) > p(a) ? c : a), all[0]), worst: all.reduce((a, c) => (p(c) < p(a) ? c : a), all[0]) };
  },
  dateSay(data, key, day) {
    if (day == null || !data.days[day]) return "";
    const o = FOG.dateOdds(data, key, day), name = key === "sfo" ? "SFO" : "Oakland";
    if (!o.n) return "";
    const when = i => { const [m, d] = data.days[i].split("-").map(Number); return `${FOG.month(m)} ${d}`; };
    const pc = c => Math.round(100 * c.low / c.n) + "%";
    return `Any year: since ${data.trend_from}, ${name} has had low cloud on ${when(day)} in ${o.low} of ${o.n} summers (${pc(o)}), ` +
      `against ${Math.round(100 * o.avg)}% for the average summer day. The likeliest date is ${when(o.best.i)} (${pc(o.best)}), ` +
      `the least ${when(o.worst.i)} (${pc(o.worst)}).`;
  },
  // the calendar's "every summer" view in words: what a shade means, and the likeliest and least likely dates
  oddsSay(data, key) {
    const o = FOG.dateOdds(data, key, 0), name = key === "sfo" ? "SFO" : "Oakland";
    if (!o.best) return "";
    const when = c => { const [m, d] = data.days[c.i].split("-").map(Number); return `${FOG.month(m)} ${d} (${Math.round(100 * c.low / c.n)}%)`; };
    return `Each date's shade is the share of summers since ${data.trend_from} with low cloud at ${name} at any reading that day. ` +
      `Likeliest ${when(o.best)}, least likely ${when(o.worst)}; tap a date for the summer picked above.`;
  },
  // the same summer, or the same day, at the other airport, so a pick reads across the Bay without switching tabs
  across(data, key, year, day) {
    const ok = key === "sfo" ? "oak" : "sfo", name = k => (k === "sfo" ? "SFO" : "Oakland");
    const y = data.stations[ok].years.find(r => r.year === year), me = data.stations[key].years.find(r => r.year === year);
    if (!me) return "";
    if (!y) return `${name(ok)} has no record for summer ${year}.`;
    if (day != null && data.days[day]) {
      const [m, d] = data.days[day].split("-").map(Number), there = y.days[day];
      return `Same day at ${name(ok)}, ${FOG.month(m)} ${d} ${year}: ` + (there < 0 ? "too few readings to say." : FOG.dayTimes(data, y, day) + ".");
    }
    return `Same summer at ${name(ok)}: ${y.share.toFixed(1)}% of readings had low cloud, against ${me.share.toFixed(1)}% at ${name(key)}.`;
  },
  // which of a day's readings had low cloud, by clock time: "low cloud at 5am and 8am, 2 of 8 readings".
  // Three or more low readings in a row read as a span; a reading that is missing is said, not counted as clear.
  dayTimes(data, y, day) {
    const bits = (h, i) => (h == null ? 255 : parseInt(h.slice(2 * i, 2 * i + 2), 16));
    const low = bits(y.low, day), seen = bits(y.seen, day), n = data.hours.length;
    const lows = [], gaps = [];
    for (let i = 0; i < n; i++) (seen >> i & 1 ? low >> i & 1 && lows.push(i) : gaps.push(data.hours[i]));
    const read = n - gaps.length, and = xs => xs.length > 1 ? xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1] : xs[0];
    const runs = [];
    for (const i of lows) (runs.length && runs[runs.length - 1].at(-1) === i - 1 ? runs[runs.length - 1].push(i) : runs.push([i]));
    const said = runs.flatMap(r => r.length >= 3 ? [`${data.hours[r[0]]}–${data.hours[r.at(-1)]}`] : r.map(i => data.hours[i]));
    const s = !lows.length ? `no low cloud at any of its ${read} readings`
      : lows.length === read ? `low cloud at all ${read} readings`
      : `low cloud at ${and(said)}, ${lows.length} of ${read} readings`;
    return s + (gaps.length ? ` (no ${and(gaps)} reading)` : "");
  },
  // each time of day's share of low readings, averaged over the summers from `from` to `to` (null where none read it)
  hourMeans(st, from, to = Infinity) { return FOG.means(st, "hours", from, to); },
  // the same for any per-summer list of shares: "hours" (8 times of day) or "months" (Jun, Jul, Aug)
  means(st, field, from, to = Infinity) {
    const ys = st.years.filter(r => r.year >= from && r.year <= to);
    return st.years[0][field].map((_, i) => {
      const xs = ys.map(r => r[field][i]).filter(v => v != null);
      return xs.length ? FOG.mean(xs) : null;
    });
  },
  // June, July or August: the picked summer's foggiest month, the usual order since trend_from, and where the
  // 1950s drop fell by month
  monthly(data, key, year) {
    const st = data.stations[key], y = st.years.find(r => r.year === year);
    if (!y) return "";
    const name = key === "sfo" ? "SFO" : "Oakland", f = x => x.toFixed(1), M = ["June", "July", "August"];
    const at = xs => xs.map((v, i) => [v, i]).filter(([v]) => v != null);
    const top = xs => at(xs).reduce((a, b) => (b[0] > a[0] ? b : a)), least = xs => at(xs).reduce((a, b) => (a[0] <= b[0] ? a : b));
    const now = FOG.means(st, "months", data.trend_from), was = FOG.means(st, "months", 1950, 1959);
    const [hi, h] = top(y.months), [nhi, nh] = top(now), [nlo, nl] = least(now);
    // how many summers since trend_from had that month on top (a summer missing a month is not counted)
    const since = st.years.filter(r => r.year >= data.trend_from && r.months.every(v => v != null));
    const wins = since.filter(r => top(r.months)[1] === nh).length;
    let s = `Summer ${y.year} at ${name} was foggiest in ${M[h]} (${f(hi)}% of readings). ` +
      `On average since ${data.trend_from}, ${M[nh]} is the foggiest month (${f(nhi)}%) and ${M[nl]} the clearest (${f(nlo)}%); ` +
      `${M[nh]} came out on top in ${wins} of ${since.length} summers.`;
    const both = was.map((w, i) => [w, now[i], i]).filter(r => r[0] != null && r[1] != null);
    if (both.length) {
      const [bw, bn, b] = both.reduce((a, c) => (a[0] - a[1] >= c[0] - c[1] ? a : c));
      const flat = both.filter(([w, n]) => Math.abs(w - n) < 1).map(([, , i]) => M[i]);
      if (bw > bn) s += ` Against the 1950s the biggest drop is in ${M[b]}: ${f(bw)}% then, ${f(bn)}% since`;
      s += flat.length ? `${bw > bn ? ", while" : " Against the 1950s,"} ${flat.join(" and ")} ${flat.length > 1 ? "have" : "has"} moved less than a point.` : bw > bn ? "." : "";
    }
    return s;
  },
  // one summer's day in words: the time the low cloud peaked, the time it was least, against the usual peak
  when(data, key, year) {
    const st = data.stations[key], y = st.years.find(r => r.year === year);
    if (!y) return "";
    const at = xs => xs.map((v, i) => [v, i]).filter(([v]) => v != null);
    const top = xs => at(xs).reduce((a, b) => (b[0] > a[0] ? b : a));
    const [hi, h] = top(y.hours), [lo, l] = at(y.hours).reduce((a, b) => (b[0] < a[0] ? b : a));
    const [mhi, mh] = top(FOG.hourMeans(st, data.trend_from));
    return `Summer ${y.year} at ${key === "sfo" ? "SFO" : "Oakland"}: low cloud peaked at ${data.hours[h]} ` +
      `(${hi.toFixed(1)}% of readings) and was least at ${data.hours[l]} (${lo.toFixed(1)}%). ` +
      `The average summer since ${data.trend_from} peaks at ${data.hours[mh]}, with ${mhi.toFixed(1)}%.`;
  },
  // the 1950s against the summers since trend_from, time by time: where the drop fell
  then(data, key) {
    const st = data.stations[key], was = FOG.hourMeans(st, 1950, 1959), now = FOG.hourMeans(st, data.trend_from);
    const both = was.map((w, i) => [w, now[i], i]).filter(([w, n]) => w != null && n != null);
    if (!both.length) return "";
    const f = x => x.toFixed(1), name = key === "sfo" ? "SFO" : "Oakland";
    const [bw, bn, b] = both.reduce((a, c) => (c[0] - c[1] > a[0] - a[1] ? c : a));
    const down = both.filter(([w, n]) => n < w).length, up = both.filter(([w, n]) => n > w).map(([, , i]) => data.hours[i]);
    let s = `Against the 1950s, the average summer at ${name} since ${data.trend_from} has less low cloud at ` +
      `${down === both.length ? "every one" : down} of the ${both.length} times`;
    s += up.length ? ` (more at ${up.join(" and ")}).` : ".";
    s += bw > bn ? ` The biggest drop is at ${data.hours[b]}: ${f(bw)}% of readings then, ${f(bn)}% since.` : "";
    return s + " Whether that is weather or a change in how ceilings were reported is not settled (below).";
  },
  // the n foggiest and n clearest summers on record, a tie going to the earlier summer
  records(data, key, n = 5) {
    const ys = data.stations[key].years.slice();
    const by = sign => ys.slice().sort((a, b) => sign * (b.share - a.share) || a.year - b.year).slice(0, n);
    return { fog: by(1), clear: by(-1) };
  },
  // the records in words: the two extremes, and how many of each list fall since trend_from beside how many summers do
  recordSay(data, key, n = 5) {
    const st = data.stations[key], { fog, clear } = FOG.records(data, key, n);
    if (!fog.length) return "";
    const name = key === "sfo" ? "SFO" : "Oakland", f = r => `${r.year} (${r.share.toFixed(1)}%)`;
    const since = rs => rs.filter(r => r.year >= data.trend_from).length;
    return `The foggiest summer at ${name} was ${f(fog[0])}, the clearest ${f(clear[0])}. ` +
      `Since ${data.trend_from}: ${since(fog)} of the ${fog.length} foggiest, ${since(clear)} of the ${clear.length} clearest, ` +
      `and ${since(st.years)} of all ${st.years.length} summers.`;
  },
  // the address of a picked airport, summer and day: #sfo-1990-07-15, #oak-2010, or #sfo; the calendar's
  // every-summer view adds -every (#sfo-every, #sfo-1990-07-15-every), so "which date is clearest" can be shared
  link(data, key, year, day, odds) {
    return "#" + key + (year == null ? "" : "-" + year + (day != null && data.days[day] ? "-" + data.days[day] : "")) + (odds ? "-every" : "");
  },
  // the reverse: null for anything that is not an airport; a summer the airport has no record of, or a day
  // outside the season, comes back as null so the page falls back to its default rather than a blank readout
  unlink(data, hash) {
    const m = /^#?(sfo|oak)(?:-(\d{4})(?:-(\d\d-\d\d))?)?(-every)?$/i.exec(hash || "");
    if (!m) return null;
    const key = m[1].toLowerCase(), year = m[2] ? Number(m[2]) : null, odds = !!m[4];
    if (year == null || !data.stations[key].years.some(r => r.year === year)) return { key, year: null, day: null, odds };
    const day = m[3] ? data.days.indexOf(m[3]) : -1;
    return { key, year, day: day < 0 ? null : day, odds };
  },
  // one summer as a calendar, a week to a row from Sunday: the columns before Jun 1, then one cell a day.
  // The grid's cells are 2-3 px wide on a phone, too small to tap a day; these are about 48.
  calendar(data, year) {
    const lead = new Date(Date.UTC(year, 5, 1)).getUTCDay();
    return { lead, cells: data.days.map((md, i) => {
      const [m, d] = md.split("-").map(Number);
      return { i, d, m, name: `${FOG.month(m)} ${d}` };
    }) };
  },
  // the text colour that reads best on a cell's shade: near-black or white, by contrast ratio
  ink(rgb) {
    const lum = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const [r, g, b] = rgb.match(/\d+/g).map(Number), L = 0.2126 * lum(r) + 0.7152 * lum(g) + 0.0722 * lum(b);
    // against #111 (L 0.0056) and #fff (L 1)
    return (L + 0.05) / 0.0556 >= 1.05 / (L + 0.05) ? "#111" : "#fff";
  },
  // which summer (row) and day (column) a point on the canvas falls on; day is null off the grid
  hit(L, x, y) {
    const r = Math.floor((y - L.top) / L.rh);
    if (r < 0 || r >= L.rows) return null;
    const c = Math.floor((x - L.left) / L.cw);
    return { row: r, day: c >= 0 && c < L.ndays ? c : null };
  },
};

function stats(data, key) {
  const st = data.stations[key];
  const last = st.decades[st.decades.length - 1];
  const sign = x => (x >= 0 ? "+" : "") + x.toFixed(1);
  return [
    [FOG.decade(st, 1950).toFixed(1) + "%", "of summer readings low, 1950s"],
    [FOG.decade(st, 1960).toFixed(1) + "%", "1960s"],
    [last.share.toFixed(1) + "%", `${last.decade}s (${last.years} summers so far)`],
    [sign(st.slope_pp_per_decade), `points a decade since ${data.trend_from}`],
  ];
}

// the picked summer's 8 times of day (or 3 months, field "months") as bars, each with a tick at the average
// summer since trend_from and a dashed one at the average 1950s summer
function hours(el, data, key, year, field = "hours") {
  const st = data.stations[key], y = st.years.find(r => r.year === year), mean = FOG.means(st, field, data.trend_from);
  const was = FOG.means(st, field, 1950, 1959), labels = field === "hours" ? data.hours : [6, 7, 8].map(FOG.month);
  const top = Math.max(10, ...[...y[field], ...mean, ...was].filter(v => v != null));
  el.innerHTML = labels.map((t, i) => {
    const v = y[field][i], m = mean[i], o = was[i];
    return `<div class="hr" role="listitem" aria-label="${t}: ${v == null ? "no readings" : v.toFixed(1) + "% low cloud"}">` +
      `<span class="v">${v == null ? "–" : Math.round(v) + "%"}</span>` +
      `<span class="col"><i class="bar" style="height:${v == null ? 0 : (100 * v / top).toFixed(1)}%"></i>` +
      (m == null ? "" : `<i class="avg" style="bottom:${(100 * m / top).toFixed(1)}%"></i>`) +
      (o == null ? "" : `<i class="old" style="bottom:${(100 * o / top).toFixed(1)}%"></i>`) +
      `</span><span class="t">${t}</span></div>`;
  }).join("");
}

// the record summers as buttons; a tap picks that summer, and the one already picked is pressed
function records(el, data, key, year) {
  const { fog, clear } = FOG.records(data, key);
  const row = (label, rs) => `<div class="rec" role="group" aria-label="${label} summers"><span class="rl">${label}</span>` +
    rs.map(r => `<button type="button" data-year="${r.year}" aria-pressed="${r.year === year}">` +
      `${r.year} <small>${r.share.toFixed(1)}%</small></button>`).join("") + `</div>`;
  el.innerHTML = row("Foggiest", fog) + row("Clearest", clear);
}

// the picked summer's days as buttons, shaded like the grid; the picked day is pressed. With pick.odds the same
// 92 dates are shaded by how many summers since trend_from had low cloud that day, a week to a row from Jun 1
// (a date has no weekday across years), each with its share, so a reader can scan for a clear date
function days(el, data, key, pick) {
  const y = data.stations[key].years.find(r => r.year === pick.year), dark = matchMedia("(prefers-color-scheme: dark)").matches;
  const cal = FOG.calendar(data, pick.year);
  if (pick.odds) {
    const cs = FOG.dateShares(data, key);
    el.setAttribute("aria-label", `Every summer since ${data.trend_from}, date by date`);
    el.innerHTML = cal.cells.map(c => {
      const o = cs[c.i], bg = o.n ? FOG.shade(8 * o.low / o.n, dark) : null, pc = o.n ? Math.round(100 * o.low / o.n) + "%" : "–";
      const say = o.n ? `low cloud in ${o.low} of ${o.n} summers (${pc})` : "too few readings";
      return `<button type="button" class="day odds${bg ? "" : " none"}" data-day="${c.i}" aria-pressed="${pick.day === c.i}"` +
        ` aria-label="${c.name}: ${say}" style="${bg ? `background:${bg};color:${FOG.ink(bg)};` : ""}">${c.d === 1 ? c.name : c.d}<small>${pc}</small></button>`;
    }).join("");
    return;
  }
  el.setAttribute("aria-label", `Summer ${pick.year}, day by day`);
  el.innerHTML = ["S", "M", "T", "W", "T", "F", "S"].map(w => `<span class="wd" aria-hidden="true">${w}</span>`).join("") +
    cal.cells.map(c => {
      const v = y.days[c.i], bg = FOG.shade(v, dark);
      const style = (c.i === 0 ? `grid-column-start:${cal.lead + 1};` : "") + (bg ? `background:${bg};color:${FOG.ink(bg)};` : "");
      const say = v < 0 ? "too few readings" : FOG.dayTimes(data, y, c.i);
      return `<button type="button" class="day${bg ? "" : " none"}" data-day="${c.i}" aria-pressed="${pick.day === c.i}"` +
        ` aria-label="${c.name}: ${say}" style="${style}">${c.d === 1 ? c.name : c.d}</button>`;
    }).join("");
}

function draw(canvas, data, key, pick) {
  const st = data.stations[key];
  const dark = matchMedia("(prefers-color-scheme: dark)").matches;
  const css = getComputedStyle(document.documentElement);
  const fg = css.getPropertyValue("--muted").trim(), line = css.getPropertyValue("--line").trim();
  // one row per calendar year, so a summer with no record (Oakland 2000-03) is a blank row, not a closed gap
  const first = st.years[0].year, rows = st.years[st.years.length - 1].year - first + 1;
  const W = canvas.clientWidth, ndays = data.days.length;
  const left = 44, barW = Math.min(120, W * 0.18), gap = 8, top = 18;
  const cw = (W - left - barW - gap) / ndays, rh = Math.max(4, Math.min(8, cw * 1.1));
  const H = top + rows * rh + 4;
  const dpr = window.devicePixelRatio || 1;
  canvas.style.height = H + "px"; canvas.width = W * dpr; canvas.height = H * dpr;
  const g = canvas.getContext("2d"); g.scale(dpr, dpr); g.clearRect(0, 0, W, H);
  g.font = "11px system-ui, sans-serif"; g.fillStyle = fg; g.textBaseline = "middle";
  ["Jun", "Jul", "Aug"].forEach((m, i) => g.fillText(m, left + data.days.findIndex(d => d.startsWith("0" + (6 + i))) * cw, 8));
  const maxShare = Math.max(...Object.values(data.stations).flatMap(s => s.years.map(y => y.share)));
  st.years.forEach(y => {
    const yy = top + (y.year - first) * rh;
    if (y.year % 10 === 0) {
      g.fillStyle = fg; g.fillText(String(y.year), 0, yy + rh / 2);
      g.fillStyle = line; g.fillRect(left, yy, W - left, 0.5);
    }
    y.days.forEach((v, c) => {
      const col = FOG.shade(v, dark);
      if (!col) return;
      g.fillStyle = col; g.fillRect(left + c * cw, yy, Math.ceil(cw), Math.ceil(rh));
    });
    g.fillStyle = css.getPropertyValue("--accent").trim();
    g.fillRect(left + ndays * cw + gap, yy + 0.5, barW * y.share / maxShare, rh - 1);
  });
  // each decade's average share, a dark tick across the bars, so the 1950s step shows against the noise
  g.fillStyle = css.getPropertyValue("--fg").trim();
  st.decades.forEach(d => {
    const y0 = Math.max(d.decade, first), y1 = Math.min(d.decade + 9, first + rows - 1);
    g.fillRect(left + ndays * cw + gap + barW * d.share / maxShare - 1, top + (y0 - first) * rh, 2, (y1 - y0 + 1) * rh);
  });
  const r = pick ? pick.year - first : -1;
  if (r >= 0 && r < rows) {
    g.strokeStyle = css.getPropertyValue("--fg").trim(); g.lineWidth = 1.5;
    g.strokeRect(left - 2, top + r * rh - 1.5, W - left + 1, rh + 3);
    if (pick.day != null) g.strokeRect(left + pick.day * cw - 1.5, top + r * rh - 3, cw + 3, rh + 6);
  }
  return { left, top, cw, rh, rows, ndays, first };
}

async function main() {
  const data = window.FOG_DATA || await (await fetch("data/fog.json")).json();
  const canvas = document.getElementById("grid");
  document.getElementById("answer").textContent = FOG.answer(data);
  document.getElementById("source").textContent = data.source;
  document.getElementById("built").textContent = data.generated;
  document.getElementById("hours-from").textContent = data.trend_from;
  document.getElementById("asos-year").textContent = data.asos_year;
  document.getElementById("asos-span").textContent = data.asos_span;
  const step = data.stations.sfo.asos_step_pp;
  document.getElementById("asos-step").textContent = (step >= 0 ? "+" : "") + step.toFixed(1);
  document.querySelectorAll(".lowm").forEach(e => (e.textContent = data.low_m));
  const dark = matchMedia("(prefers-color-scheme: dark)").matches;
  document.getElementById("ramp").style.background =
    `linear-gradient(90deg, ${FOG.shade(0, dark)}, ${FOG.shade(8, dark)})`;
  let key = "sfo", layout = null;
  const sel = document.getElementById("year");
  const years = () => data.stations[key].years.map(y => y.year);
  const pick = { year: years()[years().length - 1], day: null };
  // a shared link (#oak-1990-07-15) opens on its airport, summer and day; a bad one opens the default
  const open = () => {
    const h = FOG.unlink(data, location.hash);
    if (!h) return;
    key = h.key; pick.year = h.year == null ? years()[years().length - 1] : h.year; pick.day = h.day; pick.odds = h.odds;
  };
  const share = document.getElementById("permalink");
  const show = () => {
    if (!years().includes(pick.year)) { pick.year = years()[years().length - 1]; pick.day = null; }
    share.href = FOG.link(data, key, pick.year, pick.day, pick.odds);
    share.textContent = pick.odds ? "Link to this view" : pick.day == null ? "Link to this summer" : "Link to this day";
    sel.innerHTML = years().slice().reverse().map(y => `<option${y === pick.year ? " selected" : ""}>${y}</option>`).join("");
    document.getElementById("readout").textContent = FOG.readout(data, key, pick.year, pick.day);
    document.getElementById("odds").textContent = FOG.dateSay(data, key, pick.day);
    document.getElementById("across-say").textContent = FOG.across(data, key, pick.year, pick.day);
    const other = key === "sfo" ? "oak" : "sfo", sw = document.getElementById("across-go");
    sw.dataset.stn = other; sw.textContent = `Show ${other === "sfo" ? "SFO" : "Oakland"}`;
    sw.hidden = !data.stations[other].years.some(r => r.year === pick.year);
    document.getElementById("when").textContent = FOG.when(data, key, pick.year);
    document.getElementById("then").textContent = FOG.then(data, key);
    hours(document.getElementById("hours"), data, key, pick.year);
    document.getElementById("monthly").textContent = FOG.monthly(data, key, pick.year);
    hours(document.getElementById("months"), data, key, pick.year, "months");
    days(document.getElementById("days"), data, key, pick);
    document.querySelectorAll("#calview button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.odds === "1") === String(!!pick.odds)));
    document.getElementById("calview-year").textContent = `Summer ${pick.year}`;
    document.getElementById("calview-odds").textContent = `Every summer since ${data.trend_from}`;
    document.getElementById("calsay").textContent = pick.odds ? FOG.oddsSay(data, key) : "";
    document.getElementById("legend-lo").textContent = pick.odds ? "no summer" : "clear";
    document.getElementById("legend-hi").textContent = pick.odds ? "every summer" : "low cloud all day";
    document.getElementById("record-say").textContent = FOG.recordSay(data, key);
    records(document.getElementById("records"), data, key, pick.year);
    const i = years().indexOf(pick.year);
    document.getElementById("prev").disabled = i <= 0;
    document.getElementById("next").disabled = i >= years().length - 1;
    document.getElementById("stats").innerHTML = stats(data, key)
      .map(([b, s]) => `<div class="stat"><b>${b}</b><span>${s}</span></div>`).join("");
    document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-pressed", b.dataset.stn === key));
    layout = draw(canvas, data, key, pick);
  };
  // every pick rewrites the address in place (no history entry per tap), so the URL bar is always this view
  const picked = () => { show(); history.replaceState(null, "", FOG.link(data, key, pick.year, pick.day, pick.odds)); };
  // a tap's answer is the readout; on a phone it can sit a screen below the grid, so bring it into view
  const reveal = () => {
    const r = document.getElementById("readout"), q = r.getBoundingClientRect();
    if (q.top < 0 || q.bottom > innerHeight)
      r.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const move = d => { const ys = years(), i = ys.indexOf(pick.year) + d; if (ys[i]) { pick.year = ys[i]; picked(); } };
  document.getElementById("prev").addEventListener("click", () => move(-1));
  document.getElementById("next").addEventListener("click", () => move(1));
  sel.addEventListener("change", () => { pick.year = Number(sel.value); picked(); });
  canvas.addEventListener("click", e => {
    const b = canvas.getBoundingClientRect(), h = layout && FOG.hit(layout, e.clientX - b.left, e.clientY - b.top);
    if (!h || !years().includes(layout.first + h.row)) return;
    pick.year = layout.first + h.row; pick.day = h.day; picked(); reveal();
  });
  document.getElementById("days").addEventListener("click", e => {
    const b = e.target.closest("button[data-day]");
    if (!b) return;
    const i = Number(b.dataset.day);
    pick.day = pick.day === i ? null : i; picked();
    const again = document.querySelector(`#days [data-day="${i}"]`);
    if (again) again.focus({ preventScroll: true });
    reveal();
  });
  // the calendar's two views: the picked summer, or every summer since trend_from; the day pick carries over
  document.getElementById("calview").addEventListener("click", e => {
    const b = e.target.closest("button[data-odds]");
    if (b) { pick.odds = b.dataset.odds === "1"; picked(); }
  });
  document.getElementById("records").addEventListener("click", e => {
    const b = e.target.closest("button[data-year]");
    if (!b) return;
    pick.year = Number(b.dataset.year); pick.day = null; picked(); reveal();
  });
  document.querySelectorAll(".tabs button").forEach(b => b.addEventListener("click", () => { key = b.dataset.stn; picked(); }));
  // the other airport, same summer and day: the tab's own switch, then back to the readout it changed
  document.getElementById("across-go").addEventListener("click", e => { key = e.currentTarget.dataset.stn; picked(); reveal(); });
  // the share sheet on a phone, the clipboard elsewhere; if neither works the link just opens itself
  share.addEventListener("click", async e => {
    const url = share.href;
    try {
      if (navigator.share) { e.preventDefault(); await navigator.share({ title: document.title, text: ["readout", "odds", "calsay"].map(id => document.getElementById(id).textContent).filter(Boolean).join(" "), url }); }
      else if (navigator.clipboard) { e.preventDefault(); await navigator.clipboard.writeText(url); share.textContent = "Link copied"; }
    } catch (_) { /* dismissed or refused: the href is still in the address bar */ }
  });
  addEventListener("hashchange", () => { open(); show(); });
  addEventListener("resize", show);
  open();
  show();
}

if (typeof window !== "undefined") main();
else module.exports = { FOG, stats, hours, days, records };
