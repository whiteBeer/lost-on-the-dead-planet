const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const url = process.env.ZB_FRONT || 'http://localhost:3064/?bot';

(async () => {
    const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    try {
        for (const [width, height] of [[844, 390], [390, 844]]) {
            const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
            const page = await context.newPage();
            const errors = [];
            page.on('pageerror', error => errors.push(error.message));
            await page.goto(url);
            await page.locator('#nick').fill('UiFsMobile');
            await page.getByRole('button', { name: 'Играть', exact: true }).tap();
            await page.waitForFunction(() => window.__lpt?.meState);
            assert.equal(await page.evaluate(() => !!document.fullscreenElement), false);
            const enter = page.getByRole('button', { name: 'На весь экран', exact: true });
            const box = await enter.boundingBox();
            assert(box.x + box.width > width - 25 && box.y + box.height > height - 20);
            for (const selector of ['[class*=swapButton]', '[class*=dashButton]', '[class*=sprintButton]']) {
                const other = await page.locator(selector).boundingBox();
                if (other) assert(!(box.x < other.x + other.width && box.x + box.width > other.x && box.y < other.y + other.height && box.y + box.height > other.y), `fullscreen overlaps ${selector}`);
            }
            await enter.tap();
            await page.waitForFunction(() => !!document.fullscreenElement);
            await page.getByRole('button', { name: 'Выйти из полноэкранного режима', exact: true }).tap();
            await page.waitForFunction(() => !document.fullscreenElement);
            await page.touchscreen.tap(width / 2, height / 2);
            await page.waitForTimeout(300);
            assert.equal(await page.evaluate(() => !!document.fullscreenElement), false, 'ordinary touch must not re-enter');
            await page.evaluate(() => window.__lpt.socket.disconnect());
            await page.getByRole('heading', { name: 'Нет связи с сервером', exact: true }).waitFor();
            await enter.tap();
            await page.waitForFunction(() => !!document.fullscreenElement);
            await page.getByRole('button', { name: 'Выйти из полноэкранного режима', exact: true }).tap();
            await page.waitForFunction(() => !document.fullscreenElement);
            await page.screenshot({ path: `/tmp/zombies-fullscreen-${width}x${height}.png` });
            assert.deepEqual(errors, []);
            console.log(JSON.stringify({ width, height, bottomRight: true, enterExit: true, ordinaryTouchNoAuto: true, disconnectedOverlay: true, errors }));
            await context.close();
        }
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
