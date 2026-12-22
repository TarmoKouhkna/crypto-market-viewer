---
name: Bitcoini turuülevaade
description: Rahulik eestikeelne ülevaade Bitcoini hinnaootustest, nagu ilmateade
colors:
  taevasinine: "#257de0"
  taevasinine-dark: "#338ced"
  lingisinine: "#1757ac"
  lingisinine-dark: "#84b9f3"
  hele-rada: "#dbe8f9"
  hele-rada-dark: "#22364d"
  udu: "#f5f6f8"
  udu-dark: "#121416"
  pind: "#ffffff"
  pind-dark: "#1b1d20"
  tint: "#17191c"
  tint-dark: "#eff1f3"
  vaikne-tint: "#5c6169"
  vaikne-tint-dark: "#a3a9b1"
  joon: "#e3e5e8"
  joon-dark: "#33373c"
  juhtelemendi-aar: "#83888f"
  juhtelemendi-aar-dark: "#7d838b"
  hoiatuse-pind: "#fff4d9"
  hoiatuse-pind-dark: "#352b14"
  hoiatuse-aar: "#b87900"
  hoiatuse-aar-dark: "#fbb315"
  tousu-roheline: "#00705f"
  tousu-roheline-dark: "#6fd9b5"
  languse-punane: "#c4391f"
  languse-punane-dark: "#e8705e"
typography:
  display:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "clamp(2.5rem, 11vw, 4rem)"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  figure:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 650
    lineHeight: 1.25
  headline:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.3
  lead:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 400
    lineHeight: 1.5
  title:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.55
  body:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.55
  caption:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.55
rounded:
  bar: "4px"
  control: "6px"
  panel: "10px"
spacing:
  xs: "0.25rem"
  sm: "0.5rem"
  md: "0.75rem"
  lg: "1rem"
  xl: "1.5rem"
  section: "2.5rem"
components:
  panel:
    backgroundColor: "{colors.pind}"
    rounded: "{rounded.panel}"
    padding: "{spacing.lg}"
  button-secondary:
    backgroundColor: "{colors.pind}"
    textColor: "{colors.tint}"
    rounded: "{rounded.control}"
    padding: "4px 20px"
  select:
    backgroundColor: "{colors.pind}"
    textColor: "{colors.tint}"
    rounded: "{rounded.control}"
    padding: "4px 10px"
  alert:
    backgroundColor: "{colors.hoiatuse-pind}"
    textColor: "{colors.tint}"
    padding: "12px 16px"
  meter:
    backgroundColor: "{colors.hele-rada}"
    rounded: "{rounded.bar}"
    height: "8px"
---

# Design System: Bitcoini turuülevaade

## Overview
**Creative North Star: "Ilmateade"**

Leht räägib tõenäosustest nii, nagu ilmateade räägib vihmast: rahulikult, arusaadavalt ja ebakindlust varjamata. Kõigepealt vastus ühe lausega, siis vahemik, siis detailid neile, kes tahavad süveneda.

Välimus on tasane ja hele, tumedas režiimis tasane ja tume. Halltoonid kannavad teksti ja struktuuri, sinine andmeid ning roheline ja punane suunda. Miski ei liigu, helenda ega kiirusta takka.

Leht ei tohi välja näha nagu krüptoreklaam: ei üleminekuvärve, helendust ega mündipilte.

**Key Characteristics:**
- Suur hind ja vastus, kas mõni panus tasub, on esimene asi, mida nähakse.
- Sinine andmetele, roheline ja punane ainult suunale, kõik muu neutraalne.
- Varjudeta pinnad, mida eraldab peenike joon.
- Arvud võrdse laiusega, tabelis paremale joondatud.
- Kitsal ekraanil muutub tabel kaartideks, mitte ei keri külgsuunas.

## Colors
Neutraalne hallskaala sinise, vaoshoitud rohelise ja punase ning hoiatuskollasega; igal värvil on eraldi tumeda režiimi väärtus (`-dark`).

### Primary
- **Taevasinine** (#257de0, tume #338ced): andmemärgid (vahemik, mediaan, mõõdik, graafiku joon) ja fookuse raam. Ei ole tekstivärv.
- **Lingisinine** (#1757ac, tume #84b9f3): ainult lingid tekstis.
- **Hele rada** (#dbe8f9, tume #22364d): mõõdiku täitmata osa.

### Secondary
- **Tõusu roheline** (#00705f, tume #6fd9b5) ja **languse punane** (#c4391f, tume #e8705e): hinnamuutus, tõusu ja languse tõenäosus ning oodatav tulu turu järgi. Ainult tekst või väike nool, mitte pind. Toonid on valitud nii, et need eristuvad ka punarohelise värvipimeduse korral. Nulliks ümarduv arv jääb neutraalseks.

### Neutral
- **Udu** (#f5f6f8, tume #121416): lehe taust.
- **Pind** (#ffffff, tume #1b1d20): paneelid, tabel ja juhtelemendid.
- **Tint** (#17191c, tume #eff1f3): põhitekst, arvud ja praeguse hinna katkendjoon.
- **Vaikne tint** (#5c6169, tume #a3a9b1): sildid, selgitused ja ajad.
- **Joon** (#e3e5e8, tume #33373c): paneeli äär ja ridade vahe. Ainult kaunistav eraldaja.
- **Juhtelemendi äär** (#83888f, tume #7d838b): valikute ja nuppude äär, mis peab olema nähtav.
- **Hoiatuse pind** (#fff4d9, tume #352b14) ja **hoiatuse äär** (#b87900, tume #fbb315): vananenud või puuduvate andmete teade.

### Named Rules
**The Sinine On Andmed Rule.** Sinine täide tähendab alati mõõdetud väärtust. Kaunistuseks seda ei kasutata.

**The Märk Enne Värvi Rule.** Suund ja tulu on loetavad ka ilma värvita: märk (+ või −) või nool (▲ ▼) on alati olemas.

**The Mudel Jääb Neutraalseks Rule.** Katselise mudeli tulu on alati tindi värvi. Roheline jätaks tõestamata arvust liiga hea mulje.

## Typography
**Display / Body / Label Fonts:** süsteemi kirjatüüp (`system-ui`, varuks `-apple-system`, `Segoe UI`, `Roboto`). Üks pere kõigele; hierarhia tuleb suurusest ja raskusest. Välist kirjatüüpi ei laadita, sest CSP seda ei luba.

### Hierarchy
- **Display** (700, clamp(2.5rem, 11vw, 4rem), 1.1, −0.02em): ainult praegune hind.
- **Figure** (650, 1.75rem, 1.25): turu seisu põhiarvud.
- **Headline** (700, 1.375rem, 1.3): lehe osade pealkirjad.
- **Lead** (1.1875rem, 1.5): kokkuvõtte põhivastus, kas mõni panus tasub (700), ja link võrdluseni.
- **Title** (700, 1rem): paneeli ja alaosa pealkiri; neljas tase on 0.9375rem.
- **Body** (400, 1rem, 1.55): tekst, rida kuni 68 tähemärki.
- **Label** (400, 0.875rem): väljade ja arvude sildid, tabeli tekst laial ekraanil. Selgitustekst on veidi suurem (0.9375rem).
- **Caption** (400, 0.8125rem): tabeli lisarida ja telje arvud. Väiksemat teksti ei ole, välja arvatud Z-Score'i pildi 12px.

### Named Rules
**The Joondatud Arvud Rule.** Võrreldavad arvud on `tabular-nums` ja tabelis paremal.

## Layout
Üks veerg, kuni 70rem lai, ääred 1rem. Osade vahe on 2.5rem, paneelide vahe 0.75rem, paneeli sisemus 1rem.

- **Alla 42rem:** kõik ühes veerus.
- **Alates 42rem:** ootuste rida, puudutustasemed ja mõõdikud kahes, filtrid kolmes veerus.
- **Alates 64rem:** panuste võrdlus on tabel; kitsamal ekraanil on iga rida kaart.

Leht toimib alates 360 px laiusest ilma külgsuunas kerimiseta.

## Elevation & Depth
Varje ei ole. Sügavus tuleb kahest toonist: pind on udust heledam ja seda piirab 1px joon. Tumedas režiimis kehtib sama järjekord.

### Named Rules
**The Tasane Pind Rule.** Ükski element ei hõlju. Kui midagi on vaja esile tuua, aitab suurus, raskus või koht.

## Shapes
Nurgad on kergelt ümarad: paneel 10px, juhtelement 6px, mõõdik ja vahemikuriba 4px. Mediaan on täpp (14px) pinnavärvi rõngaga. Katkendjoon (1.5px) tähendab võrdlust, näiteks praegust hinda. Paksem vasak äär (4px) tähistab märkust või hoiatust.

## Components
### Panel
Vaikne konteiner: pinnavärv, 1px joon, 10px nurgad, 1rem sisemus. Read selle sees eraldab ülemine joon. Paneeli paneeli sisse ei panda.

### Buttons
Üks teisene nupp („Näita rohkem“): pinnavärv, nähtav äär, 6px nurgad, kõrgus vähemalt 2.75rem. Hõljumisel ja vajutamisel oma stiili praegu ei ole. Tabeli päise nupud on teksti moodi ja saavad hõljumisel allajoone; järjestuse suunda näitab nool. Põhinuppu ei ole, sest leht ei kutsu tegutsema.

### Inputs
Brauseri enda valikumenüü ja märkeruut, silt kohal. Kõrgus vähemalt 2.75rem, märkeruut 1.25rem sinise täitega. Fookus: 3px sinine raam 2px vahega.

### Expectation Range
Lehe tunnusmärk, nagu ilmateate temperatuurivahemik: 8px sinine riba (45% läbipaistvus) on 80% vahemik, täpp mediaan ja katkendjoon praegune hind. Kõik tähtajad on samal teljel ning arvud on alati ka tekstina.

### Meter
8px rada ja sinine täide tõenäosusele või indeksile. Arv on alati kõrval; mõõdik ise on ekraanilugeja eest peidetud.

### Tables
Panuste võrdlus on sorditav tabel (0.875rem) või kitsal ekraanil kaardid. Kaardil on kohe näha tulemus, tähtaeg, tõenäosus, kaotus, oodatav tulu (turg) ja järjestuse veerg; ülejäänu avab nupp „Rohkem“. Kaardi tekst on vasakul. Täpsuse logi tabelid on raamita, ridu eraldab joon, laius kuni 34rem.

### Terms
Avatav selgitus („Mida need sõnad tähendavad?“) filtrite ees, vaikimisi kinni. Pealkiri on lingivärviga, mõiste 600, seletus tavaline tekst kuni 68ch.

### Methodology
Teemad on avatavad osad: kitsal ekraanil kinni, laial ja ilma skriptita lahti. Allikad on alati nähtaval.

### Section Links
Teate all on üks murduv rida tekstilinke jaotisteni, samas järjekorras kui leht. Lingi puuteala on vähemalt 44 px kõrge. Riba ei ole kleepuv ega raamitud.

### Touch Levels
Igas suunas kolm hinnale lähimat taset; kaugemad on avatavas osas, mis on kitsal ekraanil kinni ja laial lahti.

### Notices
- **Hoiatus:** kollane pind ja 4px äär lehe ülaosas, ainult andmete vea või vananemise korral.
- **Märge allika juures:** väike tekst märgiga ⚠.
- **Selgitus:** 4px hall vasak äär ilma pinnata.
- **Püsiteade:** peenike joon üleval ja all, tavaline tekst.

### Navigation
Puudub: üks leht, ainult pealkirjad.

## Do's and Don'ts
### Do:
- **Do** näita ebakindlust vahemikuna ja kirjuta sama arv ka tekstina.
- **Do** hoia kaotus ja oodatav tulu suure tõenäosuse kõrval nähtaval.
- **Do** kasuta sinist (#257de0 / #338ced) ainult andmetele ja fookusele.
- **Do** anna igale uuele värvile ka tumeda režiimi väärtus.
- **Do** hoia puudutatavad juhtelemendid vähemalt 2.75rem kõrged.

### Don't:
- **Don't** kasuta üleminekuvärve, helendust ega mündipilte: leht ei ole krüptoreklaam.
- **Don't** lisa varje; eraldajaks on toon ja 1px joon.
- **Don't** näita suunda ega tulu ainult värviga.
- **Don't** kasuta halli joont (#e3e5e8) juhtelemendi äärena, see on liiga nõrk.
- **Don't** näita võrreldavaid arve ebavõrdse laiusega numbritega.
