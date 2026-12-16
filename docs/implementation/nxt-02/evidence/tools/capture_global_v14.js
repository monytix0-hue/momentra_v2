const puppeteer = require('/mnt/Coding/momentra/docs/implementation/nxt-01/evidence/tools/node_modules/puppeteer-core');
const fs = require('fs');
const path = require('path');

const CHROME =
  process.env.CHROME_PATH ||
  '/mnt/Coding/momentra/docs/implementation/nxt-01/evidence/tools/browsers/chrome/linux-159.0.8154.59/chrome-linux64/chrome';
const HTML =
  process.env.GLOBAL_HTML ||
  '/mnt/Coding/momentra/momentra screens/complete/Momentra_Global_App_States_V1_4_Complete.html';
const OUT =
  process.env.OUT_DIR ||
  '/mnt/Coding/momentra/docs/implementation/nxt-02/evidence/visual/html';

const screens = [
  ['welcome', '01_welcome_390x844.png'],
  ['signin', '02_signin_390x844.png'],
  ['signup', '03_signup_390x844.png'],
  ['forgot', '04_forgot_390x844.png'],
  ['onIntro', '05_onboarding_390x844.png'],
  ['onSecurity', '06_onboarding_security_390x844.png'],
  ['settings-settings', '07_settings_390x844.png'],
  ['settings-security', '08_settings_security_390x844.png'],
  ['state-splash', '09_state_splash_390x844.png'],
  ['state-deviceLock', '10_state_device_lock_390x844.png'],
  ['state-offline', '11_state_offline_390x844.png'],
  ['dialogConfirm', '12_dialog_confirm_390x844.png'],
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--font-render-hinting=none'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  const results = [];
  for (const [id, file] of screens) {
    const t0 = Date.now();
    try {
      await page.goto('file://' + HTML, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.evaluate(() => {
        document.querySelectorAll('*').forEach((el) => {
          el.style.animation = 'none';
          el.style.transition = 'none';
        });
      });
      const ok = await page.evaluate((sid) => {
        if (typeof go === 'function') {
          go(sid);
          return true;
        }
        return false;
      }, id);
      await new Promise((r) => setTimeout(r, 700));
      let el = await page.$('#content');
      if (!el) el = await page.$('.phone');
      if (!el) el = await page.$('body');
      await el.screenshot({ path: path.join(OUT, file) });
      results.push({
        id,
        file,
        ok,
        ms: Date.now() - t0,
        status: 'captured',
        source: 'Momentra_Global_App_States_V1_4_Complete.html',
      });
    } catch (e) {
      results.push({ id, file, status: 'failed', error: String(e), ms: Date.now() - t0 });
    }
  }
  fs.writeFileSync(
    path.join(OUT, 'capture_manifest.json'),
    JSON.stringify({ viewport: '390x844', chrome: CHROME, results }, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
