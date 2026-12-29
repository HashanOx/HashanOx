#!/usr/bin/env node
/**
 * Safely customize the animated SVG assets from profile-config.json.
 * Keeps the hand-authored animation timelines and layout intact.
 * Usage: node scripts/generate-assets.js
 * Requires Node.js 18+. Uses built-in modules only.
 */
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const configPath = path.join(root, "config", "profile-config.json");
const bannerPath = path.join(root, "assets", "banner.svg");
const bannerLightPath = path.join(root, "assets", "banner-light.svg");
const showcasePath = path.join(root, "assets", "animations", "technology-showcase.svg");
const terminalPath = path.join(root, "assets", "animations", "terminal.svg");
const focusPath = path.join(root, "assets", "animations", "focus-grid.svg");
const orbitPath = path.join(root, "assets", "animations", "orbit-sdk.svg");
const dividerPath = path.join(root, "assets", "section-divider.svg");
const footerPath = path.join(root, "assets", "footer.svg");
const privatePath = path.join(root, "assets", "private-work.svg");
const mindsetPath = path.join(root, "assets", "mindset.svg");

function fail(message) {
  console.error(`[asset-generator] ${message}`);
  process.exit(1);
}
if (!fs.existsSync(configPath)) fail("Missing config/profile-config.json");
let config;
try { config = JSON.parse(fs.readFileSync(configPath, "utf8")); }
catch (error) { fail(`Could not parse profile-config.json: ${error.message}`); }
for (const file of [bannerPath, showcasePath, terminalPath, focusPath, orbitPath, dividerPath, footerPath, privatePath, mindsetPath]) {
  if (!fs.existsSync(file)) fail(`Missing animated asset: ${path.relative(root, file)}`);
}
const xml = (value) => String(value ?? "").replace(/[<>&"']/g, (c) => ({
  "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;"
}[c]));
const profile = config.profile || {};
const theme = config.theme || {};
let banner = fs.readFileSync(bannerPath, "utf8");
let showcase = fs.readFileSync(showcasePath, "utf8");
let terminal = fs.readFileSync(terminalPath, "utf8");
let focus = fs.readFileSync(focusPath, "utf8");
let orbit = fs.readFileSync(orbitPath, "utf8");
let divider = fs.readFileSync(dividerPath, "utf8");
let footer = fs.readFileSync(footerPath, "utf8");
let privateWork = fs.readFileSync(privatePath, "utf8");
let mindset = fs.readFileSync(mindsetPath, "utf8");

function setTextAt(svg, x, y, value, label) {
  const re = new RegExp(`(<text\\b[^>]*\\bx="${x}"[^>]*\\by="${y}"[^>]*>)[^<]*(</text>)`);
  if (!re.test(svg)) {
    console.warn(`[asset-generator] Could not find ${label} text element at ${x},${y}; leaving it unchanged.`);
    return svg;
  }
  return svg.replace(re, (_, open, close) => `${open}${xml(value)}${close}`);
}

const name = profile.name || "Your Name";
const title = profile.title || "Developer";
const tagline = profile.heroTagline || profile.tagline || "Learn by building. Understand by experimenting. Improve through iteration.";
banner = banner.replace(/<title id="title">[\s\S]*?<\/title>/, `<title id="title">${xml(name)} — ${xml(title)}</title>`);
banner = setTextAt(banner, 78, 178, name, "banner name");
banner = setTextAt(banner, 82, 226, title.toUpperCase(), "banner title");
banner = setTextAt(banner, 82, 278, tagline, "banner tagline");

const replacements = [
  ["#A78BFA", theme.primary], ["#22D3EE", theme.secondary], ["#F4F4F8", theme.text],
  ["#070710", theme.background]
];
for (const [from, to] of replacements) {
  if (typeof to === "string" && to.trim()) {
    const escaped = from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    banner = banner.replace(new RegExp(escaped, "g"), xml(to));
    showcase = showcase.replace(new RegExp(escaped, "g"), xml(to));
    terminal = terminal.replace(new RegExp(escaped, "g"), xml(to));
    focus = focus.replace(new RegExp(escaped, "g"), xml(to));
    orbit = orbit.replace(new RegExp(escaped, "g"), xml(to));
    divider = divider.replace(new RegExp(escaped, "g"), xml(to));
    footer = footer.replace(new RegExp(escaped, "g"), xml(to));
    privateWork = privateWork.replace(new RegExp(escaped, "g"), xml(to));
    mindset = mindset.replace(new RegExp(escaped, "g"), xml(to));
  }
}
const defaults = ["JavaScript", "TypeScript", "HTML", "CSS", "Python", "C++", "Bash", "Docker"];
const technologies = Array.isArray(config.technologies) ? config.technologies : defaults;
if (technologies.length > 8) fail("The animated ticker supports up to 8 technology labels; reduce config.technologies to 8 or fewer.");
for (let i = 0; i < defaults.length; i++) {
  const from = `>${defaults[i]}</text>`;
  const to = technologies[i] ? `>${xml(technologies[i])}</text>` : `> </text>`;
  showcase = showcase.replace(from, to);
}

// Keep a light-theme hero in sync with the dark banner for <picture> theme switching.
const lightMap = {
  "#080810": "#F8FAFF", "#111025": "#EEF2FF", "#07151C": "#E8FAFF",
  "#F4F4F8": "#0F172A", "#B8B7CC": "#475569", "#A1A1B5": "#64748B",
  "#A78BFA": "#6D28D9", "#22D3EE": "#0891B2", "#0B0B17": "#FFFFFF",
  "#7C3AED": "#C4B5FD", "#0891B2": "#A5F3FC",
  "#28243E": "#CBD5E1", "#39314F": "#94A3B8"
};
let bannerLight = banner.replace(/#[0-9a-fA-F]{6}/g, (hex) => lightMap[hex.toUpperCase()] || hex);
bannerLight = bannerLight
  .replace("Animated premium dark banner", "Animated premium light banner")
  .replace('fill="#fff" opacity=".035"', 'fill="#6D28D9" opacity=".05"');

fs.writeFileSync(bannerPath, banner);
fs.writeFileSync(bannerLightPath, bannerLight);
fs.writeFileSync(showcasePath, showcase);
fs.writeFileSync(terminalPath, terminal);
fs.writeFileSync(focusPath, focus);
fs.writeFileSync(orbitPath, orbit);
fs.writeFileSync(dividerPath, divider);
fs.writeFileSync(footerPath, footer);
fs.writeFileSync(privatePath, privateWork);
fs.writeFileSync(mindsetPath, mindset);
console.log("Updated profile text, theme, light/dark banners, and technology labels while preserving SVG animations.");
