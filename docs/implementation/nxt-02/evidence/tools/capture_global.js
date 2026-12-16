const fs = require('fs');
const path = require('path');
const puppeteer = require(process.env.PUPPETEER_CORE || 'puppeteer-core');

const MASTER = process.env.MASTER_HTML;
const OUT = process.env.OUT_DIR;
const CHROME = process.env.CHROME_PATH;
const screens = [
  { id: 'welcome', file: '01_welcome_390x844.png' },
  { id: 'signin', file: '02_signin_390x844.png' },
  { id: 'signup', file: '03_signup_390x844.png' },
  { id: 'forgot', file: '04_forgot_390x844.png' },
  { id: 'onIntro', file: '05_onboarding_390x844.png' },
  { id: 'onSecurity', file: '06_onboarding_security_390x844.png' },
  { id: 'settings-settings', file: '07_settings_390x844.png' },
  { id: 'settings-security', file: '08_settings_security_390x844.png' },
  { id: 'state-splash', file: '09_state_splash_390x844.png' },
  { id: 'state-deviceLock', file: '10_state_device_lock_390x844.png' },
  { id: 'state-offline', file: '11_state_offline_390x844.png' },
  { id: 'dialogConfirm', file: '12_dialog_confirm_390x844.png' },
];

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--font-render-hinting=none'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  const fileUrl = 'file://' + MASTER;
  const results = [];
  for (const s of screens) {
    const t0 = Date.now();
    try {
      await page.goto(fileUrl, { waitUntil: 'networkidle0', timeout: 45000 });
      await page.evaluate(() => {
        document.querySelectorAll('*').forEach(el => {
          el.style.animation = 'none';
          el.style.transition = 'none';
        });
      });
      // Open Global states library if needed, then go to screen
      const ok = await page.evaluate(async (id) => {
        if (typeof go === 'function') {
          go(id);
          return true;
        }
        // Master embeds Global App States iframe library
        if (typeof openStates === 'function') {
          openStates(id);
          return true;
        }
        // Try clicking catalog entry
        const btn = [...document.querySelectorAll('button,a,[data-id],.screen-item')].find(el =>
          (el.textContent || '').includes(id) || el.getAttribute('data-id') === id
        );
        if (btn) { btn.click(); return true; }
        // postMessage to iframe
        const iframe = document.querySelector('iframe.context-frame, iframe[title*="app states"]');
        if (iframe && iframe.contentWindow) {
          iframe.contentWindow.postMessage({ kind: 'momentra-state-open-v13', screen: id }, '*');
          return true;
        }
        return false;
      }, s.id);
      await new Promise(r => setTimeout(r, 800));
      // Prefer phone content area if present
      const clipEl = await page.$('#content, .phone, .device, .screen');
      const outPath = path.join(OUT, s.file);
      if (clipEl) {
        await clipEl.screenshot({ path: outPath });
      } else {
        await page.screenshot({ path: outPath });
      }
      results.push({ id: s.id, file: s.file, ok, ms: Date.now() - t0, status: 'captured' });
    } catch (e) {
      results.push({ id: s.id, file: s.file, status: 'failed', error: String(e), ms: Date.now() - t0 });
    }
  }
  fs.writeFileSync(path.join(OUT, 'capture_manifest.json'), JSON.stringify({ viewport: '390x844', results }, null, 2));
  await browser.close();
  console.log(JSON.stringify(results, null, 2));
})().catch(e => { console.error(e); process.exit(1); });
