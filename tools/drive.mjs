// node tools/drive.mjs <url> <outDir> <steps.json> [WxH] – drives the real page and screenshots it. Steps: {name, run?: js, hold?: [key, ms], click|dblclick|hover?: [x, y], wait?: ms, shot?: false}
import { readFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const [url, out, stepsFile, size = '1440x860'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] });
const page = await browser.newPage();
await page.setViewport({ width, height });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
page.on('console', (m) => ['error', 'warn'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 400)));
await page.goto(url);
await page.waitForFunction(() => window.bench && document.querySelector('.tacho'), { timeout: 30000 });
for (const s of JSON.parse(readFileSync(stepsFile, 'utf8'))) {
  const r = s.run ? await page.evaluate(`(async () => { ${s.run} })()`) : null;
  if (s.hold) { await page.keyboard.down(s.hold[0]); await new Promise((f) => setTimeout(f, s.hold[1])); await page.keyboard.up(s.hold[0]); }
  if (s.hover) await page.mouse.move(...s.hover);
  if (s.click) await page.mouse.click(...s.click);
  if (s.dblclick) await page.mouse.click(...s.dblclick, { count: 2 });
  await new Promise((f) => setTimeout(f, s.wait ?? 600));
  if (s.shot !== false) await page.screenshot({ path: `${out}/${s.name}.png` });
  console.log(s.name, r === undefined || r === null ? '' : JSON.stringify(r));
}
await browser.close();
