#!/usr/bin/env node
/**
 * Build a self-hosted, animated profile dashboard from real public data.
 * Sources: GitHub public profile/repos/languages/contribution calendar + npm registry.
 * Usage: node scripts/generate-live-dashboard.js
 * Requires Node.js 18+. Uses built-in modules only.
 */
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const configPath = path.join(root, "config", "profile-config.json");
const outputPath = path.join(root, "assets", "generated", "activity.svg");

function fail(message) {
  console.error(`[live-dashboard] ${message}`);
  process.exit(1);
}

const xml = (value) => String(value ?? "").replace(/[<>&"']/g, (c) => ({
  "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;"
}[c]));

const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
function shortDate(isoDate) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return `${String(d.getUTCDate()).padStart(2, "0")} ${months[d.getUTCMonth()]}`;
}
function longStamp(date) {
  return `${String(date.getUTCDate()).padStart(2, "0")} ${months[date.getUTCMonth()]} ${date.getUTCFullYear()} · ${String(date.getUTCHours()).padStart(2, "0")}:${String(date.getUTCMinutes()).padStart(2, "0")} UTC`;
}
function isoDay(date) {
  return date.toISOString().slice(0, 10);
}

function decodeEntities(text) {
  return String(text)
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)));
}

function parseContributions(html) {
  const tooltips = new Map();
  for (const match of html.matchAll(/<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>([\s\S]*?)<\/tool-tip>/g)) {
    const text = decodeEntities(match[2].replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
    tooltips.set(match[1], text);
  }
  const days = new Map();
  for (const match of html.matchAll(/<td\b([^>]*)>/g)) {
    const attrs = match[1];
    const dateMatch = attrs.match(/\bdata-date="(\d{4}-\d{2}-\d{2})"/);
    const idMatch = attrs.match(/\bid="([^"]+)"/);
    if (!dateMatch || !idMatch) continue;
    const text = tooltips.get(idMatch[1]) || "";
    let count = 0;
    if (!/no contributions/i.test(text)) {
      const countMatch = text.match(/([\d,]+)\s+contribution/i);
      if (countMatch) count = Number(countMatch[1].replace(/,/g, "")) || 0;
    }
    days.set(dateMatch[1], count);
  }
  return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count }));
}

function buildWindow(sourceDays, endDate, length = 30) {
  const map = new Map(sourceDays.map((day) => [day.date, day.count]));
  const windowDays = [];
  let cursor = new Date(`${endDate}T00:00:00Z`);
  for (let i = length - 1; i >= 0; i--) {
    const d = new Date(cursor);
    d.setUTCDate(d.getUTCDate() - i);
    const date = isoDay(d);
    windowDays.push({ date, count: map.get(date) || 0 });
  }
  return windowDays;
}

function currentStreak(days) {
  let streak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count > 0) streak += 1;
    else break;
  }
  return streak;
}

function buildDashboard(data) {
  const { username, npmPackage, updatedAt, user, repos, languages, npmInfo, days, windowDays, source } = data;
  const total30 = windowDays.reduce((sum, day) => sum + day.count, 0);
  const peak = Math.max(1, ...windowDays.map((day) => day.count));
  const streak = currentStreak(windowDays);
  const publicRepos = Number.isFinite(user?.public_repos) ? user.public_repos : repos.length;
  const stableReleases = npmInfo?.stableCount ?? 0;
  const latestVersion = npmInfo?.latest || "—";
  const languageTotal = Object.values(languages).reduce((sum, value) => sum + value, 0);
  const languageRows = Object.entries(languages)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([name, value]) => {
      const pct = languageTotal > 0 ? (value / languageTotal) * 100 : 0;
      return { name, value, pct };
    });

  const panel = "#0D0D18";
  const border = "#2A2642";
  const text = "#F4F4F8";
  const muted = "#A1A1B5";
  const gridLine = "#2A2642";
  const baseY = 298;
  const chartTop = 174;
  const chartHeight = baseY - chartTop;
  const barWidth = 12;
  const step = 17.6;
  const chartX = 334;

  // Metrics cards (2 x 2)
  const metrics = [
    { label: "CONTRIBUTIONS", sub: "LAST 30 DAYS", value: total30, accent: "#A78BFA" },
    { label: "DAY STREAK", sub: "CURRENT RUN", value: streak, accent: "#22D3EE" },
    { label: "PUBLIC REPOS", sub: "GITHUB", value: publicRepos, accent: "#22D3EE" },
    { label: "NPM RELEASES", sub: npmPackage, value: stableReleases, accent: "#A78BFA" }
  ];
  const metricCards = metrics.map((metric, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = 48 + col * 132;
    const y = 104 + row * 122;
    return `
 <g>
  <rect x="${x}" y="${y}" width="120" height="110" rx="16" fill="#11111D" fill-opacity=".86" stroke="${border}"/>
  <rect x="${x + 14}" y="${y + 14}" width="26" height="3" rx="1.5" fill="${metric.accent}">
   <animate attributeName="opacity" values=".45;1;.45" dur="${2.8 + index * 0.5}s" repeatCount="indefinite"/>
  </rect>
  <text x="${x + 14}" y="${y + 36}" fill="${muted}" font-family="monospace" font-size="8" letter-spacing="1">${xml(metric.label)}</text>
  <text x="${x + 14}" y="${y + 74}" fill="${text}" font-family="Arial,Helvetica,sans-serif" font-size="34" font-weight="700">${xml(metric.value)}</text>
  <text x="${x + 14}" y="${y + 95}" fill="${muted}" font-family="monospace" font-size="7.5" letter-spacing=".6">${xml(metric.sub)}</text>
  <circle cx="${x + 102}" cy="${y + 20}" r="2.5" fill="${metric.accent}">
   <animate attributeName="opacity" values=".2;1;.2" dur="${2.2 + index * 0.4}s" repeatCount="indefinite"/>
  </circle>
 </g>`;
  }).join("");

  // Contribution pulse bars
  const bars = windowDays.map((day, index) => {
    const x = chartX + index * step;
    const height = day.count > 0
      ? Math.max(4, Math.round((day.count / peak) * chartHeight))
      : 2;
    const y = baseY - height;
    const isPeak = day.count === peak && day.count > 0;
    const fill = isPeak ? "url(#peak)" : "url(#bar)";
    const pulseHeight = Math.max(2, Math.round(height * 0.9));
    const pulseY = baseY - pulseHeight;
    const title = `${day.date}: ${day.count} contribution${day.count === 1 ? "" : "s"}`;
    if (day.count === 0) {
      return `
  <g><title>${xml(title)}</title><rect x="${x.toFixed(1)}" y="${y}" width="${barWidth}" height="${height}" rx="2" fill="#39314F" opacity=".55"/></g>`;
    }
    return `
  <g><title>${xml(title)}</title><rect x="${x.toFixed(1)}" y="${y}" width="${barWidth}" height="${height}" rx="2.5" fill="${fill}">
   <animate attributeName="height" values="${height};${pulseHeight};${height}" begin="${(index * 0.09).toFixed(2)}s" dur="${(3.6 + (index % 6) * 0.35).toFixed(2)}s" repeatCount="indefinite"/>
   <animate attributeName="y" values="${y};${pulseY};${y}" begin="${(index * 0.09).toFixed(2)}s" dur="${(3.6 + (index % 6) * 0.35).toFixed(2)}s" repeatCount="indefinite"/>
  </rect>${isPeak ? `<circle cx="${(x + barWidth / 2).toFixed(1)}" cy="${y - 6}" r="3" fill="#22D3EE"><animate attributeName="opacity" values=".25;1;.25" dur="2.2s" repeatCount="indefinite"/><animate attributeName="r" values="2;4;2" dur="2.2s" repeatCount="indefinite"/></circle>` : ""}</g>`;
  }).join("");

  const trendPoints = windowDays.map((day, index) => {
    const x = chartX + index * step + barWidth / 2;
    const height = day.count > 0 ? Math.max(4, Math.round((day.count / peak) * chartHeight)) : 2;
    return `${x.toFixed(1)},${(baseY - height).toFixed(1)}`;
  }).join(" ");
  const trendPath = `M${trendPoints.replace(/ /g, " L")}`;

  const tickIndexes = [0, Math.floor(windowDays.length / 2), windowDays.length - 1];
  const tickLabels = tickIndexes.map((index, slot) => {
    const x = chartX + index * step + barWidth / 2;
    const anchor = slot === 0 ? "start" : slot === tickIndexes.length - 1 ? "end" : "middle";
    const offset = slot === 0 ? 0 : slot === tickIndexes.length - 1 ? barWidth : barWidth / 2;
    return `<text x="${(x + (slot === 0 ? -barWidth / 2 : slot === tickIndexes.length - 1 ? barWidth / 2 : 0)).toFixed(1)}" y="320" text-anchor="${anchor}" fill="${muted}" font-family="monospace" font-size="8" letter-spacing=".8">${xml(shortDate(windowDays[index].date))}</text>`;
  }).join("");

  // Language spectrum
  const languageBars = languageRows.map((row, index) => {
    const y = 180 + index * 39;
    const width = Math.max(3, Math.round((row.pct / 100) * 226));
    const pctLabel = row.pct >= 0.1 ? `${row.pct.toFixed(1)}%` : "<0.1%";
    const pulseWidth = Math.max(2, Math.round(width * 0.96));
    return `
  <g>
   <text x="910" y="${y}" fill="${text}" font-family="monospace" font-size="11" font-weight="700">${xml(row.name)}</text>
   <text x="1136" y="${y}" text-anchor="end" fill="${index % 2 === 0 ? "#A78BFA" : "#22D3EE"}" font-family="monospace" font-size="10">${xml(pctLabel)}</text>
   <rect x="910" y="${y + 9}" width="226" height="6" rx="3" fill="#1B1930"/>
   <rect x="910" y="${y + 9}" width="${width}" height="6" rx="3" fill="url(#accent)">
    <animate attributeName="opacity" values=".78;1;.78" dur="${3 + index * 0.45}s" repeatCount="indefinite"/>
    <animate attributeName="width" values="${width};${pulseWidth};${width}" dur="${4 + index * 0.4}s" repeatCount="indefinite"/>
   </rect>
  </g>`;
  }).join("");

  const languageNote = languageRows.length === 0
    ? `<text x="910" y="190" fill="${muted}" font-family="monospace" font-size="10">Language data unavailable</text>`
    : languageBars;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="420" viewBox="0 0 1200 420" role="img" aria-labelledby="title desc">
<title id="title">Live HashanOx profile telemetry</title>
<desc id="desc">Self-generated dashboard showing ${total30} GitHub contributions in the last 30 days, a ${streak} day streak, ${publicRepos} public repositories, ${stableReleases} npm releases of ${npmPackage} at version ${latestVersion}, and language breakdown led by ${languageRows[0]?.name || "TypeScript"}.</desc>
<defs>
 <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#080810"/><stop offset=".55" stop-color="#101024"/><stop offset="1" stop-color="#07151C"/></linearGradient>
 <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#A78BFA"/><stop offset=".5" stop-color="#E879F9"/><stop offset="1" stop-color="#22D3EE"/></linearGradient>
 <linearGradient id="bar" x1="0" y1="1" x2="0" y2="0"><stop stop-color="#22D3EE"/><stop offset=".55" stop-color="#818CF8"/><stop offset="1" stop-color="#A78BFA"/></linearGradient>
 <linearGradient id="peak" x1="0" y1="1" x2="0" y2="0"><stop stop-color="#22D3EE"/><stop offset=".5" stop-color="#67E8F9"/><stop offset="1" stop-color="#F0ABFC"/></linearGradient>
 <radialGradient id="halo" cx=".5" cy=".5" r=".5"><stop stop-color="#7C3AED" stop-opacity=".35"/><stop offset="1" stop-color="#7C3AED" stop-opacity="0"/></radialGradient>
 <radialGradient id="halo2" cx=".5" cy=".5" r=".5"><stop stop-color="#0891B2" stop-opacity=".28"/><stop offset="1" stop-color="#0891B2" stop-opacity="0"/></radialGradient>
 <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#A78BFA" stroke-opacity=".045"/></pattern>
 <linearGradient id="beam" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#22D3EE" stop-opacity="0"/><stop offset=".5" stop-color="#FFFFFF" stop-opacity=".2"/><stop offset="1" stop-color="#22D3EE" stop-opacity="0"/></linearGradient>
 <filter id="blur"><feGaussianBlur stdDeviation="26"/></filter>
 <clipPath id="frame"><rect width="1200" height="420" rx="24"/></clipPath>
 <clipPath id="chartClip"><rect x="328" y="166" width="530" height="132"/></clipPath>
</defs>
<g clip-path="url(#frame)">
 <rect width="1200" height="420" fill="url(#bg)"/>
 <rect width="1200" height="420" fill="url(#grid)"/>
 <ellipse cx="1110" cy="10" rx="250" ry="150" fill="url(#halo)"><animate attributeName="opacity" values=".75;1;.75" dur="9s" repeatCount="indefinite"/></ellipse>
 <ellipse cx="30" cy="430" rx="260" ry="150" fill="url(#halo2)"><animate attributeName="opacity" values="1;.65;1" dur="7.5s" repeatCount="indefinite"/></ellipse>
 <path d="M-20 368 C180 330 330 400 540 354 S900 320 1220 356" fill="none" stroke="url(#accent)" stroke-opacity=".28" stroke-width="1.5" stroke-dasharray="7 13"><animate attributeName="stroke-dashoffset" values="0;-120;0" dur="11s" repeatCount="indefinite"/></path>
 <circle r="2.4" fill="#22D3EE"><animateMotion dur="10s" repeatCount="indefinite" path="M-20 368 C180 330 330 400 540 354 S900 320 1220 356"/><animate attributeName="opacity" values=".3;1;.3" dur="2.6s" repeatCount="indefinite"/></circle>
 <circle r="1.6" fill="#A78BFA"><animateMotion dur="14s" repeatCount="indefinite" path="M1220 356 S900 320 540 354 C330 400 180 330 -20 368"/></circle>
 <g fill="#22D3EE">
  <circle cx="132" cy="24" r="1.5"><animate attributeName="opacity" values=".15;.85;.15" dur="3.2s" repeatCount="indefinite"/></circle>
  <circle cx="296" cy="372" r="1.3" fill="#A78BFA"><animate attributeName="opacity" values=".85;.15;.85" dur="4s" repeatCount="indefinite"/></circle>
  <circle cx="932" cy="392" r="1.5"><animate attributeName="opacity" values=".15;.85;.15" dur="3.7s" repeatCount="indefinite"/></circle>
  <circle cx="1082" cy="372" r="1.3" fill="#A78BFA"><animate attributeName="opacity" values=".85;.15;.85" dur="4.3s" repeatCount="indefinite"/></circle>
 </g>

 <!-- header -->
 <g>
  <circle cx="57" cy="48" r="8" fill="#22D3EE" opacity=".16"><animate attributeName="r" values="6;13;6" dur="2.4s" repeatCount="indefinite"/><animate attributeName="opacity" values=".3;0;.3" dur="2.4s" repeatCount="indefinite"/></circle>
  <circle cx="57" cy="48" r="4" fill="#22D3EE"><animate attributeName="opacity" values=".45;1;.45" dur="2.4s" repeatCount="indefinite"/></circle>
  <text x="76" y="45" fill="${text}" font-family="monospace" font-size="15" font-weight="700" letter-spacing="2.4">LIVE TELEMETRY</text>
  <text x="76" y="64" fill="${muted}" font-family="monospace" font-size="9.5" letter-spacing="1.2">GITHUB SIGNAL / NPM RELEASE / ${source.toUpperCase()}</text>
  <g transform="translate(648 27)">
   <rect width="262" height="38" rx="19" fill="#11111D" stroke="#A78BFA" stroke-opacity=".5"/>
   <circle cx="20" cy="19" r="3" fill="#A78BFA"><animate attributeName="opacity" values=".35;1;.35" dur="2.6s" repeatCount="indefinite"/></circle>
   <text x="34" y="23" fill="${text}" font-family="monospace" font-size="11.5">npm i ${xml(npmPackage)} <tspan fill="#22D3EE">v${xml(latestVersion)}</tspan></text>
  </g>
  <text x="1152" y="43" text-anchor="end" fill="${text}" font-family="monospace" font-size="9.5" letter-spacing=".6">UPDATED ${xml(longStamp(updatedAt))}</text>
  <text x="1152" y="61" text-anchor="end" fill="${muted}" font-family="monospace" font-size="8" letter-spacing="1">${xml(username.toUpperCase())} / AUTO-SYNCED</text>
  <line x1="48" y1="86" x2="1152" y2="86" stroke="#39314F" stroke-opacity=".65"/>
  <rect x="48" y="85" width="120" height="2" rx="1" fill="url(#accent)"><animate attributeName="x" values="48;1032;48" dur="10s" repeatCount="indefinite"/></rect>
 </g>

 <!-- metric cards -->
${metricCards}

 <!-- contribution pulse -->
 <g>
  <rect x="318" y="104" width="554" height="232" rx="18" fill="${panel}" fill-opacity=".92" stroke="${border}"/>
  <text x="334" y="131" fill="${text}" font-family="monospace" font-size="11" font-weight="700" letter-spacing="1.3">CONTRIBUTION PULSE</text>
  <text x="334" y="147" fill="${muted}" font-family="monospace" font-size="8" letter-spacing="1">DAILY CONTRIBUTIONS · LAST 30 DAYS</text>
  <g transform="translate(742 118)">
   <rect width="114" height="24" rx="12" fill="#11111D" stroke="#22D3EE" stroke-opacity=".4"/>
   <circle cx="13" cy="12" r="2.5" fill="#22D3EE"><animate attributeName="opacity" values=".3;1;.3" dur="2s" repeatCount="indefinite"/></circle>
   <text x="23" y="15.5" fill="${text}" font-family="monospace" font-size="8.5" letter-spacing=".5">30D TOTAL ${xml(total30)}</text>
  </g>
  <line x1="334" y1="${baseY}" x2="850" y2="${baseY}" stroke="${gridLine}"/>
  <line x1="334" y1="236" x2="850" y2="236" stroke="${gridLine}" stroke-opacity=".55" stroke-dasharray="3 6"/>
  <line x1="334" y1="174" x2="850" y2="174" stroke="${gridLine}" stroke-opacity=".55" stroke-dasharray="3 6"/>
  <polyline points="${trendPoints}" fill="none" stroke="url(#accent)" stroke-width="1.3" stroke-opacity=".5" stroke-linecap="round" stroke-linejoin="round"/>
  <circle r="2.4" fill="#22D3EE"><animateMotion dur="9s" repeatCount="indefinite" path="${trendPath}"/><animate attributeName="opacity" values=".4;1;.4" dur="2s" repeatCount="indefinite"/></circle>
  <g clip-path="url(#chartClip)"><rect x="0" y="166" width="30" height="132" fill="url(#beam)" opacity=".6"><animateTransform attributeName="transform" type="translate" values="0 0;550 0;0 0" dur="8s" repeatCount="indefinite"/></rect></g>
${bars}
  ${tickLabels}
 </g>

 <!-- language spectrum -->
 <g>
  <rect x="892" y="104" width="260" height="232" rx="18" fill="${panel}" fill-opacity=".92" stroke="${border}"/>
  <text x="910" y="131" fill="${text}" font-family="monospace" font-size="11" font-weight="700" letter-spacing="1.3">LANGUAGE SPECTRUM</text>
  <text x="910" y="147" fill="${muted}" font-family="monospace" font-size="8" letter-spacing="1">PUBLIC REPO BYTES</text>
${languageNote}
 </g>

 <!-- footer -->
 <line x1="48" y1="358" x2="1152" y2="358" stroke="#39314F" stroke-opacity=".55"/>
 <text x="48" y="382" fill="${muted}" font-family="monospace" font-size="8.5" letter-spacing="1">DATA // GITHUB PUBLIC API + CONTRIBUTION CALENDAR + NPM REGISTRY</text>
 <circle cx="546" cy="378" r="2" fill="#A78BFA"><animate attributeName="opacity" values=".2;1;.2" dur="2.8s" repeatCount="indefinite"/></circle>
 <text x="600" y="382" text-anchor="middle" fill="${muted}" font-family="monospace" font-size="8.5" letter-spacing="1.6">@hashanox/sdk</text>
 <circle cx="654" cy="378" r="2" fill="#22D3EE"><animate attributeName="opacity" values="1;.2;1" dur="3.2s" repeatCount="indefinite"/></circle>
 <text x="1152" y="382" text-anchor="end" fill="${muted}" font-family="monospace" font-size="8.5" letter-spacing="1">REFRESHED BY GITHUB ACTIONS</text>
 <rect x="1" y="1" width="1198" height="418" rx="23" fill="none" stroke="#39314F" stroke-width="1.5"/>
 <rect x="1" y="1" width="1198" height="418" rx="23" fill="none" stroke="url(#accent)" stroke-width="1.8" stroke-opacity=".55" stroke-dasharray="140 1140"><animate attributeName="stroke-dashoffset" values="0;-1280" dur="14s" repeatCount="indefinite"/></rect>
</g>
</svg>
`;
}

async function fetchJson(url, headers, label) {
  try {
    const response = await fetch(url, { headers });
    if (!response.ok) {
      console.warn(`[live-dashboard] ${label} unavailable (HTTP ${response.status})`);
      return null;
    }
    return await response.json();
  } catch (error) {
    console.warn(`[live-dashboard] ${label} failed: ${error.message}`);
    return null;
  }
}

async function main() {
  let config;
  try {
    config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  } catch (error) {
    fail(`Could not read config/profile-config.json: ${error.message}`);
  }

  const username = config.profile?.githubUsername || "HashanOx";
  const npmUrl = (config.projects?.public || []).map((project) => project.npm).find(Boolean) || "";
  let npmPackage = "@hashanox/sdk";
  if (npmUrl.includes("/package/")) {
    try { npmPackage = decodeURIComponent(npmUrl.split("/package/")[1].split(/[?#]/)[0]); }
    catch { /* keep default */ }
  }

  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
  const ghHeaders = {
    "User-Agent": "hashanox-profile-dashboard",
    "Accept": "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
  const publicHeaders = { "User-Agent": "hashanox-profile-dashboard", "Accept": "*/*" };

  const [user, reposRaw, npmRaw, calendarResult, eventsRaw] = await Promise.all([
    fetchJson(`https://api.github.com/users/${encodeURIComponent(username)}`, ghHeaders, "GitHub user"),
    fetchJson(`https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`, ghHeaders, "GitHub repos"),
    fetchJson(`https://registry.npmjs.org/${encodeURIComponent(npmPackage)}`, publicHeaders, "npm registry"),
    (async () => {
      try {
        const response = await fetch(`https://github.com/users/${encodeURIComponent(username)}/contributions`, {
          headers: { "User-Agent": "Mozilla/5.0", "Accept": "text/html" }
        });
        if (!response.ok) {
          console.warn(`[live-dashboard] contribution calendar unavailable (HTTP ${response.status})`);
          return null;
        }
        return parseContributions(await response.text());
      } catch (error) {
        console.warn(`[live-dashboard] contribution calendar failed: ${error.message}`);
        return null;
      }
    })(),
    fetchJson(`https://api.github.com/users/${encodeURIComponent(username)}/events/public?per_page=100`, ghHeaders, "GitHub events")
  ]);

  const repos = Array.isArray(reposRaw) ? reposRaw.filter((repo) => !repo.fork && !repo.private) : [];
  const languages = {};
  const languageResults = await Promise.all(repos.slice(0, 12).map(async (repo) => {
    if (!repo.languages_url) return null;
    return fetchJson(repo.languages_url, ghHeaders, `${repo.name} languages`);
  }));
  for (const languageSet of languageResults) {
    if (!languageSet || typeof languageSet !== "object") continue;
    for (const [name, bytes] of Object.entries(languageSet)) {
      if (typeof bytes === "number") languages[name] = (languages[name] || 0) + bytes;
    }
  }

  let npmInfo = null;
  if (npmRaw && typeof npmRaw === "object" && npmRaw.versions) {
    const versions = Object.keys(npmRaw.versions);
    npmInfo = {
      latest: npmRaw["dist-tags"]?.latest || versions[versions.length - 1] || null,
      stableCount: versions.filter((version) => !/[a-zA-Z-]/.test(version) && version !== "0.0.0").length,
      totalCount: versions.length,
      license: npmRaw.license || npmRaw.versions?.[npmRaw["dist-tags"]?.latest]?.license || null
    };
  }

  const now = new Date();
  const today = isoDay(now);
  let sourceDays = Array.isArray(calendarResult) && calendarResult.length ? calendarResult : [];
  let source = "contribution calendar";
  if (!sourceDays.length) {
    source = "public events";
    const counts = new Map();
    for (const event of Array.isArray(eventsRaw) ? eventsRaw : []) {
      if (!event?.created_at) continue;
      const date = String(event.created_at).slice(0, 10);
      counts.set(date, (counts.get(date) || 0) + 1);
    }
    sourceDays = [...counts.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count }));
  }
  if (!sourceDays.length) {
    fail("No contribution calendar or public event data could be fetched; keeping the existing dashboard unchanged.");
  }
  if (!user && !repos.length) {
    fail("GitHub profile data could not be fetched; keeping the existing dashboard unchanged.");
  }
  if (!npmInfo) {
    fail("npm registry data could not be fetched; keeping the existing dashboard unchanged.");
  }

  const latestAvailable = [...sourceDays].reverse().find((day) => day.date <= today)?.date;
  const endDate = latestAvailable || today;
  const windowDays = buildWindow(sourceDays, endDate, 30);

  const svg = buildDashboard({
    username,
    npmPackage,
    updatedAt: now,
    user,
    repos,
    languages,
    npmInfo,
    days: sourceDays,
    windowDays,
    source
  });

  // Verify generated XML before writing.
  if (!svg.startsWith("<svg ") || !svg.trimEnd().endsWith("</svg>")) fail("Generated dashboard is not valid SVG.");
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, svg);
  console.log(
    `[live-dashboard] Wrote ${path.relative(root, outputPath)} ` +
    `(${windowDays.reduce((sum, day) => sum + day.count, 0)} contributions/30d, ` +
    `streak ${currentStreak(windowDays)}, ${npmPackage} v${npmInfo?.latest || "n/a"}, source: ${source}).`
  );
}

main().catch((error) => fail(error.stack || error.message));
