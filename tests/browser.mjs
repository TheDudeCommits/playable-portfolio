// Optional end-to-end check. Supply the generated standalone demo on the command line.
import { chromium } from 'playwright';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

const tmp = await mkdtemp(join(tmpdir(), 'portfolio-smoke-'));
const demo = pathToFileURL(resolve(process.argv[2])).href;
const builder = new URL('../skills/playable-portfolio/assets/playable-portfolio.html', import.meta.url);
const cover = new URL('../src/textures/club.webp', import.meta.url);
let browser;
try {
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME_PATH,
    args: ['--mute-audio', ...(process.env.PORTFOLIO_VULKAN ? ['--use-angle=vulkan'] : [])],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
    if (msg.type() === 'warning') console.warn(msg.text());
  });
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push('Unexpected network request ' + req.url());
  });
  await page.goto(demo);
  await page.waitForFunction(() => document.querySelector('#go span').textContent.includes('Redline'));
  assert.equal(await page.locator('#flat').isVisible(), false);
  const iframe = page.frameLocator('#session iframe');
  const closed = () => page.locator('iframe').waitFor({ state: 'detached' });
  await page.keyboard.press('Enter');
  await iframe.locator('button').first().click();
  await page.keyboard.press('ArrowLeft');
  await page.goBack();
  await closed();
  for (const [title, action] of [
    ['Iris', 'Escape'],
    ['Moonshot', 'Space'],
    ['Sky Hook', 'Space'],
    ['Side B', 'Escape'],
    ['Koi', 'Escape'],
  ]) {
    await page.click('#next');
    await page.click('#go');
    await iframe.locator('canvas').waitFor();
    assert.equal(await page.locator('#session strong').textContent(), title);
    await page.waitForFunction(() => document.activeElement.tagName === 'IFRAME');
    if (title === 'Side B') {
      await iframe.locator('button').click();
      await page.keyboard.press('Escape');
    } else if (title === 'Koi') {
      await iframe.locator('canvas').click();
      await page.keyboard.press('Escape');
    } else await page.keyboard.press(action);
    if (action === 'Space') await page.click('#exit');
    await closed();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('#list');
  assert.equal(await page.locator('#items > button').count(), 6);
  await page.keyboard.press('Escape');
  await page.goto(builder.href);
  const report = await page.evaluate(async () => {
    const { crowns, controls, profiles, images } = JSON.parse(
      document.getElementById('archive').textContent,
    );
    const T = RoomEngine,
      plan = nightPlan(T);
    const src = ['wave', 'kirin', 'gb'].map((id) => Object.assign(new Image(), { src: images[id] }));
    await Promise.all(src.map((img) => img.decode()));
    const item = { title: 'After Dark', kind: 'app' };
    const options = src.map((img) => cabinetStudio.design(item, img, null));
    const same = cabinetStudio.design(item, src[0], null);
    const variants = Object.keys(crowns).map((crown, i) => {
      const controlsKey = Object.keys(controls)[i % Object.keys(controls).length];
      const profile = Object.keys(profiles)[i % Object.keys(profiles).length];
      const d = cabinetStudio.design({ ...item, crown, profile, controls: controlsKey }, src[i % 3], null);
      const parts = machineShop(T, plan, d);
      if (parts.length < 30 || parts.some((p) => p.m.elements.some((n) => !Number.isFinite(n))))
        throw Error(crown);
      return d.seed + '-' + d.profile + '-' + d.controls + '-' + d.crown;
    });
    const badge = document.createElement('canvas');
    badge.width = badge.height = 96;
    const c = badge.getContext('2d');
    c.beginPath();
    c.arc(48, 48, 42, 0, 2 * Math.PI);
    c.fill();
    const generated = machineShop(T, plan, { ...same, icon: iconSign(T, badge) });
    return {
      distinct: new Set(options.map((x) => x.paint + x.width + x.rise)).size,
      stable: JSON.stringify(same) === JSON.stringify(options[0]),
      variants: variants.length,
      sign: generated.some((p) => p.key === 'iconFace'),
    };
  });
  assert.deepEqual(report, { distinct: 3, stable: true, variants: 26, sign: true });
  await page.fill('#signText', 'Workshop');
  await page.fill('#rows input:first-child', 'Sketchbook');
  await page.fill('[type=url]', 'https://example.org/app');
  await page.selectOption('[aria-label="Cabinet type"]', 'app');
  assert.equal(await page.locator('#objects button').count(), 16);
  assert.equal(await page.locator('#posters button').count(), 36);
  assert.equal(await page.locator('[data-crowns] button').count(), 26);
  await page.setInputFiles('[data-art="poster"]', fileURLToPath(cover));
  await page.click('#rows summary');
  await page.selectOption('[data-field=controls]', 'ball');
  await page.click('[data-crowns] [data-id=bloom]');
  await page.fill('[data-field=style]', 'Garden');
  await page.click('#gallery summary');
  await page.getByRole('button', { name: 'Game room' }).click();
  await page.setInputFiles('#personal', fileURLToPath(cover));
  await page.waitForSelector('#posters [data-id=custom0]');
  await page.click('#shelves summary');
  await page.click('#objects [data-id=camera]');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  const saved = page.waitForEvent('download');
  await page.click('button[type=submit]');
  const artifact = join(tmp, 'arcade.html');
  await (await saved).saveAs(artifact);
  await page.goto(pathToFileURL(artifact).href);
  await page.waitForFunction(() => document.querySelector('#go span').textContent.includes('Sketchbook'));
  assert.equal(await page.locator('#studio,#examples,#maker,#setup').count(), 0);
  assert.equal(await page.getAttribute('#items a', 'href'), 'https://example.org/app');
  assert.equal(await page.locator('#flat').isVisible(), false);
  assert.equal(await page.locator('#archive').count(), 0);
  const result = await page.evaluate(() => {
    const data = JSON.parse(document.querySelector('#data').textContent);
    const stock = JSON.parse(document.querySelector('#stock').textContent);
    return {
      decor: data.decor,
      controls: data.projects[0].controls,
      crown: data.projects[0].crown,
      keys: Object.keys(stock),
    };
  });
  assert.equal(result.crown, 'bloom');
  assert.equal(result.controls, 'ball');
  assert.equal(result.decor.posters.at(-1), 'custom0');
  assert.ok(
    result.keys.includes('custom0') && result.keys.includes('psx') && !result.keys.includes('wave'),
  );
  assert.ok(!result.decor.memorabilia.includes('camera'));
  await page.addInitScript(() => {
    window.WebGL2RenderingContext = undefined;
  });
  await page.reload();
  await page.locator('#flat a').waitFor();
  assert.deepEqual(errors, []);
  console.log('Offline examples, controls, builder, local cover and fallback directory passed.');
} finally {
  await browser?.close();
  await rm(tmp, { recursive: true, force: true });
}
