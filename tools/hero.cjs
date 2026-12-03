#!/usr/bin/env node
// Makes docs/hero.png, the README banner: the pvetheme mark and name, a glow made from every
// theme's accent, and a fan of node-summary screenshots in different themes.
// Needs Microsoft Edge, nothing else.
//   node tools/hero.cjs <folder with <theme>/node-summary.png>
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const shots = path.resolve(process.argv[2] || path.join(root, 'shots', 'sheet'));
const fontDir = path.join(root, 'src', 'fonts');
const b64 = f => fs.readFileSync(f).toString('base64');
const png = f => `data:image/png;base64,${b64(f)}`;

const read = t => Object.fromEntries(fs.readFileSync(path.join(root, 'src/themes', t + '.theme'), 'utf8')
  .split('\n').map(l => l.replace(/\s+#.*$/, '').trim().split('=')).filter(p => p.length === 2));
const themes = fs.readdirSync(path.join(root, 'src/themes')).filter(f => f.endsWith('.theme')).map(f => f.slice(0, -6));
const accents = themes.map(t => read(t).accent);

// the fan, back to front
const fan = ['mb-nord-light', 'mb-gruvbox-dark', 'mb-rose-pine-dawn', 'mb-catppuccin-mocha', 'marleybop'];
const cards = fan.map((t, i) => {
  const x = 640 + i * 112, y = 200 - i * 30, r = -14 + i * 3.2;
  return `<div class="card" style="left:${x}px;top:${y}px;transform:perspective(2200px) rotateY(-22deg) rotateZ(${r}deg);z-index:${i}">
    <img src="${png(path.join(shots, t, 'node-summary.png'))}"><span style="background:${read(t).accent}"></span></div>`;
}).join('');

// the mark: a window whose panels are theme colours
const mark = `<svg viewBox="0 0 96 96" width="84" height="84">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    ${accents.slice(0, 8).map((c, i) => `<stop offset="${i / 7}" stop-color="${c}"/>`).join('')}
  </linearGradient></defs>
  <rect x="3" y="3" width="90" height="90" rx="22" fill="#15171a" stroke="url(#g)" stroke-width="3"/>
  <rect x="18" y="20" width="60" height="8" rx="4" fill="url(#g)"/>
  <rect x="18" y="36" width="18" height="40" rx="5" fill="#2b2e33"/>
  <rect x="42" y="36" width="36" height="18" rx="5" fill="url(#g)" opacity=".9"/>
  <rect x="42" y="60" width="36" height="16" rx="5" fill="#2b2e33"/>
</svg>`;

const W = 1280, H = 640;
const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:G;font-weight:500;src:url(data:font/woff2;base64,${b64(path.join(fontDir, 'marleybop-grotesk-500.woff2'))})}
@font-face{font-family:I;font-weight:400;src:url(data:font/woff2;base64,${b64(path.join(fontDir, 'marleybop-inter-400.woff2'))})}
@font-face{font-family:I;font-weight:600;src:url(data:font/woff2;base64,${b64(path.join(fontDir, 'marleybop-inter-600.woff2'))})}
@font-face{font-family:M;font-weight:500;src:url(data:font/woff2;base64,${b64(path.join(fontDir, 'marleybop-mono-500.woff2'))})}
*{box-sizing:border-box}html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden}
body{background:#0b0c0e;color:#f6f5f2;font-family:I;position:relative}
.aurora{position:absolute;inset:-200px;filter:blur(100px) saturate(1.4);opacity:.7}
.aurora i{position:absolute;border-radius:50%}
.noise{position:absolute;inset:0;background:radial-gradient(ellipse at 30% 50%,transparent 0,#0b0c0e 75%)}
.grid{position:absolute;inset:0;background-image:linear-gradient(#ffffff07 1px,transparent 1px),linear-gradient(90deg,#ffffff07 1px,transparent 1px);background-size:32px 32px;mask-image:radial-gradient(ellipse at 25% 50%,#000 0,transparent 65%)}
.card{position:absolute;width:640px;border-radius:14px;overflow:hidden;border:1px solid #ffffff22;
  box-shadow:0 40px 90px -10px rgba(0,0,0,.85),0 0 0 1px #00000088;transform-origin:left center}
.card img{display:block;width:100%}
.card span{position:absolute;left:0;right:0;bottom:0;height:4px}
.fade{position:absolute;inset:0;background:linear-gradient(90deg,#0b0c0e 0,#0b0c0ef2 40%,#0b0c0e00 58%);z-index:10}
.l{position:absolute;left:72px;top:0;bottom:0;width:560px;display:flex;flex-direction:column;justify-content:center;z-index:11}
.brand{display:flex;align-items:center;gap:22px}
h1{font:500 88px/0.9 G;letter-spacing:-.045em;margin:0}
h1 b{font-weight:500;background:linear-gradient(90deg,${accents.slice(0, 10).join(',')});-webkit-background-clip:text;color:transparent}
p{font:400 23px/1.4 I;color:#b9bdc2;margin:30px 0 30px;max-width:470px}
p em{font-style:normal;color:#f6f5f2;font-weight:600}
.pills{display:flex;gap:8px;flex-wrap:nowrap}
.pills span{font:500 12px M;letter-spacing:.01em;padding:8px 12px;border-radius:999px;background:#ffffff0d;border:1px solid #ffffff1c;color:#d9dcdf}
.dots{display:flex;gap:6px;margin-top:34px}
.dots i{width:14px;height:14px;border-radius:50%;box-shadow:0 0 0 2px #0b0c0e}
</style>
<div class="aurora">${accents.map((c, i) => `<i style="background:${c};width:420px;height:420px;left:${700 + (i % 7) * 120}px;top:${80 + Math.floor(i / 7) * 160 + (i % 2) * 60}px"></i>`).join('')}</div>
<div class="noise"></div><div class="grid"></div>
${cards}
<div class="fade"></div>
<div class="l">
  <div class="brand">${mark}<h1>pve<b>theme</b></h1></div>
  <p><em>${themes.length} themes</em> for the Proxmox VE web UI, with a live picker built in.</p>
  <div class="pills"><span>light + dark</span><span>one-line install</span><span>PVE 8 · 9</span><span>fully reversible</span></div>
  <div class="dots">${accents.map(c => `<i style="background:${c}"></i>`).join('')}</div>
</div>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hero-'));
const page = path.join(tmp, 'hero.html');
fs.writeFileSync(page, html);
const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe']
  .find(p => fs.existsSync(p));
const out = path.join(root, 'docs/hero.png');
fs.rmSync(out, { force: true });
// a profile of its own, or a running Edge swallows the call
execFileSync(edge, ['--headless=new', '--disable-gpu', `--user-data-dir=${path.join(tmp, 'profile')}`, '--hide-scrollbars',
  '--force-device-scale-factor=2', `--window-size=${W},${H}`, `--screenshot=${out}`, 'file:///' + page.replace(/\\/g, '/')], { stdio: 'ignore' });
// msedge.exe can hand off to another process and return early: wait for the file
const until = Date.now() + 30000;
while (!fs.existsSync(out) && Date.now() < until) execFileSync(process.execPath, ['-e', 'setTimeout(()=>{},250)']);
if (!fs.existsSync(out)) { console.error('Edge did not write', out); process.exit(1); }
try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
console.log('wrote', out);
