#!/usr/bin/env node
// Makes docs/hero.png, the README banner: the brand lockup, a line about the project, a strip of
// every theme's colours and two screenshots (dark and light). Needs Microsoft Edge, nothing else.
//   node tools/hero.cjs [brand kit folder]
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const brand = process.argv[2] || path.resolve(root, '..', 'Marleybop-Brand');
const b64 = f => fs.readFileSync(f).toString('base64');
const font = (fam, file, w) =>
  `@font-face{font-family:"${fam}";font-weight:${w};src:url(data:font/ttf;base64,${b64(path.join(brand, 'fonts', file))})}`;
const png = f => `data:image/png;base64,${b64(f)}`;

// one chip per theme in index order: background, panel, accent
const themes = fs.readFileSync(path.join(root, 'src/themes/index'), 'utf8')
  .split('\n').filter(l => l.startsWith('theme ')).map(l => l.split(/\s+/)[1]);
const chips = themes.map(t => {
  const kv = Object.fromEntries(fs.readFileSync(path.join(root, 'src/themes', t + '.theme'), 'utf8')
    .split('\n').map(l => l.replace(/\s+#.*$/, '').trim().split('=')).filter(p => p.length === 2));
  return `<i style="background:linear-gradient(135deg,${kv.bg} 0 50%,${kv.surface} 50% 74%,${kv.accent} 74%)"></i>`;
}).join('');

const W = 1280, H = 640;
const html = `<!doctype html><meta charset="utf-8"><style>
${font('Space Grotesk', 'SpaceGrotesk-Bold.ttf', 700)}
${font('Inter', 'Inter-Regular.ttf', 400)}${font('Inter', 'Inter-Medium.ttf', 500)}
${font('JetBrains Mono', 'JetBrainsMono-Medium.ttf', 500)}
*{box-sizing:border-box}html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden}
body{background:#111214;color:#f6f5f2;font-family:Inter;position:relative}
body:before{content:"";position:absolute;inset:0;background:
  radial-gradient(900px 520px at 88% 30%,rgba(111,159,199,.14),transparent 60%),
  radial-gradient(700px 500px at 0% 100%,rgba(111,159,199,.10),transparent 60%)}
.grid{position:absolute;inset:0;background-image:linear-gradient(#ffffff08 1px,transparent 1px),linear-gradient(90deg,#ffffff08 1px,transparent 1px);background-size:40px 40px;mask-image:linear-gradient(90deg,#000 0,transparent 70%)}
.l{position:absolute;left:64px;top:64px;width:500px}
.lock{height:44px;display:block}
h1{font:700 92px/1 "Space Grotesk";letter-spacing:-.03em;margin:46px 0 18px}
p{font:400 21px/1.45 Inter;color:#b9bdc2;margin:0 0 30px}
p b{color:#f6f5f2;font-weight:500}
code{display:inline-block;font:500 14.5px "JetBrains Mono";background:#1c1e21;border:1px solid #2b2e33;border-radius:10px;padding:13px 16px;color:#f6f5f2;white-space:nowrap}
code s{text-decoration:none;color:#8c9198}
.chips{display:flex;gap:7px;margin-top:34px;flex-wrap:wrap;width:440px}
.chips i{width:22px;height:22px;border-radius:6px;border:1px solid #ffffff1f}
.cap{font:500 12px Inter;letter-spacing:.14em;text-transform:uppercase;color:#8c9198;margin-top:12px}
.shot{position:absolute;border-radius:12px;overflow:hidden;border:1px solid #3a3e44;box-shadow:0 30px 80px rgba(0,0,0,.65)}
.shot img{display:block;width:100%}
.a{width:700px;left:600px;top:70px;transform:perspective(1800px) rotateY(-12deg) rotateX(3deg)}
.b{width:520px;left:800px;top:270px;transform:perspective(1800px) rotateY(-12deg) rotateX(3deg)}
</style><div class="grid"></div>
<div class="shot a"><img src="${png(path.join(root, 'docs/shots/dark/node-summary.png'))}"></div>
<div class="shot b"><img src="${png(path.join(root, 'docs/shots/light/vm-hardware.png'))}"></div>
<div class="l">
  <img class="lock" src="${png(path.join(brand, 'logo/png/marleybop-lockup-on-dark-560.png'))}">
  <h1>pvetheme</h1>
  <p><b>${themes.length} themes</b> for the Proxmox VE web UI, light and dark, with a picker built right into it.</p>
  <code><s>$</s> curl -fsSL …/pvetheme/main/dist/install.sh | bash</code>
  <div class="chips">${chips}</div>
  <div class="cap">Proxmox VE 8 &amp; 9 · one-line install · fully reversible</div>
</div>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hero-'));
const page = path.join(tmp, 'hero.html');
fs.writeFileSync(page, html);
const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe']
  .find(p => fs.existsSync(p));
const out = path.join(root, 'docs/hero.png');
// a profile of its own, or a running Edge swallows the call
execFileSync(edge, ['--headless=new', '--disable-gpu', `--user-data-dir=${path.join(tmp, 'profile')}`, '--hide-scrollbars', '--force-device-scale-factor=2',
  `--window-size=${W},${H}`, `--screenshot=${out}`, 'file:///' + page.replace(/\\/g, '/')], { stdio: 'ignore' });
// msedge.exe can hand off to another process and return early: wait for the file
const until = Date.now() + 30000;
while (!fs.existsSync(out) && Date.now() < until) execFileSync(process.execPath, ['-e', 'setTimeout(()=>{},250)']);
if (!fs.existsSync(out)) { console.error('Edge did not write', out); process.exit(1); }
try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
console.log('wrote', out);
