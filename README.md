# Workout hřiště

Hra na motivy Pokémon GO: místo PokéStopů jsou workoutová hřiště v celé České republice. Na hřišti uděláš check-in, splníš výzvy, zapíšeš se do měsíčního žebříčku a sbíráš body, levely a odznaky. Vítěz měsíce na každém hřišti dostane odměnu.

Webová verze: https://dusadvorskydad-coder.github.io/workout-game/ (v telefonu: Sdílet → Přidat na plochu)

## Co aplikace umí

- **Mapa** (MapLibre + OpenFreeMap, zdarma): 3D herní mapa, která sleduje polohu a otáčí se podle kompasu. Ukazuje tvou postavičku a okruh 3 km s nejbližšími hřišti.
- **Hřiště**: seznam podle měst, který se mění s polohou. Detail hřiště obsahuje vzdálenost, náhled místa nebo fotky, vybavení s cviky, hodnocení stavu 0–5 hvězd, vodu a lavičky v okolí a navigaci (Mapy.com, Google, Apple).
- **Přidat hřiště**: chybějící hřiště zadá kdokoli přímo na místě (nejvýš 5 denně, nahlášená mizí).
- **Výzvy a žebříčky**: stopky nebo počítadlo opakování, ověření polohou a měsíční sezóny. Členové s předplatným zakládají vlastní výzvy.
- **Běh**: čas, vzdálenost, tempo, rychlost a trasa na mapě, hlasová hlášení po kilometrech (i do sluchátek) a export GPX do Stravy nebo Garminu. Okruhy mezi blízkými hřišti mají cvičení na každé zastávce a žebříček.
- **Denní questy**: 3 úkoly denně (hřiště, běh, doma) podle zvolené obtížnosti.
- **Profil**: level, XP, série dní, odznaky a navštívená hřiště. Postavička je kreslená, nebo **3D postava z fotky**. K tomu výběr barevného motivu a účet s e-mailem.
- **Trenér AFA**: dotazník All for Athletes → doporučený trénink na míru. Členství zahrnuje chat s trenérem a plán; trenéři mají přehled klientů.

Bez serveru (nebo když neodpovídá) aplikace jede v místním režimu a ukládá vše jen v telefonu.

## Spuštění

```bash
npm install
npx expo start --web     # web
npx expo start           # Expo Go v telefonu
```

Server (Supabase) se nastavuje v `.env`: `EXPO_PUBLIC_SUPABASE_URL` a `EXPO_PUBLIC_SUPABASE_KEY` (publishable klíč).

## Nastavení Supabase

1. V SQL Editoru spusť `supabase/schema.sql` (jen poprvé) a pak `supabase/migration-v2.sql`.
2. **Authentication → Sign In / Providers**: zapni *Anonymous sign-ins*.
3. **Authentication → URL Configuration**: Site URL `https://dusadvorskydad-coder.github.io/workout-game/`. Stejnou adresu přidej i do Redirect URLs.
4. Odkazy v e-mailech má vestavěný e-mail Supabase omezené na pár za hodinu. Pro víc uživatelů nastav vlastní SMTP (Authentication → SMTP).
5. Projekt zdarma se po týdnu bez provozu pozastaví. Obnovíš ho tlačítkem *Restore* v přehledu projektu.

### Trenéři a členství

Zatím se nastavují ručně v SQL Editoru (ID uživatele najdeš v Authentication → Users):

```sql
-- trenér AFA
insert into public.coaches (user_id) values ('<uuid>');
-- členství na 30 dní
insert into public.memberships (user_id, premium_until) values ('<uuid>', now() + interval '30 days')
  on conflict (user_id) do update set premium_until = excluded.premium_until;
-- žádosti o členství
select * from public.premium_requests order by created_at desc;
```

## Data hřišť

`src/data/spots.json` se generuje z OpenStreetMap (prvky `leisure=fitness_station`) a seznamu obcí ČR:

```bash
npm run spots                                # vše včetně vody a laviček (Overpass bývá přetížený)
SKIP_AMENITIES=1 npm run spots               # jen hřiště
CACHE_DIR=/cesta/cache npm run spots          # opakované běhy z mezipaměti
```

Data © přispěvatelé OpenStreetMap (ODbL). Nejlepší cesta, jak přidat hřiště pro všechny, je zapsat je do OpenStreetMap, nebo je přidat přímo v aplikaci.

## Nasazení

Push do větve spouští workflow `.github/workflows/web.yml`: typecheck, `npx expo export --platform web` a nahrání na GitHub Pages (větev `gh-pages`). Repozitář musí být veřejný a v Settings → Pages musí být zdroj nastavený na větev `gh-pages`.
