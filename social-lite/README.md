# Social Lite

Skript do Safari na iPhonu: Instagram, YouTube, Snapchat a TikTok bez nekonečných krátkých videí.
Do aplikací z App Storu zasáhnout neumí, funguje jen na webových verzích.

- **Instagram:** úvod jen od lidí, které sleduješ. Reels a doporučená videa v Prozkoumat jsou pryč, zprávy, příběhy a profily zůstávají.
- **YouTube:** Shorts jsou skryté, odkaz na Short se otevře v běžném přehrávači.
- **Snapchat:** Spotlight a Discover jsou blokované.
- **TikTok:** jde jen jedno konkrétní video z odkazu.

Video od kamaráda jde pustit, přejetí na další tě vrátí zpět. Kdo nechce ani to, změní
`ALLOW_SINGLE_VIDEO` na `false`.

## Instalace

1. Z App Storu stáhni [Userscripts](https://apps.apple.com/app/userscripts/id1463298887) (zdarma) a jednou ji otevři.
2. Nastavení → Aplikace → Safari → Rozšíření → Userscripts: zapni a povol pro všechny čtyři weby.
3. V Safari otevři [social-lite.user.js](https://raw.githubusercontent.com/dusadvorskydad-coder/workout-game/claude/ecstatic-lovelace-vdb7iv/social-lite/social-lite.user.js), otevři nabídku rozšíření Userscripts a potvrď instalaci.
4. Přihlas se na instagram.com v Safari a smaž aplikaci Instagram, jinak se odkazy budou otevírat v ní.

Když weby změní vzhled, může být potřeba upravit část `css` ve skriptu.

Test: `node social-lite/test.js` (potřebuje Playwright, používá napodobené stránky).
