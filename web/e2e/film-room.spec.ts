import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const screenshotDirectory = fileURLToPath(new URL('../../.runtime/playwright/screenshots/', import.meta.url));
const viewports = [
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '1280x800', width: 1280, height: 800 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '390x844', width: 390, height: 844 },
  { name: '360x800', width: 360, height: 800 },
];

function collectBrowserIssues(page: Page): string[] {
  const issues: string[] = [];
  const origin = new URL('http://127.0.0.1:5181').origin;

  page.on('pageerror', (error) => issues.push(`Page error: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') issues.push(`Console error: ${message.text()}`);
  });
  page.on('requestfailed', (request) => {
    if (new URL(request.url()).origin === origin) {
      issues.push(`Failed request: ${request.url()} (${request.failure()?.errorText ?? 'unknown'})`);
    }
  });
  page.on('response', (response) => {
    if (new URL(response.url()).origin === origin && response.status() >= 400) {
      issues.push(`HTTP ${response.status()}: ${response.url()}`);
    }
  });

  return issues;
}

async function openFilmRoom(page: Page): Promise<void> {
  await page.goto('/?view=brief');
  await expect(page.getByRole('region', { name: '60-second tactical replay' })).toBeVisible();
  await expect(page.getByRole('slider', { name: '60-second gold swing timeline scrubber' })).toBeVisible();
}

test('presents a 1-screen title lobby with live 2D preview, 1-click entry, and opt-in quick guide', async ({ page }) => {
  const browserIssues = collectBrowserIssues(page);
  await mkdir(screenshotDirectory, { recursive: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');

  await expect(page.getByRole('heading', { name: /60 seconds/i })).toBeVisible();
  await expect(page.locator('.lobby-rift-svg')).toBeVisible();
  await expect(page.locator('.lobby-pick-chip')).toHaveCount(5);
  await expect(page.getByText('Match data provided by GRID. Not endorsed by Riot Games.')).toBeVisible();
  await page.screenshot({ path: `${screenshotDirectory}/title-screen-1440x900.png` });

  for (const vp of [{ name: '1366x768', width: 1366, height: 768 }, { name: '360x800', width: 360, height: 800 }]) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    const dims = await page.evaluate(() => ({
      docW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
    }));
    expect(dims.docW, `title lobby overflow at ${vp.name}`).toBeLessThanOrEqual(dims.clientW);
    await page.screenshot({ path: `${screenshotDirectory}/title-screen-${vp.name}.png` });
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Enter Film Room →' }).first().click();
  await expect(page.getByRole('region', { name: '60-second tactical replay' })).toBeVisible();

  // Opt-in quick guide opens cleanly on demand and closes with Escape
  await page.getByRole('button', { name: 'Quick guide' }).click();
  await expect(page.getByRole('dialog', { name: /How to use TapeRoom/ })).toBeVisible();
  await page.screenshot({ path: `${screenshotDirectory}/quick-guide-1440x900.png` });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: /How to use TapeRoom/ })).toHaveCount(0);

  // Clicking TapeRoom brand returns cleanly to Title Lobby
  await page.getByRole('button', { name: /TapeRoom/ }).click();
  await expect(page.getByRole('heading', { name: /60 seconds/i })).toBeVisible();
  expect(browserIssues, 'browser console, page, and same-origin network errors').toEqual([]);
});

test('captures the film room at every requested viewport and checks map integrity', async ({ page }) => {
  const browserIssues = collectBrowserIssues(page);
  await mkdir(screenshotDirectory, { recursive: true });
  await openFilmRoom(page);
  // Calm initial state: paused at Setup -15s with pit setup zone visible
  await expect(page.getByRole('button', { name: 'Play 60s Break', exact: true })).toBeVisible();
  await expect(page.locator('.setup-callout')).toBeVisible();
  await expect(page.locator('.verdict-headline')).toBeVisible();
  await page.getByTitle('Jump to inflection start').click();
  await page.mouse.move(0, 0);

  let desktopScreenshot: Buffer | undefined;
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await expect(page.getByRole('region', { name: '60-second tactical replay' })).toBeVisible();

    const dimensions = await page.evaluate(() => ({
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.documentWidth, `horizontal overflow at ${viewport.name}`).toBeLessThanOrEqual(dimensions.viewportWidth);

    const map = page.locator('.rift-svg');
    await expect(map).toBeVisible();
    expect(await map.getAttribute('viewBox')).toBe('0 0 600 600');
    expect(await map.getAttribute('preserveAspectRatio')).not.toBe('none');
    const fieldSize = await map.evaluate((svg) => {
      const rect = svg.getBoundingClientRect();
      return Math.min(rect.width, rect.height);
    });
    expect(fieldSize, `playable field at ${viewport.name}`).toBeGreaterThanOrEqual(350);
    await expect(page.getByRole('button', { name: 'Play 60s Break' })).toBeInViewport({ ratio: 1 });
    if (viewport.width >= 1280) await expect(page.locator('.gold-svg')).toBeInViewport({ ratio: 1 });
    if (viewport.width === 1366) {
      const rankHeights = await page.locator('.ban-rank').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
      for (const h of rankHeights) expect(h, 'ban rank stays single-line at 1366x768').toBeLessThanOrEqual(22);
    }

    const screenshotPath = `${screenshotDirectory}/film-room-${viewport.name}.png`;
    const screenshot = await page.screenshot({ path: screenshotPath });
    if (viewport.name === '1440x900') desktopScreenshot = screenshot;
  }

  expect(desktopScreenshot, '1440x900 screenshot should be available for the squint test').toBeDefined();
  const thumbnailPage = await page.context().newPage();
  await thumbnailPage.setViewportSize({ width: 300, height: 200 });
  const screenshotData = desktopScreenshot!.toString('base64');
  await thumbnailPage.setContent(`
    <html><body style="margin:0;background:#080f14;display:grid;place-items:center;width:300px;height:200px;overflow:hidden">
      <img alt="TapeRoom 1440 by 900 film-room screenshot" src="data:image/png;base64,${screenshotData}"
        style="display:block;width:300px;height:200px;object-fit:contain" />
    </body></html>
  `);
  await thumbnailPage.screenshot({ path: `${screenshotDirectory}/film-room-squint-300x200.png` });
  await thumbnailPage.close();

  expect(browserIssues, 'browser console, page, and same-origin network errors').toEqual([]);
});

test('keeps replay seeking synchronized and carries manual locks into Fearless Draft', async ({ page }) => {
  const browserIssues = collectBrowserIssues(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openFilmRoom(page);

  await expect(page.getByRole('button', { name: 'Play 60s Break', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Play 60s Break', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Play 60s Break', exact: true })).toBeVisible();

  const timeline = page.getByRole('slider', { name: '60-second gold swing timeline scrubber' });
  const initialTime = await timeline.getAttribute('aria-valuenow');
  await timeline.focus();
  await timeline.press('End');
  await expect(timeline).not.toHaveAttribute('aria-valuenow', initialTime ?? '');
  const replayClock = await timeline.getAttribute('aria-valuetext');
  await expect(page.locator('.clock-readout')).toHaveText(replayClock ?? '');

  await page.getByRole('button', { name: /^Draft/ }).click();
  await expect(page.getByRole('heading', { name: /Counter|Self-scout/ })).toBeVisible();
  const secondGame = page.getByRole('button', { name: 'G2', exact: true });
  await secondGame.click();
  await expect(secondGame).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Preview G1 burns' })).toBeVisible();

  const firstLock = page.locator('button[title^="Lock "]').first();
  await expect(firstLock).toBeVisible();
  const firstTitle = await firstLock.getAttribute('title');
  expect(firstTitle).toBeTruthy();
  await firstLock.click();
  const firstChampion = firstTitle!.slice('Lock '.length);
  await expect(page.getByRole('button', { name: `Unlock ${firstChampion}` })).toBeVisible();

  const lockOptions = page.locator('button[title^="Lock "]');
  const secondLock = await lockOptions.evaluateAll((buttons, lockedTitle) => buttons
    .map((button, index) => ({ index, title: button.getAttribute('title') }))
    .find((button) => button.title !== null && button.title !== lockedTitle), `Lock ${firstChampion}`);
  expect(secondLock, 'a second distinct champion should remain available to lock').toBeDefined();
  await lockOptions.nth(secondLock!.index).click();
  const secondChampion = secondLock!.title!.slice('Lock '.length);
  await expect(page.getByRole('button', { name: `Unlock ${secondChampion}` })).toBeVisible();
  await expect(page.getByText(/\d+ locked · 2 manual/)).toBeVisible();
  await expect(page.locator('.pinch-radar .pinch-cell')).toHaveCount(5);
  await expect(page.locator('.pinch-radar')).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: `${screenshotDirectory}/fearless-draft-2-locks-1440x900.png` });
  await page.getByRole('button', { name: 'Opponent', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Team Liquid Alienware Proven Pool Remaining/ })).toBeVisible();
  await page.screenshot({ path: `${screenshotDirectory}/fearless-opponent-pool-1440x900.png` });
  await page.getByRole('button', { name: 'C9 Pool', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Cloud9 Kia Proven Pool Remaining/ })).toBeVisible();

  await page.getByRole('button', { name: 'G5', exact: true }).click();
  await page.getByRole('button', { name: 'Bo3', exact: true }).click();
  await expect(page.getByRole('button', { name: 'G3', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: /^(G4|G5)$/ })).toHaveCount(0);
  await expect(page.getByTitle(`Lock ${firstChampion}`, { exact: true })).toHaveCount(0);
  await page.getByRole('checkbox').check();
  await expect(page.locator('.locked-chip')).toHaveCount(2);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.coach-brief-print')).toContainText('Game 3 of 3 (Bo3)');
  await expect(page.locator('.coach-brief-print')).toContainText(`${firstChampion}, ${secondChampion}`);
  await expect(page.locator('.coach-brief-print')).toContainText('Match data provided by GRID. Not endorsed by Riot Games.');
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('button', { name: 'Bo5', exact: true }).click();
  await page.getByRole('button', { name: `Unlock ${firstChampion}` }).click();
  await expect(page.locator('.locked-chip')).toHaveCount(1);

  await page.getByRole('button', { name: 'Replay', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Replay', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.clock-readout')).toHaveText(replayClock ?? '');
  await page.getByRole('button', { name: /Open Fearless Draft/ }).click();
  await expect(page.locator('.locked-chip')).toHaveCount(1);
  await page.locator('.team-select').selectOption({ label: 'Cloud9 Kia' });
  await page.getByRole('button', { name: /^Draft/ }).click();
  await expect(page.getByRole('heading', { name: /Self-scout/ }).first()).toBeVisible();
  await expect(page.getByText(/0 locked · 0 manual/)).toBeVisible();
  await expect(page.locator('.locked-chip')).toHaveCount(0);
  expect(browserIssues, 'browser console, page, and same-origin network errors').toEqual([]);
});

test('reverses the observed lead change and cancels a clamped drag', async ({ page }) => {
  const issues = collectBrowserIssues(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openFilmRoom(page);
  const setup = page.getByRole('button', { name: /Setup −15s/ });
  await setup.click();
  await expect(page.locator('.setup-callout')).toBeVisible();
  await expect(page.locator('.pit-setup-radius')).toBeVisible();
  await page.screenshot({ path: `${screenshotDirectory}/setup-zone-1440x900.png` });
  await setup.press('b');
  await expect(page.locator('.clock-readout')).toHaveText('19:30');
  await expect(page.locator('.pit-setup-radius')).toHaveCount(0);
  await setup.press('ArrowLeft');
  await expect(page.locator('.clock-readout')).toHaveText('19:25');
  await expect(page.locator('input[type="range"]')).toHaveCount(0);
  await page.locator('.gold-svg').focus();
  await page.locator('.gold-svg').press('b');
  await expect(page.locator('.clock-readout')).toHaveText('19:25');
  await setup.focus();
  await setup.press('Space');
  await expect(page.locator('.setup-callout')).toBeVisible();
  const flipBtn = page.getByRole('button', { name: /Flip → (C9|TL|FLY|LYON|SR|Blue|Red)/ }).first();
  const flipLabel = (await flipBtn.getAttribute('aria-label'))?.replace(/\s+\d\d:\d\d$/, '') ?? 'Flip → C9';
  await flipBtn.click();
  await expect(page.locator('.phase-badge')).toHaveText(flipLabel);
  await expect(page.locator('.setup-callout')).toHaveCount(0);
  const graph = page.locator('.gold-svg');
  await graph.press('ArrowLeft');
  await expect(page.locator('.phase-badge')).not.toHaveText(flipLabel);
  const box = (await graph.boundingBox())!;
  const move = (fraction: number) => page.mouse.move(box.x + box.width * fraction, box.y + box.height / 2);
  await move(0.4);
  await page.mouse.down();
  await move(1.01);
  await expect(graph).toHaveAttribute('aria-valuenow', (await graph.getAttribute('aria-valuemax'))!);
  await move(0);
  await expect(graph).toHaveAttribute('aria-valuenow', (await graph.getAttribute('aria-valuemin'))!);
  await graph.dispatchEvent('pointercancel', { pointerId: 1 });
  await move(0.75);
  await page.mouse.up();
  await expect(graph).toHaveAttribute('aria-valuenow', (await graph.getAttribute('aria-valuemin'))!);
  await expect(page.locator('.side-lineup button')).toHaveCount(10);
  // Hovering a side-lineup player immediately surfaces live distance telemetry
  await page.locator('.side-lineup button').first().hover();
  await expect(page.locator('.player-telemetry-card')).toBeVisible();
  await page.mouse.move(0, 0);
  await expect(page.locator('.player-telemetry-card')).toHaveCount(0);
  for (const player of await page.locator('.side-lineup button').all()) {
    await player.press('Enter');
    await expect(player).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.player-telemetry-card')).toBeVisible();
    const token = page.locator('.player-token[aria-pressed="true"]');
    await expect(token).toHaveAttribute('data-selected', 'true');
    await expect(page.locator('.inspected-token')).toHaveAttribute('transform', (await token.getAttribute('transform'))!);
  }
  const selected = page.locator('.player-token[aria-pressed="true"]');
  await selected.press('Enter');
  await expect(page.locator('.player-telemetry-card')).toHaveCount(0);
  await expect(page.locator('.inspected-token')).toHaveCount(0);
  expect(issues).toEqual([]);
});

test('offers touch inspection and deliberate playback with reduced motion', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', baseURL: 'http://127.0.0.1:5181' });
  const issues = collectBrowserIssues(page);
  await openFilmRoom(page);
  await expect(page.getByRole('button', { name: 'Play 60s Break' })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('button', { name: /^End \d\d:/ })).toBeInViewport({ ratio: 1 });
  await page.getByTitle('Jump to inflection start').tap();
  await page.locator('.player-picker').selectOption({ index: 2 });
  await expect(page.locator('.player-telemetry-card')).toBeVisible();
  await page.getByRole('button', { name: '+5s', exact: true }).tap();
  await expect(page.locator('.clock-readout')).toHaveText('19:35');
  await page.getByRole('button', { name: 'Filters' }).tap();
  await page.getByRole('button', { name: 'Lead Flips Only' }).tap();
  await expect(page.locator('.lead-flips-filter')).toHaveAttribute('aria-pressed', 'true');
  expect(issues).toEqual([]);
  await page.close();
});

test('auto-opens Fearless Draft with full-width Season 2D Map and live jump links for profile-only teams', async ({ page }) => {
  const issues = collectBrowserIssues(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openFilmRoom(page);
  await page.locator('.team-select').selectOption({ label: 'Disguised' });
  await expect(page.getByRole('heading', { name: 'Counter Disguised' })).toBeVisible();
  await expect(page.locator('.exploit-strip')).toBeVisible();
  await expect(page.locator('.quick-lock-select')).toBeVisible();
  await page.getByRole('button', { name: 'Season', exact: true }).click();
  await expect(page.locator('.team-break-map-stage .rift-svg')).toBeVisible();
  await expect(page.locator('.demo-cap-card')).toBeVisible();
  await page.screenshot({ path: `${screenshotDirectory}/profile-only-1440x900.png` });
  await page.locator('.demo-jump-btn').filter({ hasText: 'LYON' }).click();
  await expect(page.locator('.rift-svg')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Replay', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // Verify Shopify Rebellion isolated side-lane catch overlay, Catch beat, and tile
  await page.locator('.team-select').selectOption({ label: 'Shopify Rebellion' });
  await expect(page.locator('.isolated-catch-radius')).toBeVisible();
  await expect(page.getByText(/3\.6k ISOLATED CATCH/)).toBeVisible();
  await expect(page.getByText('ISOLATED CATCH · TOP SIDE')).toBeVisible();
  await page.getByRole('button', { name: /Catch 20:04/ }).click();
  await expect(page.locator('.clock-readout')).toHaveText('20:04');
  await page.screenshot({ path: `${screenshotDirectory}/isolated-catch-1440x900.png` });
  // Verify shareable URL lock hydration on cold reload
  await page.goto('/?team=340&clip=2953533-g2-tp1&view=planner&g=2&locks=1:Ambessa,2:Jayce');
  await expect(page.getByRole('heading', { name: 'Counter FlyQuest' })).toBeVisible();
  await expect(page.getByText('2 locked · 2 manual')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Unlock Ambessa' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Unlock Jayce' })).toBeVisible();
  await expect(page.locator('.pinch-radar')).toBeInViewport({ ratio: 1 });
  await expect(page.getByText('Latest 2026 starters')).toBeVisible();
  await page.screenshot({ path: `${screenshotDirectory}/flyquest-g2-fearless-1440x900.png` });
  // Verify full-width Season 2D Map tab and Playoff cut strip switching
  await page.goto('/?view=brief');
  await page.getByRole('button', { name: 'Season', exact: true }).click();
  await expect(page.locator('.team-break-map-stage .rift-svg')).toBeVisible();
  await expect(page.getByRole('button', { name: /Back to 60s Replay/ })).toBeVisible();
  await page.screenshot({ path: `${screenshotDirectory}/season-map-tl-1440x900.png` });
  await page.getByRole('button', { name: /Back to 60s Replay/ }).click();
  await expect(page.getByRole('region', { name: '60-second tactical replay' })).toBeVisible();
  await page.locator('.cut-pill').filter({ hasText: 'LYON' }).click();
  await expect(page.locator('.team-select')).toHaveValue('54198');
  await expect(page.getByRole('heading', { name: 'Baron Setup Collapse' })).toBeVisible();
  expect(issues).toEqual([]);
});