// ==UserScript==
// @name         Social Lite
// @description  Instagram, YouTube, Snapchat a TikTok bez nekonečných krátkých videí
// @version      1.0.0
// @match        https://instagram.com/*
// @match        https://*.instagram.com/*
// @match        https://youtube.com/*
// @match        https://*.youtube.com/*
// @match        https://snapchat.com/*
// @match        https://*.snapchat.com/*
// @match        https://tiktok.com/*
// @match        https://*.tiktok.com/*
// @run-at       document-start
// @inject-into  content
// @noframes
// ==/UserScript==

(() => {
  'use strict';

  // true  = jedno konkrétní video (třeba od kamaráda) jde pustit, přejetí na další ne
  // false = krátká videa se neotevřou vůbec
  const ALLOW_SINGLE_VIDEO = true;

  // Každý web: css = co schovat, check(url) = co s adresou:
  //   { go: cesta }  přesměrovat   { video: id }  jedno krátké video
  //   { block: true } zakázaná stránka   null  v pořádku
  const SITES = {
    'instagram.com': {
      home: '/?variant=following',
      css: `
        a[href="/reels/"], a[href$="/reels/"], a[href^="/reels/?"] { display: none !important; }
        /* Prozkoumat: vyhledávání zůstane, mřížka doporučených videí zmizí */
        html[data-sl-path="/explore/"] main a[href*="/reel/"],
        html[data-sl-path="/explore/"] main a[href*="/p/"] { display: none !important; }
      `,
      check(url) {
        // Úvodní stránka jen od lidí, které sleduješ
        if (url.pathname === '/' && url.searchParams.get('variant') !== 'following') {
          return { go: this.home };
        }
        const video = url.pathname.match(/^\/(?:[^/]+\/)?reels?\/([\w-]+)/);
        // /reels/audio/… je seznam videí, ne jedno video
        if (video && video[1] !== 'audio') return { video: video[1] };
        if (/^\/(reels?(\/|$)|explore\/(tags|locations)\/)/.test(url.pathname)) return { go: this.home };
        return null;
      },
    },

    'youtube.com': {
      home: '/',
      css: `
        ytm-reel-shelf-renderer, ytd-reel-shelf-renderer,
        ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2,
        ytd-rich-shelf-renderer[is-shorts],
        ytm-pivot-bar-item-renderer:has(.pivot-shorts),
        ytm-pivot-bar-item-renderer:has(a[href^="/shorts"]),
        ytm-rich-section-renderer:has(a[href^="/shorts"]),
        ytd-rich-section-renderer:has(a[href^="/shorts"]),
        ytm-rich-item-renderer:has(a[href^="/shorts"]),
        ytd-rich-item-renderer:has(a[href^="/shorts"]),
        ytm-video-with-context-renderer:has(a[href^="/shorts"]),
        ytd-video-renderer:has(a[href^="/shorts"]),
        grid-shelf-view-model:has(a[href^="/shorts"]),
        ytd-guide-entry-renderer:has(a[title="Shorts"]),
        ytd-mini-guide-entry-renderer:has(a[title="Shorts"]),
        a[href^="/shorts"] { display: none !important; }
      `,
      check(url) {
        const video = url.pathname.match(/^\/shorts\/([\w-]+)/);
        // Short otevřít v obyčejném přehrávači, kde není kam přejíždět
        if (video && ALLOW_SINGLE_VIDEO) return { go: '/watch?v=' + video[1] };
        if (/^\/shorts(\/|$)/.test(url.pathname)) return { go: this.home };
        return null;
      },
    },

    'snapchat.com': {
      home: '/web',
      css: `
        a[href^="/spotlight"], a[href*="snapchat.com/spotlight"],
        a[href^="/discover"], a[href*="snapchat.com/discover"] { display: none !important; }
      `,
      check(url) {
        const video = url.pathname.match(/^\/(?:@[^/]+\/)?spotlight\/([\w-]+)/);
        if (video) return { video: video[1] };
        if (/^\/(spotlight|discover)(\/|$)/.test(url.pathname)) return { go: this.home };
        return null;
      },
    },

    'tiktok.com': {
      css: '',
      check(url) {
        const video = url.pathname.match(/^\/@[^/]*\/(?:video|photo)\/(\d+)/);
        if (video) return { video: video[1] };
        // Zkrácené odkazy se teprve přesměrují na video; přihlášení a zprávy nechat
        if (/^(vm|vt)\./.test(url.hostname) || /^\/(t|login|messages)(\/|$)/.test(url.pathname)) return null;
        return { block: true };
      },
    },
  };

  const domain = Object.keys(SITES).find(
    (d) => location.hostname === d || location.hostname.endsWith('.' + d)
  );
  if (!domain) return;
  const site = SITES[domain];

  let lastHref = null;
  let currentVideo = null; // video, které je právě otevřené
  let stopped = false;

  function addStyle() {
    if (document.getElementById('social-lite-css')) return;
    const style = document.createElement('style');
    style.id = 'social-lite-css';
    style.textContent = site.css;
    document.documentElement.append(style);
  }

  function showBlocked() {
    stopped = true;
    window.stop();
    document.querySelectorAll('video, audio').forEach((m) => m.pause());
    const body = document.createElement('body');
    body.style.cssText =
      'margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;' +
      'text-align:center;padding:24px;box-sizing:border-box;background:#111;color:#eee;font:20px system-ui';
    body.textContent = 'Krátká videa máš vypnutá.';
    document.documentElement.replaceChildren(body);
  }

  function leave(path) {
    stopped = true;
    document.querySelectorAll('video, audio').forEach((m) => m.pause());
    location.replace(path);
  }

  function tick() {
    // Úplně na začátku načítání ještě nemusí existovat ani <html>
    if (stopped || !document.documentElement) return;
    addStyle();
    if (location.href === lastHref) return;
    lastHref = location.href;
    document.documentElement.dataset.slPath = location.pathname;

    const result = site.check(new URL(location.href));
    if (!result || !result.video) currentVideo = null;
    if (!result) return;

    if (result.go) return leave(result.go);
    const swiped = currentVideo && currentVideo !== result.video;
    if (result.block || !ALLOW_SINGLE_VIDEO || swiped) {
      return site.home ? leave(site.home) : showBlocked();
    }
    currentVideo = result.video;
  }

  tick();
  // Weby mění adresu bez načtení stránky a skript to jinak nepozná
  setInterval(tick, 200);
  // Návrat tlačítkem Zpět může obnovit už zastavenou stránku z paměti
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    stopped = false;
    lastHref = null;
    currentVideo = null;
    tick();
  });
})();
