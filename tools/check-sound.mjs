// node tools/check-sound.mjs [url] [chrome|edge|<browser exe>]  – starts the engine as a user would and fails if nothing is heard.
// Uses the browser's normal rules on purpose: relaxed autoplay or file-access flags once hid a completely silent build.
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';
const EXE = { chrome: 'C:/Program Files/Google/Chrome/Application/chrome.exe', edge: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' };
const [url = pathToFileURL('dist/index.html').href, which = 'chrome'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: EXE[which] ?? which, headless: true, ignoreDefaultArgs: ['--mute-audio'], args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.setOfflineMode(url.startsWith('file:'));
await page.goto(url);
await page.waitForFunction(() => window.bench && document.querySelector('.tacho'));
// Volume low so the check does not startle whoever is at the desk. Levels below are scaled back up.
await page.evaluate(() => (window.app.player.volume = 0.05));
await page.keyboard.down('KeyS');
await new Promise((f) => setTimeout(f, 1500));
await page.keyboard.up('KeyS');
await new Promise((f) => setTimeout(f, 800));
const r = await page.evaluate(async () => {
  const p = window.app.player;
  const out = { rpm: Math.round(window.bench.engine.rpm), audio: p.ctx?.state, worklet: !!p.node, peak: 0 };
  if (!p.node) return out;
  const a = p.ctx.createAnalyser();
  a.fftSize = 16384;
  p.node.connect(a);
  await new Promise((f) => setTimeout(f, 600));
  const d = new Float32Array(a.fftSize);
  a.getFloatTimeDomainData(d);
  out.peak = +Math.max(...d.map(Math.abs)).toFixed(4);
  return out;
});
await browser.close();
const ok = r.worklet && r.audio === 'running' && r.peak > 0.001;
console.log(ok ? 'SOUND OK' : 'SILENT', which, JSON.stringify(r), errors.join(' | '));
process.exit(ok ? 0 : 1);
