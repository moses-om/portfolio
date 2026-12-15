const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer');

(async () => {
  try {
    const htmlPath = path.resolve(__dirname, '../../scratch/kimisagara_paper.html');
    const outputPath = path.resolve(__dirname, '../../Socio_Economic_Determinants_of_Urban_Housing_Choice_Kimisagara.pdf');

    if (!fs.existsSync(htmlPath)) {
      console.error('HTML file not found:', htmlPath);
      process.exit(1);
    }

    console.log('Launching browser to render PDF from:', htmlPath);
    const browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();
    const htmlUrl = 'file:///' + htmlPath.replace(/\\/g, '/');
    await page.goto(htmlUrl, { waitUntil: 'networkidle0' });

    await page.pdf({
      path: outputPath,
      format: 'A4',
      margin: {
        top: '20mm',
        bottom: '20mm',
        left: '20mm',
        right: '20mm'
      },
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: '<div></div>',
      footerTemplate: `
        <div style="width:100%; text-align:center; font-size:9pt; font-family:Garamond,'EB Garamond',Georgia,serif; color:#666; padding-bottom:8mm;">
          <span class="pageNumber"></span> of <span class="totalPages"></span>
        </div>
      `
    });

    await browser.close();
    console.log('Successfully generated PDF at:', outputPath);
    const stats = fs.statSync(outputPath);
    console.log('PDF File size:', stats.size, 'bytes');
  } catch (err) {
    console.error('Failed to generate PDF:', err);
    process.exit(1);
  }
})();
