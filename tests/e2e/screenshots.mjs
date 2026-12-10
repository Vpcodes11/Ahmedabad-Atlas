// Captures screenshots of the running app and reports browser console errors.
import { chromium } from 'playwright';
import fs from 'node:fs';
const B = process.env.BASE_URL ?? 'http://localhost:3000';
const OUT = 'docs/screenshots'; fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const errors = [];
async function page(w, h, mobile = false, welcome = false) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  if (!welcome) await ctx.addInitScript(() => { try { localStorage.setItem('atlas_welcome_v1', '1'); } catch {} });
  const p = await ctx.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  return p;
}
const idle = async (p, ms = 6000) => { await p.waitForTimeout(ms); };
const shot = async (p, name) => { await p.screenshot({ path: `${OUT}/${name}.png` }); console.log('shot', name); };
const projects = await (await fetch(`${B}/api/projects?locality=shela`)).json();
const pid = projects.features[0]?.id ?? (await (await fetch(`${B}/api/projects`)).json()).features[0].id;

const w0 = await page(1600, 940, false, true);
await w0.goto(`${B}/`); await idle(w0, 9000); await shot(w0, '00-welcome');
const p = await page(1600, 940);
await p.goto(`${B}/`); await idle(p, 9000); await shot(p, '01-overview-3d');
await p.goto(`${B}/?v=23.01700,72.50500,15.40,62,-28&l=projects,land,buildings,localities,metro,airport,flyovers,highways`); await idle(p, 9000); await shot(p, '02-buildings-3d-close');
await p.goto(`${B}/?sel=project:${pid}&l=projects,land,buildings,localities,metro,airport`); await idle(p, 9000); await shot(p, '03-project-detail');
await p.click('text=Floors').catch(() => {}); await idle(p, 3000); await shot(p, '04-floor-mode');
await p.goto(`${B}/?v=23.04,72.56,11.3,0,0&d=2&l=projects,wards,metro,rail,highways,brts,localities&h=residential_asking`); await idle(p, 3000);
await p.click('[aria-label="Market analytics"]'); await idle(p, 7000); await shot(p, '05-heatmap-wards-2d');
await p.goto(`${B}/?sel=locality:shela&l=projects,land,buildings,localities,metro,schools,hospitals,shopping`); await idle(p, 9000); await shot(p, '06-locality-dashboard');
await p.goto(`${B}/?b=satellite&v=23.07,72.53,12.6,50,10&l=projects,metro,localities,buildings`); await idle(p, 9000); await shot(p, '07-satellite');
await p.goto(`${B}/?b=street&v=23.023,72.508,15,55,20`); await idle(p, 8000);
await p.click('[aria-label="Filters"]'); await idle(p, 1500); await shot(p, '08-street-filters');
await p.goto(`${B}/`); await idle(p, 5000);
await p.click('[aria-label="Ask mode"]'); await p.fill('[data-testid=search-input]', '3 BHK projects under ₹1 crore near metro'); await p.keyboard.press('Enter'); await idle(p, 2500); await shot(p, '09-assistant');
await p.goto(`${B}/?cmp=` + projects.features.slice(0, 3).map((f) => 'project:' + f.id).join(',')); await idle(p, 3000);
await p.click('[aria-label^="Compare ("]'); await idle(p, 4000); await shot(p, '10-compare');
await p.keyboard.press('Escape'); await p.goto(`${B}/?l=projects,land,buildings,metro&v=23.00700,72.47800,14.2,0,0&d=2`); await idle(p, 6000);
await p.click('[aria-label="Land intelligence"]'); await idle(p, 2000);
await p.click('[data-testid=tool-more]'); await p.waitForTimeout(300); await p.click('[data-testid=tool-area]'); const box = { x: 800, y: 450 };
for (const [dx, dy] of [[0, 0], [160, -20], [190, 130], [10, 150]]) { await p.mouse.click(box.x + dx, box.y + dy); await p.waitForTimeout(250); }
await p.mouse.dblclick(box.x + 10, box.y + 150); await idle(p, 800); await p.click('button:text-is("Analyse")').catch(() => {}); await idle(p, 2500); await shot(p, '11-land-area-analysis');
await p.goto(`${B}/`); await idle(p, 4000); await p.click('[aria-label="Calculators"]'); await idle(p, 1000); await p.click('text=Appreciation & returns', { timeout: 15000 }).catch(() => {}); await idle(p, 1500); await shot(p, '12-calculators');
await p.goto(`${B}/?tl=1&v=23.03,72.53,11.4,40,0`); await idle(p, 7000); await shot(p, '13-timeline');
// admin
await p.goto(`${B}/login`); await p.fill('[data-testid=login-email]', process.env.SEED_ADMIN_EMAIL); await p.fill('[data-testid=login-password]', process.env.SEED_ADMIN_PASSWORD); await p.click('[data-testid=login-submit]'); await idle(p, 3000); await shot(p, '14-admin-dashboard');
await p.click('[data-testid="admin-tab-Projects"]'); await idle(p, 1500); await p.click('text=Edit >> nth=0'); await idle(p, 5000); await shot(p, '15-admin-project-edit');
await p.click('[data-testid="admin-tab-Import"]'); await idle(p, 800);
fs.writeFileSync('/tmp/import.csv', 'name,category,lon,lat,verification,visibility\nSHOT Example A,residential,72.51,23.04,developer_reported,draft\nBad Row,residential,999,23,developer_reported,draft\n');
await p.setInputFiles('[data-testid=import-file]', '/tmp/import.csv'); await p.click('[data-testid=import-preview]'); await idle(p, 2000); await shot(p, '16-admin-import-preview');
await p.click('text=Discard').catch(() => {});
// mobile
const m = await page(390, 844, true);
const mw = await page(390, 844, true, true); await mw.goto(`${B}/`); await idle(mw, 6000); await shot(mw, '19-mobile-welcome');
await m.goto(`${B}/`); await idle(m, 9000); await shot(m, '17-mobile-map');
await m.goto(`${B}/?sel=project:${pid}`); await idle(m, 8000); await shot(m, '18-mobile-detail');
await browser.close();
const uniq = [...new Set(errors)];
fs.writeFileSync(`${OUT}/console-errors.txt`, uniq.join('\n') || 'none');
console.log('console errors:', uniq.length); uniq.slice(0, 20).forEach((e) => console.log(' -', e));
