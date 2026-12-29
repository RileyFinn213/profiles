const ORDER = { AWS: 0, PC: 1, DR: 2 };
const FLAG = { AWS: "🇸🇬", PC: "🇩🇪", DR: "🇺🇸" };

function pct1(x) { return Number.isFinite(x) ? x.toFixed(1) + "%" : "--"; }
function gb(bytes) {
  if (!Number.isFinite(bytes)) return "--";
  const v = bytes / 1e9;
  return (v >= 100 ? Math.round(v) : v.toFixed(1)) + " GB";
}
function gib(bytes) {
  if (!Number.isFinite(bytes)) return "--";
  const v = bytes / 1073741824;
  return (v >= 10 ? v.toFixed(1) : v.toFixed(2)).replace(/\.?0+$/, "") + " GiB";
}
function mb(bytes) { return Number.isFinite(bytes) ? (bytes / 1048576).toFixed(1) + " MB" : "--"; }
function gbAbs(bytes) { return Number.isFinite(bytes) ? (bytes / 1073741824).toFixed(1) + " GB" : "--"; }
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
function daysToReset(resetDay, now) {
  if (!resetDay) return null;
  const d = new Date(now); d.setHours(0, 0, 0, 0);
  let next = new Date(d.getFullYear(), d.getMonth(), resetDay);
  if (next < d) next = new Date(d.getFullYear(), d.getMonth() + 1, resetDay);
  return Math.round((next - d) / 86400000);
}
function daysToExpiry(expiry, now) {
  if (!expiry) return null;
  const d = new Date(now); d.setHours(0, 0, 0, 0);
  const e = new Date(expiry + "T00:00:00");
  return Number.isNaN(e.getTime()) ? null : Math.round((e - d) / 86400000);
}
function cell(label, pr, sub, color) {
  const kids = [
    text("caption", label + "  " + pct1(pr), { color: color || "aqua", weight: "semibold", monospacedDigits: true })
  ];
  if (Number.isFinite(pr)) kids.push({ type: "progress", value: Math.min(1, Math.max(0, pr / 100)), height: 4, color: color || "#14b8a6", tone: "tide" });
  kids.push(text("micro", sub, { color: "secondary", monospacedDigits: true }));
  return { type: "vstack", spacing: 4, padding: 8, background: "frost", cornerRadius: 10, children: kids };
}
// 三网（网页版顺序/配色：联通红、电信蓝、移动绿）
const CARRIERS = [["unicom", "🔴 联通"], ["telecom", "🔵 电信"], ["mobile", "🟢 移动"]];
function latColor(v) {
  if (!Number.isFinite(v)) return "#6b7280";
  return v < 100 ? "#22c55e" : v < 180 ? "#84cc16" : v < 250 ? "#eab308" : "#ef4444";
}
function lossColor(v) {
  if (!Number.isFinite(v)) return "#6b7280";
  if (v <= 0) return "#22c55e";
  const t = Math.min(1, v / 50), c0 = [234, 179, 8], c1 = [239, 68, 68];
  return "#" + c0.map((x, i) => Math.round(x + (c1[i] - x) * t).toString(16).padStart(2, "0")).join("");
}
function histBars(hist, kind, latest) {
  const arr = Array.isArray(hist) ? hist.slice(-24) : [];
  while (arr.length < 24) arr.unshift(-1);
  const values = arr.map((v) => {
    if (!Number.isFinite(v) || v < 0) return 0;
    return kind === "lat" ? Math.min(300, Math.max(12, v)) : Math.max(12, Math.min(100, v));
  });
  return { type: "bars", values, height: 16, highlightLast: true,
    color: kind === "lat" ? latColor(latest) : lossColor(latest),
    padding: 6, background: "frost", cornerRadius: 8 };
}
function pingGrid(r) {
  const ping = r.ping || {}, loss = r.pingLoss || {};
  const has = CARRIERS.some(([k]) => Number.isFinite(ping[k]) || Number.isFinite(loss[k]) ||
    (Array.isArray((r.pingHist || {})[k]) && r.pingHist[k].some((v) => v >= 0)));
  if (!has) return null;
  const kids = [
    text("caption", "延迟 · 三网", { weight: "semibold", padding: 6, background: "frost", cornerRadius: 8 }),
    text("caption", "丢包 · 三网", { weight: "semibold", padding: 6, background: "frost", cornerRadius: 8 })
  ];
  for (const [k, label] of CARRIERS) {
    kids.push(
      text("caption", label + "  " + (Number.isFinite(ping[k]) ? ping[k] + " ms" : "--"),
        { monospacedDigits: true, padding: 6, background: "frost", cornerRadius: 8 }),
      text("caption", label + "  " + (Number.isFinite(loss[k]) ? loss[k].toFixed(1) + "%" : "--"),
        { monospacedDigits: true, padding: 6, background: "frost", cornerRadius: 8 }),
      histBars((r.pingHist || {})[k], "lat", ping[k]),
      histBars((r.pingLossHist || {})[k], "loss", loss[k])
    );
  }
  return { type: "grid", columns: 2, spacing: 6, children: kids };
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
    const color = isFresh ? gradColor(pr) : "#f2604c";
    const remain = pr === null ? null : Math.max(0, r.limit - r.used);
    const dReset = daysToReset(r.resetDay, now);
    const dExpiry = daysToExpiry(r.expiry, now);
    const ping = r.ping || {};
    const loss = r.pingLoss || {};
    const pingLine = CARRIERS.some(([k]) => Number.isFinite(ping[k]))
      ? "三网 " + CARRIERS.map(([k, label]) => label.slice(2) + " " + (ping[k] ?? "--") + "ms" +
          (Number.isFinite(loss[k]) ? "/" + loss[k].toFixed(1) + "%" : "")).join(" · ")
      : null;
    const head = flag + " " + r.name + (isFresh ? "" : " · 离线") + " · " +
      (pr === null ? "流量未上报" : gb(r.used) + " / " + gb(r.limit) + " (" + pct1(pr) + ")") +
      (remain !== null ? " · 剩 " + gb(remain) : "") +
      (r.resetDay ? " · " + r.resetDay + "日重置" + (dReset !== null ? "(还有" + dReset + "天)" : "") : "");
    const detail = "CPU " + pct1(r.cpu) + " · 内存 " + pct1(r.mem) + " · 磁盘 " + pct1(r.disk) +
      " · ↑" + speed(r.up) + " ↓" + speed(r.down) +
      (Number.isFinite(r.load) ? " · 负载 " + r.load.toFixed(2) : "") +
      (Number.isFinite(r.proc) ? " · 进程 " + r.proc : "") +
      (Number.isFinite(r.tcp) ? " · TCP " + r.tcp + " UDP " + (r.udp ?? "--") : "") +
      (r.expiry ? " · " + r.expiry + "到期" + (dExpiry !== null ? "(剩" + dExpiry + "天)" : "") : "");
    if (lines.length) lines.push("");
    lines.push(head, detail); if (pingLine) lines.push(pingLine);
    const upShare = Number.isFinite(r.upTotal) && Number.isFinite(r.downTotal) && r.upTotal + r.downTotal > 0
      ? r.upTotal / (r.upTotal + r.downTotal) : null;
    const upDisp = pr !== null && upShare !== null ? r.used * upShare : r.upTotal;
    const downDisp = pr !== null && upShare !== null ? r.used * (1 - upShare) : r.downTotal;
    const children = [
      { type: "hstack", spacing: 8, children: [
        text("headline", flag + " " + r.name, { color: "aqua", weight: "semibold", frame: { maxWidth: "infinity" } }),
        { type: "badge", text: isFresh ? "在线 " + (r.uptimeDays ?? "--") + " 天" : "离线", tone: isFresh ? "good" : "error" }
      ] },
      { type: "grid", columns: 2, spacing: 8, children: [
        cell("CPU", r.cpu, "负载 " + (Number.isFinite(r.load) ? r.load.toFixed(2) : "--")),
        cell("内存", r.mem, mb(r.memUsed) + " / " + mb(r.memTotal)),
        cell("硬盘", r.disk, gbAbs(r.diskUsed) + " / " + gbAbs(r.diskTotal)),
        cell("累计流量", pr, pr === null ? "未上报" : gb(r.used) + " / " + gb(r.limit), color)
      ] },
      text("caption",
        "↑" + speed(r.up) + "  ↓" + speed(r.down) +
        " · 累计 ↑" + gb(upDisp) + " ↓" + gb(downDisp) +
        " · TCP " + (r.tcp ?? "--") + " · UDP " + (r.udp ?? "--") + " · 进程 " + (r.proc ?? "--") +
        "\n剩余 " + (remain === null ? "--" : gb(remain)) +
        " · " + (r.resetDay ? r.resetDay + "日重置" + (dReset !== null ? " · 还有 " + dReset + " 天" : "") : "重置日 --") +
        " · " + (r.expiry ? r.expiry + " 到期" + (dExpiry !== null ? " · 剩 " + dExpiry + " 天" : "") : "到期 --"),
        { color: "secondary", monospacedDigits: true, lines: 2 })
    ];
    const pg = pingGrid(r);
    if (pg) children.push(pg);
    cards.push({ type: "vstack", spacing: 8, padding: 12, background: "well", cornerRadius: 16, children });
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
        text("title", "VPS " + online + "/" + sorted.length + " 在线", { color: "aqua", weight: "semibold", frame: { maxWidth: "infinity" } }),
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
  const cacheKey = "komari-snapshot-v2:" + url;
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
