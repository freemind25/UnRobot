const { chromium } = require('/home/z/.npm-global/lib/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto('file:///home/z/my-project/scripts/unrobot_cover.html', { waitUntil: 'networkidle', timeout: 30000 });
  await page.pdf({
    path: '/home/z/my-project/scripts/cover.pdf',
    width: 794,
    height: 1123,
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
    printBackground: true
  });
  await browser.close();
  console.log('Cover PDF rendered OK');
})();
