// Scenariusze testowe (pkt 10) – wyniki w docs/TESTY.md.
// Wymaga Playwright (np. `npm i -D playwright && npx playwright install chromium`) i serwera HTTP z buildem:
//   BASE_URL=http://127.0.0.1:5500/dist/business-explorer/browser/ node tests/e2e/scenarios.js
// Zrzuty ekranu zapisuje do docs/zrzuty i docs/warianty.
const { chromium } = require('playwright');

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5500/dist/business-explorer/browser/';
const REPO = require('path').resolve(__dirname, '../..');
const results = [];
const check = (scenario, step, expected, actual) => {
  const ok = String(expected) === String(actual);
  results.push({ scenario, step, expected, actual, ok });
  console.log(`${ok ? 'OK  ' : 'FAIL'} [${scenario}] ${step}: oczekiwano «${expected}», jest «${actual}»`);
};

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  const settle = () => page.waitForTimeout(300);
  const count = async () => (await page.locator('app-summary-bar').textContent()).match(/(\d+)\s*\/\s*27/)[1];
  const labels = async () => (await page.locator('app-ranking-chart text.label').allTextContents()).map((t) => t.replace(/^\d+\.\s*/, '').replace(' *', ''));

  try {
    // 0. Uruchomienie po rozpakowaniu
    await page.goto(BASE + 'index.html', { waitUntil: 'networkidle' });
    await page.waitForSelector('app-ranking-chart g.row', { timeout: 15000 });
    check('0 uruchomienie', 'mapa – liczba krajów UE', 27, await page.locator('app-choropleth-map path.country.eu').count());
    check('0 uruchomienie', 'startup IT – kraje spełniające warunki', 13, await count());

    // 1. Łączne filtry, brak wyników, reset
    await page.locator('app-controls select.add').selectOption('digital_skills');
    await settle();
    const dsMin = page.locator('app-controls .threshold').nth(2).locator('input').first();
    await dsMin.fill('70');
    await dsMin.blur();
    await settle();
    check('1 filtry', '+ umiejętności cyfrowe ≥ 70 → liczba', 3, await count());
    check('1 filtry', '+ umiejętności cyfrowe ≥ 70 → kraje', 'Chorwacja,Czechy,Hiszpania', (await labels()).sort((a, b) => a.localeCompare(b, 'pl')).join(','));
    const lcMax = page.locator('app-controls .threshold').nth(0).locator('input').nth(1);
    await lcMax.fill('20');
    await lcMax.blur();
    await settle();
    check('1 filtry', 'koszt pracy IT ≤ 20 → brak wyników', 0, await count());
    check('1 filtry', 'komunikat o braku wyników', true, await page.locator('app-controls .empty').isVisible());
    await page.screenshot({ path: `${REPO}/docs/zrzuty/test1_brak_wynikow.png`, fullPage: true });
    await page.locator('app-summary-bar button').click();
    await settle();
    check('1 filtry', 'reset → liczba', 13, await count());
    check('1 filtry', 'reset → liczba warunków', 2, await page.locator('app-controls .threshold').count());

    // 2. Zmiana wag i synchronizacja widoków
    const ictSlider = page.locator('app-controls label.weight').filter({ hasText: 'Specjaliści ICT' }).locator('input');
    await ictSlider.fill('0');
    await settle();
    const top = await labels();
    check('2 wagi', 'waga ICT = 0 → lider', 'Litwa', top[0]);
    check('2 wagi', 'waga ICT = 0 → pozycja Polski', 3, top.indexOf('Polska') + 1);
    check('2 wagi', 'waga ICT = 0 → wynik lidera w karcie', '#1 · 70/100', (await page.locator('app-country-card .badge').textContent()).trim());
    await page.locator('app-choropleth-map path[data-geo="PL"]').click();
    await settle();
    check('2 wagi', 'klik PL na mapie → karta', 'Polska', (await page.locator('app-country-card h3').textContent()).trim());
    check('2 wagi', 'klik PL na mapie → ranking', 'PL', await page.locator('app-ranking-chart g.row.focused').getAttribute('data-geo'));
    check('2 wagi', 'klik PL na mapie → scatter', 'PL', await page.locator('app-tradeoff-scatter g.point.focused').getAttribute('data-geo'));
    await page.locator('app-tradeoff-scatter g.point[data-geo="LT"]').dispatchEvent('click');
    await settle();
    check('2 wagi', 'klik LT na scatterze → mapa', 'LT', await page.locator('app-choropleth-map path.country.focused').getAttribute('data-geo'));
    await page.screenshot({ path: `${REPO}/docs/zrzuty/test2_wagi_synchronizacja.png`, fullPage: true });

    // Warianty karty kraju (pkt 9) – Polska, profil startup IT po resecie
    await page.locator('app-summary-bar button').click();
    await settle();
    await page.locator('app-choropleth-map path[data-geo="PL"]').click();
    await settle();
    await page.locator('app-country-card').screenshot({ path: `${REPO}/docs/warianty/karta_slupki.png` });
    await page.locator('app-country-card .variant button').nth(1).click();
    await settle();
    await page.locator('app-country-card').screenshot({ path: `${REPO}/docs/warianty/karta_radar.png` });

    // 3. Brak wartości w kopii danych testowych
    await page.goto(BASE + 'index.html?dane=test', { waitUntil: 'networkidle' });
    await page.waitForSelector('app-ranking-chart g.row');
    await settle();
    check('3 braki', 'baner danych testowych', true, await page.locator('.test-banner').isVisible());
    check('3 braki', 'startup IT – liczba (PL i MT odpadają)', 11, await count());
    const rejected = await page.locator('app-controls .rejected li').allTextContents();
    const pl = rejected.find((t) => t.includes('Polska')) ?? '';
    check('3 braki', 'powód odrzucenia PL', true, pl.includes('Specjaliści ICT: brak danych przy ustawionym progu'));
    check('3 braki', 'PL kreskowana na mapie', 1, await page.locator('app-choropleth-map .hatch-layer path').evaluateAll((ns) => ns.length > 0 ? 1 : 0));
    await page.locator('app-controls select').first().selectOption('uslugi-lokalne');
    await settle();
    await page.locator('app-ranking-chart text.label', { hasText: 'Polska' }).click();
    await settle();
    check('3 braki', 'usługi: PL w rankingu (ICT nieużywane)', true, (await labels()).includes('Polska'));
    await page.locator('app-choropleth-map path[data-geo="PL"]').click(); // odznacz
    await settle();
    await page.locator('app-controls select').first().selectOption('startup-it');
    await settle();
    const card = await page.locator('app-country-card').textContent();
    await page.screenshot({ path: `${REPO}/docs/zrzuty/test3_dane_testowe.png`, fullPage: true });
    check('3 braki', 'brak danych nie jest zerem (karta lidera nie pokazuje 0 dla braków)', false, /Specjaliści ICT\s*0\s/.test(card));
  } catch (e) {
    console.error('BŁĄD:', e.message);
  } finally {
    console.log(`\nWynik: ${results.filter((r) => r.ok).length}/${results.length} OK; błędy konsoli: ${errors.length ? errors.join(' | ') : 'brak'}`);
    await browser.close();
  }
})();
