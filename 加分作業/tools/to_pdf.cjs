// 用 Playwright 的 Chromium 把 report_group26.html 轉成 PDF。
// 用法（在「加分作業」資料夾）：node tools/to_pdf.cjs
// 沒有 Node／Playwright 的話，用瀏覽器打開 HTML，列印 → 另存為 PDF（A4、勾選背景圖形）也可以。
const { chromium } = require('playwright');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
(async () => {
  const dir = path.resolve(__dirname, '..');
  const html = path.join(dir, 'report_group26.html');
  const pdf = path.join(dir, 'report_group26.pdf');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(pathToFileURL(html).href, { waitUntil: 'load' });
  await page.pdf({
    path: pdf, format: 'A4', printBackground: true, preferCSSPageSize: true,
    displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#888"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
  });
  await browser.close();
  console.log('wrote', pdf);
})();
