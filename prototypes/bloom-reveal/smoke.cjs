const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', args: ['--no-sandbox'] });
  try {
    for (const [width, height, reducedMotion] of [[390,844,'no-preference'],[1280,900,'no-preference'],[360,780,'reduce']]) {
      const page = await browser.newPage({ viewport: {width,height}, reducedMotion });
      const errors=[]; page.on('pageerror',e=>errors.push(e.message));
      await page.goto('http://127.0.0.1:4173/prototypes/bloom-reveal/');
      await page.locator('#bloom').click();
      await page.locator('main').waitFor({state:'visible'});
      await page.locator('.gallery button').first().click();
      assert(await page.locator('dialog').isVisible());
      await page.getByRole('button',{name:'Close photo'}).click();
      await page.locator('input[name=name]').fill('Taylor');
      await page.locator('input[value=yes]').check();
      await page.locator('form button').click();
      assert.match(await page.locator('#thanks').textContent(),/Taylor/);
      await page.locator('#replay').click();
      await page.locator('#opening').waitFor({state:'visible'});
      await page.locator('#skip').click();
      assert(await page.locator('main').isVisible());
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      assert.deepEqual(errors,[]);
      console.log(`PASS ${width}x${height}, motion=${reducedMotion}`);
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e); process.exitCode=1; });
