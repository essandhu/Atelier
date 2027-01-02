// Records the pictures for Twitch Chat Lab's book from the real app, fed by
// the offline mocks in its own repository. See README.md for how to run it.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, openDemo, test } from '../e2e/fixtures';
import type { FakeEventSubHandle } from '../e2e/mocks/eventsub';
import { installProxyRoutes } from '../e2e/mocks/proxy';

const OUT = process.env.MEDIA_OUT ?? '/tmp/twitch-chat-lab-media';
mkdirSync(join(OUT, 'frames'), { recursive: true });

const CAST = [
  ['NoScopeNina', '#FF5C8A'],
  ['pixel_druid', '#3FBF7F'],
  ['KappaKingKarl', '#8A7CFF'],
  ['stream_sniper42', '#FF9F45'],
  ['lo_fi_lena', '#4EC9E1'],
  ['GGEzra', '#E1524E'],
  ['moth_to_vod', '#B8D94A'],
  ['clutchCleo', '#FF6FD8'],
  ['afk_andy', '#8FA3B8'],
  ['TiltProofTina', '#57D9A3'],
  ['vod_goblin', '#C792EA'],
] as const;
const LINES = [
  'no shot, that was a 1v3',
  'THE MOVEMENT IS UNREAL',
  'aim is on point today',
  'gg that was clean',
  'great rotate honestly',
  'hours of practice paying off',
  'POGGERS',
  'settings are in the discord',
  'LETS GOOO',
  'insane read wow',
  'that flick was absurd',
  'this run is getting clipped',
  'certified banger stream',
];
const RAID_LINES = [
  'RAID HYPE',
  'hello from the raid!!',
  'raiders have arrived',
  'welcome raiders 💜',
  'nightowl sent us',
  'POG raid',
];

type Count = { i: number };

/** Chat at about `perSecond`, for `seconds` of real time. */
const flow = async (
  page: Page,
  sub: FakeEventSubHandle,
  seconds: number,
  perSecond: number,
  count: Count,
  pool: readonly string[] = LINES,
): Promise<void> => {
  const wiggle = [0, 1, -1, 0];
  for (let s = 0; s < seconds; s++) {
    const rate = Math.max(1, perSecond + (perSecond > 2 ? wiggle[s % 4]! : 0));
    const start = Date.now();
    for (let m = 1; m <= rate; m++) {
      const [username, color] = CAST[count.i % CAST.length]!;
      sub.pushChatMessage({
        username,
        color,
        text: pool[count.i % pool.length]!,
      });
      count.i += 1;
      await page.waitForTimeout(
        Math.max(0, start + (m * 1000) / rate - Date.now()),
      );
    }
  }
};

// Below 1280 px the app folds its left rail away by itself.
const begin = async (
  page: Page,
  eventSub: Promise<FakeEventSubHandle>,
): Promise<FakeEventSubHandle> => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('tcl.theme', 'dark'));
  await page.goto('/?demo=playwright&semantic=0');
  const sub = await eventSub;
  await expect(
    page.getByRole('button', { name: /compare streams/i }),
  ).toBeEnabled({ timeout: 15_000 });
  await page.waitForTimeout(900);
  return sub;
};

// 5:4, the shape of the picture on the page.
test.describe('video', () => {
  test.use({ viewport: { width: 1200, height: 960 }, deviceScaleFactor: 2 });

  test('a raid lands, then chat is filtered', async ({ page, eventSub }) => {
    const sub = await begin(page, eventSub);
    const count = { i: 0 };
    await flow(page, sub, 24, 3, count);

    // Screenshots rather than a screencast, which ignores the pixel ratio.
    const times: number[] = [];
    let isOver = false;
    const film = async (): Promise<void> => {
      while (!isOver) {
        const name = `${String(times.length).padStart(4, '0')}.jpg`;
        times.push(Date.now() / 1000);
        await page.screenshot({
          path: join(OUT, 'frames', name),
          type: 'jpeg',
          quality: 95,
        });
      }
    };
    const filming = film();
    const marks: Record<string, number> = { start: Date.now() / 1000 };
    await flow(page, sub, 4, 3, count);
    marks.raid = Date.now() / 1000;
    sub.pushRaid({ fromBroadcaster: 'nightowl_plays', viewers: 1840 });
    await flow(page, sub, 6, 9, count, RAID_LINES);
    await flow(page, sub, 3, 7, count);
    for (const [username, color, text] of [
      ['first_time_felix', '#FFD166', 'first time here, this is awesome'],
      ['lurker_no_more', '#06D6A0', 'the raid brought me, staying'],
    ] as const) {
      sub.pushChatMessage({ username, color, text });
    }
    await flow(page, sub, 1, 6, count);
    marks.filter = Date.now() / 1000;
    await page.getByRole('button', { name: /first-timers/i }).click();
    await flow(page, sub, 6, 5, count);
    marks.end = Date.now() / 1000;
    isOver = true;
    await filming;
    writeFileSync(join(OUT, 'frames.json'), JSON.stringify({ marks, times }));
  });
});

test.describe('stills', () => {
  test.use({ viewport: { width: 1270, height: 900 }, deviceScaleFactor: 2 });

  test('the chart and the live numbers', async ({ page, eventSub }) => {
    const sub = await begin(page, eventSub);
    const count = { i: 0 };
    await flow(page, sub, 11, 2, count);
    sub.pushSubscription({ user: 'lo_fi_lena' });
    await flow(page, sub, 22, 4, count);
    sub.pushRaid({ fromBroadcaster: 'nightowl_plays', viewers: 1840 });
    await flow(page, sub, 9, 9, count, RAID_LINES);
    await flow(page, sub, 8, 4, count);
    await page.screenshot({ path: join(OUT, 'chart.png') });
    await page.keyboard.press('Control+Shift+P');
    await flow(page, sub, 4, 8, count);
    await page.screenshot({ path: join(OUT, 'numbers.png') });
  });

  test('three streams', async ({ page, eventSub }) => {
    await page.addInitScript(() => localStorage.setItem('tcl.theme', 'dark'));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const proxy = await installProxyRoutes(page);
    await openDemo(page, eventSub);
    const compare = page.getByRole('button', { name: /compare streams/i });
    await expect(compare).toBeEnabled({ timeout: 15_000 });
    await page.waitForTimeout(900);
    await compare.click();
    const boxes = page.getByRole('checkbox', { name: /select /i });
    await expect(boxes).toHaveCount(5, { timeout: 10_000 });
    await boxes.nth(0).click();
    await boxes.nth(1).click();
    await page.getByRole('button', { name: /^compare$/i }).click();
    const handle = await proxy.wsOpened;
    const streams = [
      [
        'demouser',
        ['NoScopeNina', 'GGEzra', 'clutchCleo', 'vod_goblin'],
        LINES,
      ],
      [
        'alt_one',
        ['frame_perfect_fi', 'splits_or_quits', 'sub_9_enjoyer'],
        ['PB pace holy', 'GOLD SPLIT', 'timer check', 'no reset no reset'],
      ],
      [
        'alt_two',
        ['cozy_corvid', 'tea_and_totems', 'pixel_potter', 'slow_sunday'],
        ['this base is so cozy', 'what a greenhouse', 'perfect sunday'],
      ],
    ] as const;
    for (let round = 0; round < 16; round++) {
      for (const [login, users, lines] of streams) {
        handle.pushChat(
          login,
          lines[round % lines.length]!,
          users[round % users.length]!,
        );
      }
      await page.waitForTimeout(300);
    }
    await page.waitForTimeout(1500);
    await page.screenshot({ path: join(OUT, 'streams.png') });
  });
});
