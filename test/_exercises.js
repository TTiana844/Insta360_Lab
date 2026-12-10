// api/_exercises.js — zadania a referenčné údaje cvičení. Žijú LEN na serveri (prehliadač ich pre hodnotenie nepotrebuje).
// Vygenerované z pôvodného index.html; pri zmene zadania uprav tento súbor.
export const EXERCISES = {
 "1": {
  "intro": true,
  "id": 1,
  "title": "Prvé zoznámenie s kamerou a príprava na nahrávanie",
  "goal": "Priprav kameru na prvé samostatné nahrávanie — od vybalenia až po testovací záber.",
  "goalTeam": "Pripravte kameru na prvé spoločné nahrávanie — od vybalenia až po testovací záber — a rozdeľte si pritom úlohy.",
  "team": true,
  "roles": [
   "Technik kamery",
   "Operátor aplikácie",
   "Kameraman"
  ],
  "plan": [
   {
    "r": "Technik kamery",
    "t": "nabije batériu, naformátuje microSD kartu priamo v kamere a skontroluje firmvér"
   },
   {
    "r": "Operátor aplikácie",
    "t": "spáruje kameru s aplikáciou Insta360 a nastaví 5.7K @ 30 fps"
   },
   {
    "r": "Kameraman",
    "t": "nahrá testovací záber (min. 10 s) s kamerou na neviditeľnej tyči"
   }
  ],
  "checklist": [
   "Kamera nabitá na min. 80 %",
   "microSD karta naformátovaná priamo v kamere (Settings → SD Card → Format)",
   "Aplikácia Insta360 spárovaná s kamerou",
   "Firmvér skontrolovaný, prípadne aktualizovaný",
   "Nahratý testovací záber v dĺžke aspoň 10 s (5.7K @ 30 fps)"
  ],
  "ref": "Batéria aspoň 80 % (nabíjanie cez USB-C). microSD štandardu UHS-I V30/U3, formátovanie v kamere cez Settings → SD Card → Format. Párovanie cez Bluetooth s aplikáciou Insta360 (potvrdenie na displeji kamery). Kontrola a aktualizácia firmvéru v aplikácii. Testovací záznam: 5.7K @ 30 fps, aspoň 10 s, kamera na neviditeľnej tyči."
 },
 "2": {
  "id": 2,
  "title": "Princípy nakrúcania a kompozícia v 360° priestore",
  "goal": "Zvládni manipuláciu s kamerou, správne použi neviditeľnú tyč (Invisible Selfie Stick) a dodrž odstup od línie švu (Stitching Line).",
  "goalTeam": "Zvládnite spoločne manipuláciu s kamerou, správne použite neviditeľnú tyč (Invisible Selfie Stick) a dodržte odstup od línie švu (Stitching Line).",
  "team": true,
  "roles": [
   "Kameraman",
   "Režisér",
   "Asistent / DIT"
  ],
  "plan": [
   {
    "r": "Kameraman",
    "t": "vedie kameru na neviditeľnej tyči a dodržiava odstup od línie švu (Stitching Line)"
   },
   {
    "r": "Režisér",
    "t": "navrhne trasu a kompozíciu záberu a cez živý náhľad kontroluje odstup od objektov (viac ako 50 cm)"
   },
   {
    "r": "Asistent / DIT",
    "t": "namontuje tyč v osi kamery, manuálne nastaví vyváženie bielej (5600 K) a skontroluje šošovky"
   }
  ],
  "checklist": [
   "Tyč namontovaná presne v osi kamery (1/4\" závit)",
   "Dodržaný odstup od blízkych objektov (viac ako 50 cm)",
   "Vyváženie bielej nastavené manuálne (WB 5600K)",
   "Nahraný dynamický 360° záber bez prstov v šošovkách"
  ],
  "ref": "Tyč sa skrutkuje do 1/4\" závitu na spodku kamery a musí byť v osi tela kamery (vychádza zo slepého uhla medzi objektívmi). Odstup od objektov aspoň 50 cm kvôli línii švu. Svetlo zboku, Auto Exposure s uzamknutým vyvážením bielej (WB 5600K). Dynamický záber: prechod okolo objektu s tyčou nad hlavou (Drone-like shot), bez prstov v šošovkách."
 },
 "3": {
  "id": 3,
  "title": "Import, Stitching a stabilizácia v Insta360 Studio",
  "goal": "Spracuj raw súbory .INSV na počítači, skalibruj spájanie švov a aplikuj gyroskopickú stabilizáciu.",
  "goalTeam": "Spracujte spoločne raw súbory .INSV na počítači, skalibrujte spájanie švov a aplikujte gyroskopickú stabilizáciu.",
  "team": true,
  "roles": [
   "DIT / import",
   "Operátor zošitia",
   "Kontrola kvality"
  ],
  "plan": [
   {
    "r": "DIT / import",
    "t": "skopíruje a zálohuje súbory .INSV a načíta ich dvojicu do Insta360 Studio"
   },
   {
    "r": "Operátor zošitia",
    "t": "nastaví Optical Stitching a zarovná spoj objektívov bez duchov"
   },
   {
    "r": "Kontrola kvality",
    "t": "zapne FlowState Stabilization a Horizon Lock, odstráni tyč a skontroluje výsledok na celom zábere"
   }
  ],
  "checklist": [
   "Dvojica súborov .INSV načítaná v Insta360 Studio",
   "FlowState Stabilization a Horizon Lock sú aktívne",
   "Spoj dvoch objektívov je zarovnaný bez duchov (Optical Stitching)",
   "Neviditeľná tyč je zo záberu odstránená (Invisible Selfie Stick Optimization)"
  ],
  "ref": "Import dvojice súborov .INSV (…_00_… a …_10_…) do panela médií v Insta360 Studio. V paneli Media Properties zapnúť FlowState Stabilization a Direction Lock / Horizon Lock. V záložke Stitching zvoliť Optical Stitching; pri viditeľnom skoku použiť Chromatic Calibration alebo Stitching Auto-Calibration. Invisible Selfie Stick Optimization odstráni tyč zo záberu."
 },
 "4": {
  "id": 4,
  "title": "Reframe a animácia pohľadov v Insta360 Studio",
  "goal": "Vytvor dynamické 2D video zo 360° záberu pomocou kľúčových snímok (keyframes) a AI nástrojov.",
  "goalTeam": "Vytvorte spoločne dynamické 2D video zo 360° záberu pomocou kľúčových snímok (keyframes) a AI nástrojov.",
  "team": true,
  "roles": [
   "Strihač / reframe",
   "Režisér pohľadu",
   "Operátor AI sledovania"
  ],
  "plan": [
   {
    "r": "Strihač / reframe",
    "t": "vytvorí kľúčové snímky (keyframes): Tiny Planet na 00:00 a prechod na širokouhlý pohľad na 00:05"
   },
   {
    "r": "Režisér pohľadu",
    "t": "navrhne, kam sa má pohľad v čase pozerať, a kontroluje plynulosť pohybu"
   },
   {
    "r": "Operátor AI sledovania",
    "t": "nastaví Deep Track a interpoláciu pohybu Ease In / Out"
   }
  ],
  "checklist": [
   "Vytvorený úvodný pohľad Tiny Planet (keyframe na 00:00)",
   "Plynulý prechod na širokouhlý pohľad (keyframe na 00:05, FOV Linear)",
   "Aplikované AI sledovanie Deep Track",
   "Interpolácia pohybu kamery nastavená na Ease In/Out"
  ],
  "ref": "Prvý keyframe na 00:00 s pohľadom Tiny Planet (tlačidlo + Keyframe). Druhý keyframe na 00:05 s detailom aktéra a FOV Linear. Deep Track 2.0 (pravý klik na objekt v náhľade) sleduje aktéra automaticky. Interpolácia medzi keyframes: Ease In/Out."
 },
 "5": {
  "id": 5,
  "title": "Export a voľba kodekov z Insta360 Studio",
  "goal": "Vyexportuj prekomponované 2D video v najvyššej kvalite pre ďalšie spracovanie v strihovom programe.",
  "goalTeam": "Vyexportujte spoločne prekomponované 2D video v najvyššej kvalite pre ďalšie spracovanie v strihovom programe.",
  "team": true,
  "roles": [
   "Exportný technik",
   "Kontrola formátov",
   "Správca súborov / DIT"
  ],
  "plan": [
   {
    "r": "Exportný technik",
    "t": "nastaví Reframed Video, rozlíšenie a kodek (ProRes 422 alebo H.265, Super High) a spustí export"
   },
   {
    "r": "Kontrola formátov",
    "t": "overí pomer strán (16:9 alebo 9:16), rozlíšenie a bitrate hotového súboru"
   },
   {
    "r": "Správca súborov / DIT",
    "t": "uloží súbor do pracovného priečinka, pomenuje ho a zálohuje"
   }
  ],
  "checklist": [
   "Zvolený typ exportu Reframed Video a správny pomer strán (16:9 alebo 9:16)",
   "Rozlíšenie nastavené na 4K UHD (3840 × 2160), pri 9:16 na 1080 × 1920",
   "Kodek ProRes 422 alebo H.265 s vysokým bitrate (Super High, min. 80–100 Mbps)",
   "Export úspešne dokončený a súbor uložený v pracovnom priečinku"
  ],
  "ref": "Export: žlté tlačidlo Export → typ Reframed Video. Rozlíšenie 3840 × 2160 (16:9) alebo 1080 × 1920 (9:16). Frame Rate podľa zdroja (napr. 30/60 fps). Encoding ProRes 422 (priama práca v Premiere Pro) alebo H.265 pri nedostatku miesta. Bitrate Super High (min. 80–100 Mbps). Potvrdenie tlačidlom Start Export."
 },
 "6": {
  "id": 6,
  "title": "Import a nastavenie VR sekvencie v Adobe Premiere Pro",
  "goal": "Priprav projekt v Premiere Pro na prácu so 360° videom pomocou oficiálneho zásuvného modulu (plug-inu).",
  "goalTeam": "Pripravte spoločne projekt v Premiere Pro na prácu so 360° videom pomocou oficiálneho zásuvného modulu (plug-inu).",
  "team": true,
  "roles": [
   "Strihač",
   "Operátor plug-inu",
   "Správca projektu / DIT"
  ],
  "plan": [
   {
    "r": "Strihač",
    "t": "vytvorí projekt a sekvenciu (1920 × 1080 alebo 3840 × 2160, 30 fps, Square Pixels)"
   },
   {
    "r": "Operátor plug-inu",
    "t": "aplikuje GoPro FX Reframe / Insta360 Reframe a nastaví projekciu (Equirectangular → Rectilinear)"
   },
   {
    "r": "Správca projektu / DIT",
    "t": "importuje súbory, drží štruktúru priečinkov a kontroluje plynulosť náhľadu v Program Monitore"
   }
  ],
  "checklist": [
   "Sekvencia 1920 × 1080 alebo 3840 × 2160, 30 fps, Square Pixels",
   "Zásuvný modul GoPro FX Reframe / Insta360 Reframe aplikovaný na klip",
   "Projekcia nastavená: Input Equirectangular, Output Rectilinear",
   "Náhľad v Program Monitore funguje plynulo"
  ],
  "ref": "Nový projekt v Premiere Pro, import vyexportovaných videí alebo ekvirektangulárnych ProRes súborov. Sekvencia 1920 × 1080 (alebo 3840 × 2160), 30 fps, Square Pixels. Efekt GoPro FX Reframe (alebo Insta360 Reframe) na klipe. V Effect Controls: Input Equirectangular, Output Rectilinear. Program Monitor v režime VR Video Display."
 },
 "7": {
  "id": 7,
  "title": "Pokročilý reframe, kľúčovanie a prechody v Premiere Pro",
  "goal": "Vytvor komplexnú kamerovú animáciu pomocou keyframes v Effect Controls a prechod Whip Pan.",
  "goalTeam": "Vytvorte spoločne komplexnú kamerovú animáciu pomocou keyframes v Effect Controls a prechod Whip Pan.",
  "team": true,
  "roles": [
   "Animátor kamery",
   "Strihač prechodov",
   "Režisér"
  ],
  "plan": [
   {
    "r": "Animátor kamery",
    "t": "animuje parametre Yaw a Pitch pomocou keyframes a nastaví Ease In / Ease Out"
   },
   {
    "r": "Strihač prechodov",
    "t": "vytvorí prechod Whip Pan medzi dvoma klipmi a zapne Motion Blur"
   },
   {
    "r": "Režisér",
    "t": "navrhne pohyb kamery a rytmus strihu a kontroluje výsledok"
   }
  ],
  "checklist": [
   "Animácia parametrov Yaw a Pitch pomocou keyframes",
   "Aplikovaná vyhladená interpolácia (Ease In / Ease Out)",
   "Zapnuté rozostrenie pohybu (Motion Blur)",
   "Vytvorený plynulý prechod Whip Pan medzi dvoma klipmi"
  ],
  "ref": "Zapnúť stopky (keyframes) pri Yaw a Pitch na začiatku klipu. Po 2 s zmeniť Yaw o +180° (vznikne druhý keyframe). Temporal Interpolation → Ease In / Ease Out (pravý klik na keyframes). Whip Pan: na strihu medzi klipmi rýchla rotácia Yaw (+360°) so zapnutým Motion Blur."
 },
 "8": {
  "id": 8,
  "title": "Farebné korekcie (Lumetri Color) a práca so zvukom",
  "goal": "Vyrovnaj farebný profil, zosúlaď expozíciu a vyčisti zvukovú stopu 360° videa.",
  "goalTeam": "Vyrovnajte spoločne farebný profil, zosúlaďte expozíciu a vyčistite zvukovú stopu 360° videa.",
  "team": true,
  "roles": [
   "Kolorista",
   "Zvukový technik",
   "Kontrola kvality"
  ],
  "plan": [
   {
    "r": "Kolorista",
    "t": "prevedie LOG profil na Rec.709 (Input LUT) a vyrovná expozíciu v Lumetri Color"
   },
   {
    "r": "Zvukový technik",
    "t": "vyčistí zvuk (Essential Sound → Dialogue → Reduce Noise) a normalizuje ho na −23 LUFS"
   },
   {
    "r": "Kontrola kvality",
    "t": "porovná obraz pred a po úprave a skontroluje hlasitosť a synchronizáciu zvuku"
   }
  ],
  "checklist": [
   "LOG profil prevedený na Rec.709 (Input LUT, napr. Insta360_LOG_to_Rec709)",
   "Vyrovnaná expozícia, stiahnuté svetlá a vytiahnuté detaily zo tieňov",
   "Zvuková stopa vyčistená od šumu (Essential Sound → Dialogue → Reduce Noise)",
   "Zvuk normalizovaný na −23 LUFS"
  ],
  "ref": "Lumetri Color → Basic Correction → Input LUT (napr. Insta360_LOG_to_Rec709). Úprava Exposure, Highlights (stiahnutie preexponovanej oblohy) a Shadows. V záložke Creative mierne zostrenie (Sharpen 15–20). Essential Sound: typ stopy Dialogue, Reduce Noise, normalizácia hlasitosti na −23 LUFS."
 },
 "9": {
  "id": 9,
  "title": "Tímový projekt – akčné / naratívne video",
  "goal": "V 3-člennom tíme vytvorte kompletný akčný alebo naratívny záber s rozdelením produkčných úloh a spracujte z neho dve reframe verzie.",
  "team": true,
  "roles": [
   "Režisér",
   "Kameraman",
   "Strihač / DIT"
  ],
  "plan": [
   {
    "r": "Režisér",
    "t": "pripraví scenár, režíruje a cez živý náhľad kontroluje kompozíciu"
   },
   {
    "r": "Kameraman",
    "t": "vedie kameru na tyči a dodržiava odstupy od švu"
   },
   {
    "r": "Strihač / DIT",
    "t": "spravuje súbory, importuje materiál, robí reframe a montáž"
   }
  ],
  "checklist": [
   "Úlohy v tíme rozdelené a zadokumentované (Režisér, Kameraman, Strihač / DIT)",
   "Nakrútený 360° záznam podľa scenára (jeden súvislý záber)",
   "Z jedného záberu vytvorené 2 odlišné 2D reframe verzie",
   "Odovzdaná tímová správa o realizácii"
  ],
  "ownTeamItem": true,
  "ref": "Tím troch: Režisér (scenár, réžia, kontrola kompozície cez živý náhľad), Kameraman (kamera na tyči, odstupy), Strihač / DIT (správa súborov, import, reframe, montáž). Jeden súvislý 360° záber s akciou (napr. prenasledovanie). Z jedného originálneho súboru dve odlišné reframe verzie (napr. fokus na prenasledovateľa, fokus na unikajúceho). Tímová správa o realizácii."
 },
 "10": {
  "id": 10,
  "title": "Finálny export, publikovanie a vyhodnotenie s AI protokolom",
  "goal": "Vyexportuj finálne dielo, doplň protokol a odovzdaj ho na AI hodnotenie (0–100 bodov, známka 1–5).",
  "goalTeam": "Vyexportujte spoločne finálne dielo, doplňte protokol a odovzdajte ho na AI hodnotenie (0–100 bodov, známka 1–5).",
  "team": true,
  "roles": [
   "Exportný technik",
   "Autor protokolu",
   "Správca odovzdania"
  ],
  "plan": [
   {
    "r": "Exportný technik",
    "t": "vyexportuje finálne dielo z Premiere Pro (H.264 / MP4, AAC 320 kbps, 48 kHz)"
   },
   {
    "r": "Autor protokolu",
    "t": "napíše protokol s technickými parametrami záberu (FPS, rozlíšenie, profil)"
   },
   {
    "r": "Správca odovzdania",
    "t": "priloží screenshoty z Insta360 Studio a Premiere Pro a vloží odkaz na súbory na Google Drive"
   }
  ],
  "checklist": [
   "Finálny export z Premiere Pro: H.264 / MP4, Match Source – High bitrate (30–50 Mbps)",
   "Zvuk exportovaný ako AAC, 320 kbps, 48 kHz",
   "Protokol (komentár) obsahuje technické parametre záberu: FPS, rozlíšenie, profil",
   "Priložené snímky obrazovky z Insta360 Studio a Premiere Pro",
   "Priložený odkaz na vyexportované video na Google Drive"
  ],
  "ref": "Master Export v Premiere Pro: formát H.264 / MP4, preset Match Source – High bitrate (4K alebo 1080p, bitrate cieľ 30–50 Mbps), audio AAC 320 kbps 48 kHz. Protokol: technické parametre záberu (FPS, rozlíšenie, profil), snímky obrazovky z Insta360 Studio a Premiere Pro, odkaz na vyexportované video."
 }
};
export const TEAM_CK = "Úlohy v tíme rozdelené podľa rolí a v komentári je uvedené, kto čo urobil";
