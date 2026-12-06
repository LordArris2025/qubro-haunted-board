const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + process.cwd() + '/docs/source/system-documentation.html');
  await p.pdf({ path: '' + process.cwd() + '/docs/Qubro-Haunted-Board-System-Documentation.pdf', format: 'A4', printBackground: true,
    displayHeaderFooter: true, margin: { top: '18mm', bottom: '20mm', left: '16mm', right: '16mm' },
    headerTemplate: '<div style="font-size:7pt;color:#777;width:100%;padding:0 16mm;font-family:Arial">Qubro Haunted Board · System documentation · v48.0.0</div>',
    footerTemplate: '<div style="font-size:7pt;color:#777;width:100%;text-align:right;padding:0 16mm;font-family:Arial">Page <span class="pageNumber"></span> / <span class="totalPages"></span></div>' });
  await b.close();
})();
