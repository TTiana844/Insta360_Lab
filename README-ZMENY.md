# Insta360 Lab: bezpečnostná záplata (server rozhoduje, osobný PIN, kontrola kopírovania, ústne preskúšanie)

## Súbory
| Súbor | Stav | Čo robí |
|---|---|---|
| `api/evaluate.js` | NOVÝ (nahrádza starý) | prompt, model a limity určuje server; kontroly na serveri; PIN; ochrana pred manipuláciou; porovnávanie odovzdaní; limity |
| `api/teacher.js` | NOVÝ (nahrádza starý) | pôvodný + vytvorenie PIN-ov, ústne preskúšanie, výsledky skúšania, zmazanie triedy zmaže aj PIN-y a odtlačky |
| `api/_pin.js` | PRIDAŤ | PIN: hash so soľou, zámok po 5 nesprávnych pokusoch na 5 minút |
| `api/_similar.js` | PRIDAŤ | porovnávanie obrázkov (odtlačok) a komentárov v rámci triedy a cvičenia |
| `api/_oral.js` | PRIDAŤ | tri otázky na ústne preskúšanie z vlastnej práce žiaka |
| `api/_prompt.js` | PRIDAŤ | systémový prompt (rubrika doslovne z pôvodnej stránky + bezpečnostné pravidlá) |
| `api/_exercises.js` | PRIDAŤ | zadania a referenčné údaje (už nie sú v prehliadači); cvičenie 1 je označené ako úvod |
| `api/_guard.js` | PRIDAŤ | detekcia pokusov o manipuláciu, počítadlá limitov, anonymný hash IP |
| `index.html` | NOVÝ (nahrádza starý) | viď nižšie |
| `package.json`, `package-lock.json` | NOVÉ (nahrádzajú staré) | pribudla knižnica `jpeg-js` (čisté JavaScript, Vercel ju nainštaluje sám) |
| `api/_db.js` | bez zmeny | len kópia pre testy |
| `test/*.test.mjs` | voliteľné | automatické testy |

`api/config.js` a ostatné súbory sa nemenia. **Nahraj všetko naraz v jednom commite.**

## Čo je nové v `index.html`
- cvičenie 1 je **Úvod**: čo treba urobiť raz (formátovanie karty, párovanie, firmvér) a čo len skontrolovať pred každým nahrávaním (batéria, nastavenie); **neodovzdáva sa a nehodnotí**; v tabuľke učiteľa, priemeroch a CSV sú len cvičenia 2 až 10,
- pole na **osobný PIN** a pri tíme výber „kto odovzdáva“,
- v učiteľskom prehľade: tlačidlo **PIN-y žiakov** (vytvorenie, tlač lístkov, CSV) a **Ústne preskúšanie** (losovanie, 3 otázky s očakávanými odpoveďami, zápis výsledku 🗣✔/🗣✖, tlač),
- značky v tabuľke: 🚩 pokus o ovplyvnenie AI, 🔁 podobné odovzdanie iného žiaka alebo tímu, 🗣 výsledok ústneho preskúšania, ⚠ viac odovzdaní,
- AI komentár ku každému pokusu (rozbaliteľné pokusy),
- žiak vidí poznámku, že spolupráca je v poriadku, ale postup musí vedieť vysvetliť.

## Nasadenie (poradie)
1. Vo Verceli nastav `PIN_SALT` (dlhý náhodný text, v každom projekte rovnaký, neskôr ho nemeň). Voliteľne `AUDIT_SALT`.
2. Nahraj všetko naraz a počkaj na nasadenie.
3. Učiteľ → **PIN-y žiakov** → **Vytvoriť chýbajúce PIN-y** → **Vytlačiť lístky**. Kým žiak PIN nemá, nemôže odovzdať.
4. Staršie odovzdania cvičenia 1 ostávajú v databáze, ale sa už nezobrazujú ani nepočítajú.

## Ako funguje kontrola kopírovania (len upozornenie, známku nemení)
- Pri každom odovzdaní sa vypočíta odtlačok obrázkov (aj po zmenšení či prekomprimovaní) a skratka komentára. Porovná sa s odovzdaniami **iných** žiakov a tímov v tej istej triede a cvičení.
- Upozornenie 🔁 vznikne, keď sa zhodujú aspoň dva obrázky (alebo takmer pixelovo jediný obrázok pri väčšine obrázkov), alebo keď je komentár zo ≥ 50 % rovnaký. Uvidíš meno, s kým sa zhoduje, a v čom (obrázky x/y, komentár z %).
- Môže ísť aj o falošný poplach (rovnaké nastavenia dajú podobné obrázky). Preto je to len upozornenie a pomôže pri ústnom preskúšaní.

## Ústne preskúšanie
Učiteľ vyberie cvičenie, počet žiakov a najvyššiu známku. Server vylosuje žiakov (prednosť majú 🔁 a 🚩, už preskúšaní sa nelosujú) a z ich komentára, zhrnutia hodnotenia a referenčných údajov pripraví tri otázky s očakávanou odpoveďou. Učiteľ zapíše výsledok a prípadne upraví známku ručne.

## Limity
6 odovzdaní na žiaka a cvičenie za 5 minút; 300 požiadaviek na IP za 5 minút (celá trieda je za jednou adresou); 5 nesprávnych PIN-ov = zámok na 5 minút.

## Nastavenia mimo kódu
Anthropic Console: dedikovaný Workspace, mesačný limit, upozornenia na 50 % a 80 %, rate limits.
