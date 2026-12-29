const GB = 1000000000;

function pad(n) { return n < 10 ? "0" + n : "" + n; }
function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
function usageGB(v) { return (Math.max(0, Number(v) || 0) / GB).toFixed(1) + " GB"; }
function text(style, value, extra) {
  return Object.assign({ type: "text", style, text: value }, extra || {});
}
function headerValue(headers, key) {
  if (!headers) return "";
  if (typeof headers.get === "function") {
    const v = headers.get(key);
    if (v) return v;
  }
  if (typeof headers.toObject === "function") headers = headers.toObject();
  const lk = key.toLowerCase();
  for (const k in headers) if (String(k).toLowerCase() === lk) return headers[k];
  return "";
}
function parseUserInfo(s) {
  const o = {};
  String(s || "").split(";").forEach((seg) => {
    const i = seg.indexOf("=");
    if (i < 0) return;
    const k = seg.slice(0, i).trim().toLowerCase();
    const v = seg.slice(i + 1).trim();
    if (/^\d+$/.test(v)) o[k] = parseInt(v, 10);
  });
  return o;
}
function resetInfo(day) {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
  const dayCur = Math.min(day, new Date(y, m + 1, 0).getDate());
  let next, days;
  if (d <= dayCur) {
    next = new Date(y, m, dayCur);
    days = dayCur - d;
  } else {
    const nd = Math.min(day, new Date(y, m + 2, 0).getDate());
    next = new Date(y, m + 1, nd);
    days = Math.round((next - new Date(y, m, d)) / 86400000);
  }
  return { date: next, days };
}
function expireOf(v) {
  let t = Number(v) || 0;
  if (t <= 0) return null;
  if (t > 1e12) t = Math.floor(t / 1000);
  const d = new Date(t * 1000);
  return isNaN(d.getTime()) || d.getFullYear() < 2000 ? null : d;
}

// 流量预警渐变：0% 青绿 → 50% 黄 → 75% 橙 → 90%+ 红，段间线性插值
const STOPS = [[0, [20, 184, 166]], [50, [234, 179, 8]], [75, [249, 115, 22]], [90, [239, 68, 68]]];
function gradColor(pr) {
  if (!Number.isFinite(pr)) return "#14b8a6";
  const p = Math.min(90, Math.max(0, pr));
  for (let i = 1; i < STOPS.length; i++) {
    if (p <= STOPS[i][0]) {
      const [p0, c0] = STOPS[i - 1], [p1, c1] = STOPS[i];
      const t = (p - p0) / (p1 - p0);
      const c = c0.map((v, j) => Math.round(v + (c1[j] - v) * t));
      return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
    }
  }
  return "#ef4444";
}

function cardShell(children) {
  return { type: "vstack", spacing: 6, padding: 12, background: "well", cornerRadius: 16, children };
}

export function buildCard(name, info, resetDay, stale) {
  const used = (Number(info.upload) || 0) + (Number(info.download) || 0);
  const total = Number(info.total) || 0;
  const remaining = Math.max(0, total - used);
  const pr = total > 0 ? (used / total) * 100 : null;
  const tone = gradColor(pr);
  const lines = [name];
  if (total > 0) {
    lines.push("已用 " + usageGB(used) + " / " + usageGB(total) + "（" + pr.toFixed(0) + "%）");
    lines.push("剩余 " + usageGB(remaining));
  } else {
    lines.push("已用 " + usageGB(used) + " · 总量不限");
  }
  const meta = [];
  if (resetDay) {
    const ri = resetInfo(resetDay);
    meta.push("每月 " + resetDay + " 日重置 · 下次 " + ymd(ri.date) + "（" + ri.days + " 天后）");
  }
  const exp = expireOf(info.expire);
  if (exp) meta.push("到期 " + ymd(exp));
  if (stale) meta.push("缓存数据，本次更新失败");
  lines.push(...meta);
  const children = [
    { type: "hstack", spacing: 8, children: [
      { type: "icon", symbol: "airplane", size: 18, color: "aqua" },
      text("title", name, { color: "aqua", weight: "semibold" }),
      { type: "spacer" },
      { type: "badge", text: resetDay ? resetDay + " 日重置" : "流量", tone: "neutral" }
    ] },
    text("caption", "REMAINING", { color: "secondary" }),
    { type: "hstack", spacing: 8, align: "firstTextBaseline", children: [
      text("hero", total > 0 ? usageGB(remaining) : "不限量", { color: tone, weight: "bold", monospacedDigits: true }),
      { type: "spacer" },
      text("headline", pr === null ? "--" : pr.toFixed(1) + "%", { color: tone, monospacedDigits: true })
    ] }
  ];
  if (pr !== null) children.push({ type: "progress", value: Math.min(1, Math.max(0, pr / 100)), height: 6, color: tone, tone: "tide" });
  children.push({ type: "hstack", spacing: 8, children: [
    text("caption", "已用 " + usageGB(used), { color: "secondary" }),
    { type: "spacer" },
    text("caption", total > 0 ? "总量 " + usageGB(total) : "总量不限", { color: "secondary" })
  ] });
  for (const m of meta) children.push(text("caption", m, { color: "secondary" }));
  return { view: cardShell(children), lines, pr, stale: !!stale };
}

export function errorCard(name, message) {
  return {
    view: cardShell([
      { type: "hstack", spacing: 8, children: [
        { type: "icon", symbol: "airplane", size: 18, color: "coral" },
        text("title", name, { color: "coral", weight: "semibold" }),
        { type: "spacer" },
        { type: "badge", text: "获取失败", tone: "error" }
      ] },
      text("caption", String(message), { color: "secondary" })
    ]),
    lines: [name + " 获取失败：" + String(message)],
    pr: null,
    stale: false,
    error: true
  };
}

export function buildPanel(cards) {
  const worst = cards.reduce((a, c) => (c.pr !== null && (a === null || c.pr > a) ? c.pr : a), null);
  const anyError = cards.some((c) => c.error);
  const anyStale = cards.some((c) => c.stale);
  return {
    title: "机场流量",
    chrome: "minimal",
    tone: anyError || (worst !== null && worst >= 90) ? "error" : anyStale || (worst !== null && worst >= 80) ? "warn" : "good",
    content: cards.map((c) => c.lines.join("\n")).join("\n\n"),
    view: { type: "vstack", spacing: 10, children: cards.map((c) => c.view) }
  };
}

function readGroups(args) {
  const groups = [];
  for (let i = 1; i <= 3; i++) {
    const legacy = i === 1;
    const name = String(args["AIRPORT_NAME_" + i] || (legacy ? args["airport-name"] : "") || "").trim();
    const resetRaw = args["RESET_DAY_" + i] ?? (legacy ? args["reset-day"] : undefined);
    const resetNum = Number(resetRaw);
    const resetDay = resetNum >= 1 && resetNum <= 31 ? resetNum : null;
    const url = String(args["SUBSCRIPTION_URL_" + i] || (legacy ? args["subscription-url"] : "") || "").trim();
    if (/^https?:\/\//i.test(url)) {
      groups.push({ index: i, name: name || "机场 " + i, resetDay, url });
    }
  }
  return groups;
}

async function fetchGroup(g) {
  const cacheKey = "airport-traffic:" + g.name + (g.index > 1 ? "#" + g.index : "");
  try {
    const res = await reka.fetch(g.url, {
      timeout: 15,
      headers: { "User-Agent": "Clash/1.18.0", Accept: "*/*", "Accept-Encoding": "identity" }
    });
    let info = parseUserInfo(
      headerValue(res.headers, "subscription-userinfo") ||
      headerValue(res.headers, "userinfo") ||
      headerValue(res.headers, "x-userinfo") ||
      headerValue(res.headers, "traffic-userinfo")
    );
    if (info.total === undefined && info.download === undefined && info.upload === undefined) info = null;
    if (!info) throw new Error("HTTP " + res.status + " 无流量头");
    info.t = Date.now();
    try { await reka.store.setJSON(cacheKey, info); } catch (e) { /* ignore */ }
    return buildCard(g.name, info, g.resetDay, false);
  } catch (e) {
    try {
      const cached = await reka.store.getJSON(cacheKey);
      if (cached && (cached.total || cached.upload || cached.download)) {
        return buildCard(g.name, cached, g.resetDay, true);
      }
    } catch (err) { /* no cache */ }
    return errorCard(g.name, (e && e.message) || e);
  }
}

export default async function (ctx) {
  const groups = readGroups(ctx.args || {});
  if (!groups.length) {
    return {
      title: "机场流量", chrome: "minimal", tone: "warn",
      content: "请在模块参数里填写订阅 URL（secret），最多可填 3 家机场",
      view: { type: "vstack", spacing: 10, children: [cardShell([
        { type: "hstack", spacing: 8, children: [
          { type: "icon", symbol: "airplane", size: 18, color: "aqua" },
          text("title", "机场流量", { color: "aqua", weight: "semibold" })
        ] },
        text("caption", "请在模块参数里填写订阅 URL（secret），最多可填 3 家机场", { color: "secondary" })
      ])] }
    };
  }
  const cards = await Promise.all(groups.map(fetchGroup));
  return buildPanel(cards);
}
