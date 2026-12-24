// Spuštění: node social-lite/test.js (potřebuje Playwright). Weby jsou napodobené, nic se nestahuje.
const { chromium } = require('playwright');
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/social-lite.user.js', 'utf8');
const IG = 'https://www.instagram.com', YT = 'https://m.youtube.com';
const SC = 'https://www.snapchat.com', TT = 'https://www.tiktok.com';
const html = `<body><main><a id=long href="/watch?v=1">v</a><a id=short href="/shorts/1">s</a>
<a id=reels href="/reels/">r</a><a id=dm href="/direct/inbox/">d</a><a id=grid href="/reel/x/">g</a>
<a id=spot href="/spotlight">sp</a></main></body>`;

(async () => {
  const browser = await chromium.launch();
  let failed = 0;
  const ok = (name, got, want) => {
    if (got !== want) failed++;
    console.log(got === want ? 'ok  ' : 'FAIL', name, got === want ? '' : `${got} != ${want}`);
  };
  async function run(code, fn) {
    const ctx = await browser.newContext();
    await ctx.route('**/*', (r) => r.fulfill({ contentType: 'text/html', body: html }));
    await ctx.addInitScript(code);
    const page = await ctx.newPage();
    const open = async (u) => { await page.goto(u).catch(() => {}); await page.waitForTimeout(500); return page.url(); };
    const push = async (p) => { await page.evaluate((x) => history.pushState({}, '', x), p); await page.waitForTimeout(700); return page.url(); };
    await fn(page, open, push);
    await ctx.close();
  }
  const FEED = IG + '/?variant=following';
  await run(src, async (page, open, push) => {
    for (const [from, to] of [
      [IG + '/', FEED], [IG + '/reels/', FEED], [IG + '/reels/audio/12/', FEED],
      [IG + '/direct/inbox/', IG + '/direct/inbox/'], [IG + '/kamarad/', IG + '/kamarad/'],
      [IG + '/stories/kamarad/1/', IG + '/stories/kamarad/1/'], [IG + '/reel/AAA/', IG + '/reel/AAA/'],
      [YT + '/shorts/abc', YT + '/watch?v=abc'], [YT + '/shorts', YT + '/'], [YT + '/watch?v=1', YT + '/watch?v=1'],
      [SC + '/spotlight', SC + '/web'], [SC + '/web', SC + '/web'], [SC + '/spotlight/Q1', SC + '/spotlight/Q1'],
      [TT + '/@a/video/1', TT + '/@a/video/1'],
    ]) ok(from, await open(from), to);

    await open(IG + '/direct/t/1/');
    ok('IG video ze zprávy', await push('/reel/AAA/'), IG + '/reel/AAA/');
    ok('IG stejné video, jiný tvar adresy', await push('/reels/AAA/'), IG + '/reels/AAA/');
    ok('IG přejetí na další', await push('/reels/BBB/'), FEED);
    await open(IG + '/direct/t/1/');
    await push('/reel/AAA/'); await push('/direct/t/1/');
    ok('IG druhé video po návratu do zpráv', await push('/reel/BBB/'), IG + '/reel/BBB/');
    await open(SC + '/spotlight/Q1');
    ok('SC přejetí na další', await push('/spotlight/Q2'), SC + '/web');
    await open(YT + '/');
    ok('YT short klepnutím', await push('/shorts/zzz'), YT + '/watch?v=zzz');

    const vis = (s) => page.isVisible(s);
    await open(YT + '/');
    ok('YT short skrytý', await vis('#short'), false); ok('YT video vidět', await vis('#long'), true);
    await open(IG + '/kamarad/');
    ok('IG záložka Reels skrytá', await vis('#reels'), false); ok('IG zprávy vidět', await vis('#dm'), true);
    ok('IG video na profilu vidět', await vis('#grid'), true);
    await open(IG + '/explore/'); ok('IG mřížka v Prozkoumat skrytá', await vis('#grid'), false);
    await open(SC + '/web'); ok('SC Spotlight skrytý', await vis('#spot'), false);
    const blocked = () => page.evaluate(() => document.body.innerText.includes('vypnutá'));
    await open(TT + '/foryou'); ok('TT Pro tebe blokováno', await blocked(), true);
    await open(TT + '/@a/video/1'); ok('TT jedno video jde', await blocked(), false);
    await push('/@b/video/2'); ok('TT přejetí blokováno', await blocked(), true);
  });
  await run(src.replace('ALLOW_SINGLE_VIDEO = true', 'ALLOW_SINGLE_VIDEO = false'), async (page, open) => {
    ok('přísný režim IG', await open(IG + '/reel/AAA/'), FEED);
    ok('přísný režim YT', await open(YT + '/shorts/abc'), YT + '/');
  });
  await browser.close();
  console.log(failed ? `${failed} selhalo` : 'vše prošlo');
  process.exit(failed ? 1 : 0);
})();
