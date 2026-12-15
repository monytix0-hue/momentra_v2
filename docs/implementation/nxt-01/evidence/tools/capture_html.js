const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const CHROME =
  process.env.CHROME_PATH ||
  path.join(
    __dirname,
    'browsers/chrome/linux-159.0.8154.59/chrome-linux64/chrome',
  );
const OUT = path.join(__dirname, '..', 'visual', 'html');
const ROOT = '/mnt/Coding/momentra/momentra screens';

const targets = [
  ['master', 'complete/Momentra_Master_Unified_V1_7_Complete.html'],
  ['global', 'complete/Momentra_Global_App_States_V1_4_Complete.html'],
  ['personal', 'personal/Momentra_Personal_Unified_V4_5.html'],
  ['business', 'momentra business screens/momentra_business_unified_v6.html'],
  [
    'group_community',
    'group/commnunity/Momentra_Group_Unified_V9_0_Community_V2_3_Roles.html',
  ],
];

fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  const results = [];
  for (const [name, rel] of targets) {
    const file = path.join(ROOT, rel);
    if (!fs.existsSync(file)) {
      results.push({ name, ok: false, reason: 'missing' });
      continue;
    }
    const url = 'file://' + file;
    try {
      await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });
      await new Promise((r) => setTimeout(r, 800));
      const out = path.join(OUT, `${name}_390x844.png`);
      await page.screenshot({ path: out, fullPage: false });
      results.push({ name, ok: true, out, bytes: fs.statSync(out).size });
      console.log('OK', name, out);
    } catch (e) {
      results.push({ name, ok: false, reason: String(e) });
      console.error('FAIL', name, e.message);
    }
  }
  fs.writeFileSync(
    path.join(OUT, 'capture_manifest.json'),
    JSON.stringify({ chrome: CHROME, results }, null, 2),
  );
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
