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
  ]) {
    await page.click('#next');
    await page.click('#go');
    await iframe.locator('canvas').waitFor();
    assert.equal(await page.locator('#session strong').textContent(), title);
    await page.waitForFunction(() => document.activeElement.tagName === 'IFRAME');
    await page.keyboard.press(action);
    if (action === 'Space') await page.click('#exit');
    await closed();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('#list');
  assert.equal(await page.locator('#items > button').count(), 3);
  await page.keyboard.press('Escape');
  await page.goto(builder.href);
  await page.fill('#signText', 'Workshop');
  await page.fill('#rows input:first-child', 'Sketchbook');
  await page.fill('[type=url]', 'https://example.org/app');
  await page.selectOption('#rows select', 'app');
  await page.setInputFiles('[type=file]', fileURLToPath(cover));
  const saved = page.waitForEvent('download');
  await page.click('button[type=submit]');
  const artifact = join(tmp, 'arcade.html');
  await (await saved).saveAs(artifact);
  await page.goto(pathToFileURL(artifact).href);
  await page.waitForFunction(() => document.querySelector('#go span').textContent.includes('Sketchbook'));
  assert.equal(await page.locator('#studio,#examples,#maker,#setup').count(), 0);
  assert.equal(await page.getAttribute('#items a', 'href'), 'https://example.org/app');
  assert.equal(await page.locator('#flat').isVisible(), false);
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
