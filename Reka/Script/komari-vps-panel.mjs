const ORDER = { AWS: 0, PC: 1, DR: 2 };
const FLAG = { AWS: "🇸🇬", PC: "🇩🇪", DR: "🇺🇸" };

function pct(x) { return Number.isFinite(x) ? Math.round(x) + "%" : "--"; }
function speed(x) {
  if (!Number.isFinite(x)) return "--";
  let i = 0;
  while (x >= 1024 && i < 3) { x /= 1024; i++; }
  return x.toFixed(i ? 1 : 0) + " " + ["B", "KiB", "MiB", "GiB"][i] + "/s";
}
function hhmm(ts) {
  const d = new Date(ts);
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}
function text(style, value, extra) {
  return Object.assign({ type: "text", style, text: value }, extra || {});
}

export function buildPanel(rows, warnAt, stale, now) {
  const fresh = (r) => r.ts > 0 && now - r.ts <= 300000;
  const ratio = (r) => (Number.isFinite(r.used) && r.limit > 0 ? (100 * r.used) / r.limit : null);
  const sorted = [...rows].sort((a, b) => (ORDER[a.name] ?? 9) - (ORDER[b.name] ?? 9));
  const online = sorted.filter(fresh).length;
  const updated = hhmm(Math.max(...sorted.map((r) => r.ts || 0)));
  const lines = [];
  const cards = [];
  for (const r of sorted) {
    const pr = ratio(r);
    const isFresh = fresh(r);
    const flag = FLAG[r.name] || "";
    const traffic = pr === null
      ? "流量未上报"
      : Number((r.used / 1e9).toFixed(1)) + "/" + r.limit / 1e9 + " GB";
    const head = flag + " " + r.name + (isFresh ? "" : " · 离线") + " · " + traffic +
      (pr === null ? "" : " (" + pr.toFixed(1) + "%)") + (r.resetDay ? " · " + r.resetDay + "日重置" : "");
    const detail = "CPU " + pct(r.cpu) + " · 内存 " + pct(r.mem) + " · 磁盘 " + pct(r.disk) +
      " · ↑" + speed(r.up) + " ↓" + speed(r.down) + (r.expiry ? " · " + r.expiry + "到期" : "");
    if (lines.length) lines.push("");
    lines.push(head, detail);
    const tone = !isFresh ? "coral" : pr !== null && pr >= warnAt ? "ember" : "tide";
    const children = [
      { type: "hstack", spacing: 8, children: [
        text("headline", flag + " " + r.name, { color: "aqua", weight: "semibold" }),
        { type: "spacer" },
        { type: "badge", text: isFresh ? "在线" : "离线", tone: isFresh ? "good" : "error" }
      ] },
      { type: "hstack", spacing: 8, align: "firstTextBaseline", children: [
        text("hero", traffic, { color: tone, weight: "bold", monospacedDigits: true }),
        { type: "spacer" },
        text("headline", pr === null ? "--" : pr.toFixed(1) + "%", { color: tone, monospacedDigits: true })
      ] }
    ];
    if (pr !== null) children.push({ type: "progress", value: Math.min(1, Math.max(0, pr / 100)), height: 6, tone });
    children.push(text("caption", detail, { color: "secondary" }));
    cards.push({ type: "vstack", spacing: 6, padding: 12, background: "well", cornerRadius: 16, children });
  }
  lines.push("", "更新于 " + updated);
  if (stale) lines.push("缓存 · 刷新失败");
  const anyWarn = sorted.some((r) => !fresh(r) || (ratio(r) !== null && ratio(r) >= warnAt));
  return {
    title: "VPS " + online + "/" + sorted.length + " 在线",
    chrome: "minimal",
    tone: online < sorted.length ? "error" : anyWarn || stale ? "warn" : "good",
    content: lines.join("\n"),
    view: { type: "vstack", spacing: 10, children: [
      { type: "hstack", spacing: 8, children: [
        { type: "icon", symbol: "server.rack", size: 18, color: "aqua" },
        text("title", "VPS " + online + "/" + sorted.length + " 在线", { color: "aqua", weight: "semibold" }),
        { type: "spacer" },
        { type: "badge", text: (stale ? "缓存 " : "") + updated, tone: stale ? "warn" : "neutral" }
      ] },
      ...cards
    ] }
  };
}

export default async function (ctx) {
  const url = String((ctx.args || {})["snapshot-url"] || "");
  const warnAt = Number((ctx.args || {}).warn) || 80;
  const now = Date.now();
  const cacheKey = "komari-snapshot:" + url;
  if (!/^https:\/\//i.test(url)) {
    return { title: "VPS 状态", chrome: "minimal", tone: "warn", content: "请设置模块参数「快照地址」" };
  }
  try {
    const hit = await reka.store.getJSON(cacheKey);
    if (hit && now - hit.at < 90000 && Array.isArray(hit.rows)) return buildPanel(hit.rows, warnAt, false, now);
  } catch (e) { /* cache miss */ }
  try {
    const res = await reka.fetch(url, { timeout: 10 });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const rows = await res.json();
    if (!Array.isArray(rows) || !rows.length || !rows.every((r) => r && typeof r.name === "string")) {
      throw new Error("快照格式不符");
    }
    try { await reka.store.setJSON(cacheKey, { at: Date.now(), rows }); } catch (e) { /* ignore */ }
    return buildPanel(rows, warnAt, false, Date.now());
  } catch (e) {
    try {
      const cached = await reka.store.getJSON(cacheKey);
      if (cached && Array.isArray(cached.rows)) return buildPanel(cached.rows, warnAt, true, Date.now());
    } catch (err) { /* no cache */ }
    return {
      title: "VPS 状态", chrome: "minimal", tone: "error",
      content: "私网连接失败：" + String((e && e.message) || e),
      view: { type: "vstack", spacing: 6, padding: 12, background: "well", cornerRadius: 16, children: [
        text("headline", "私网连接失败", { color: "coral", weight: "semibold" }),
        text("caption", String((e && e.message) || e), { color: "secondary" })
      ] }
    };
  }
}
