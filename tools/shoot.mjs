// node tools/shoot.mjs <outDir> <jobs.json> [url]  – screenshots poses from tools/shot.html
import { readFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const [out, jobsFile, url = 'http://localhost:5199/tools/shot.html'] = process.argv.slice(2);
const jobs = JSON.parse(readFileSync(jobsFile, 'utf8'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await browser.newPage();
await page.setViewport({ width: 1100, height: 760 });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
page.on('console', (m) => ['error', 'warn'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 400)));
await page.goto(url);
await page.waitForFunction(() => document.title === 'ready', { timeout: 30000 });
for (const [name, o] of Object.entries(jobs)) {
  const info = await page.evaluate((x) => { const r = window.pose(x); return { calls: r.calls, tris: r.triangles }; }, o);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log(name, JSON.stringify(info));
}
await browser.close();
