/* Serve the site over http before running. Requires Playwright and Chromium.
   EDITORIAL_URL points at the site root; EDITORIAL_BEFORE optionally enables parity checks. */
'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const root = process.env.EDITORIAL_URL || 'http://127.0.0.1:8766/new-project/';
const before = process.env.EDITORIAL_BEFORE;
const captures = process.env.EDITORIAL_SCREENSHOTS;
const viewports = [[320,740],[390,844],[768,1024],[1024,768],[1440,900]];

async function entries(page) {
  return page.locator('#news-list article, .ig-card').evaluateAll(nodes => nodes.map(node => ({
    id: node.id,
    title: node.querySelector('h2').textContent,
    dates: [...node.querySelectorAll('time')].map(time => time.dateTime),
    links: [...node.querySelectorAll('a')].map(link => link.getAttribute('href')),
    pictures: [...node.querySelectorAll('img')].map(img => [img.getAttribute('src'), img.getAttribute('alt')]),
    details: [...node.querySelectorAll('details')].map(details => details.textContent),
  })));
}

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});
  try {
    const context = await browser.newContext({reducedMotion:'reduce'});
    // Keep screenshots deterministic and avoid relying on external fonts or images.
    const origins = new Set([root,before].filter(Boolean).map(url => new URL(url).origin));
    await context.route('**/*', route => origins.has(new URL(route.request().url()).origin)
      ? route.continue() : route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.status() >= 400 && response.url().startsWith(root)) errors.push(response.url());
    });
    let checked = 0;
    for (const [width,height] of viewports) {
      await page.setViewportSize({width,height});
      for (const lang of ['', 'en/']) {
        for (const file of ['news.html', 'instagram.html']) {
          const path = lang+file;
          const name = (lang ? 'en-' : 'ru-')+file.replace('.html','')+'-'+width;
          await page.goto(root+path);
          const isNews = file === 'news.html';
          const row = isNews ? '#news-list article' : '.ig-card';
          await page.locator(row).first().waitFor();
          assert.equal(await page.locator('[data-shared-header]').count(),1);
          assert.equal(await page.locator('main h1').count(),1);
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
          if (isNews) {
            assert(await page.locator(row+' h2').first().evaluate(h => h.getBoundingClientRect().bottom < innerHeight),
              'first headline should be visible without scrolling at '+name);
          } else {
            const summary = page.locator('.ig-card summary').first();
            await summary.focus();
            assert.notEqual(await summary.evaluate(el => getComputedStyle(el).outlineStyle),'none');
            await summary.press('Enter');
            assert.equal(await summary.locator('..').getAttribute('open'),'');
            await summary.press('Enter');
            await summary.evaluate(el => el.blur());
          }
          const broken = await page.locator('main img').evaluateAll(images => Promise.all(images.map(async img => {
            img.loading = 'eager';
            try { await img.decode(); return null; } catch { return img.currentSrc || img.src; }
          })));
          assert.deepEqual(broken.filter(Boolean),[]);
          if (captures && [390,1440].includes(width)) {
            await page.evaluate(() => scrollTo(0,0));
            await page.screenshot({path:captures+'/after-'+name+'.png'});
          }
          if (before && [390,1440].includes(width)) {
            const afterEntries = await entries(page);
            await page.goto(before+path);
            await page.locator(row).first().waitFor();
            assert.deepEqual(await entries(page),afterEntries,'editorial data changed at '+name);
            if (captures) await page.screenshot({path:captures+'/before-'+name+'.png'});
          }
          checked++;
        }
      }
    }

    for (const lang of ['', 'en/']) {
      const expected = lang ? 'No news matches those filters.' : 'По вашему запросу новостей нет.';
      await page.goto(root+lang+'news.html');
      const search = page.locator('#news-filters [name=search]');
      await search.fill('zzzzzzzzzzzzzzzz');
      assert.equal(await page.locator('#feed-status').textContent(),expected);
      assert.equal(await page.locator('.feed-card').count(),0);
      await search.fill('');
      await page.locator('#news-filters [name=category]').selectOption('гонки');
      assert(await page.locator('.feed-card').count() > 0);
      await page.locator('#news-filters [name=region]').selectOption('Кыргызстан');
      assert(await page.locator('.feed-card').count() > 0);
      assert(await page.locator('.feed-copy .meta').evaluateAll(nodes => nodes.every(node =>
        node.children[2].textContent === (document.documentElement.lang === 'en' ? 'Kyrgyzstan' : 'Кыргызстан'))));
      await page.locator('#news-filters [name=category]').selectOption('');
      await page.locator('#news-filters [name=region]').selectOption('');
      await page.locator('#news-more').click();
      assert.equal(await page.evaluate(() => document.activeElement.matches('#news-list .feed-card')),true);
      await page.locator('main .page-intro a').click();
      assert.equal(new URL(page.url()).pathname,new URL(lang+'instagram.html',root).pathname);
      await page.locator('.language-link').click();
      assert.equal(new URL(page.url()).pathname,new URL((lang ? '' : 'en/')+'instagram.html',root).pathname);
    }
    assert.deepEqual(errors,[]);
    console.log(checked+' viewport/page checks, editorial parity, search, filters, load more and language switch passed');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
