---
name: Bitcoini turuülevaade
description: Rahulik eestikeelne ülevaade Bitcoini hinnaootustest, nagu ilmateade
colors:
  taevas: "#bfe0fb"
  taevas-dark: "#12264d"
  leht: "#ffffff"
  leht-dark: "#0a1730"
  tint: "#0c2348"
  tint-dark: "#eaf2ff"
  vaikne-tint: "#4a5f80"
  vaikne-tint-dark: "#a5b8d8"
  andmesinine: "#1b56b8"
  andmesinine-dark: "#5b9bf5"
  mahari: "#1b56b8"
  mahari-dark: "#2f66bd"
  lehvik: "#7db6ef"
  lehvik-dark: "#2a4b87"
  paike-kuu: "#ffc42e"
  paike-kuu-dark: "#fff0b8"
  hele-rada: "#cfe3f8"
  vahemik: "#7db6ef"
  vahemik-dark: "#3f6dbb"
  osa-riba: "#f2f8fe"
  osa-riba-dark: "#0e1e3c"
  hele-rada-dark: "#1f3665"
  joon: "#cfdff0"
  joon-dark: "#24375e"
  juhtelemendi-aar: "#6b81a3"
  juhtelemendi-aar-dark: "#7088b5"
  lingisinine: "#1b56b8"
  lingisinine-dark: "#9cc4ff"
  fookus: "#0c2348"
  fookus-dark: "#fff0b8"
  hoiatuse-pind: "#fff1c9"
  hoiatuse-pind-dark: "#3a2f12"
  hoiatuse-aar: "#a86b00"
  hoiatuse-aar-dark: "#fbb315"
  tousu-roheline: "#00695c"
  tousu-roheline-dark: "#6fdcbb"
  languse-punane: "#b3341c"
  languse-punane-dark: "#ff9a85"
typography:
  display:
    fontFamily: "'Bricolage Grotesque', system-ui, sans-serif"
    fontSize: "min(clamp(2.125rem, 6vw, 4.75rem), 11vw)"
    fontWeight: 750
    lineHeight: 1
    letterSpacing: "-0.03em"
  figure:
    fontFamily: "'Bricolage Grotesque', system-ui, sans-serif"
    fontSize: "min(2.75rem, 12vw)"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "'Bricolage Grotesque', system-ui, sans-serif"
    fontSize: "clamp(2rem, 4vw, 2.5rem)"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.025em"
  title:
    fontFamily: "'Bricolage Grotesque', system-ui, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "'Bricolage Grotesque', system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "'Bricolage Grotesque', system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  bar: "6px"
  control: "10px"
  pill: "22px"
spacing:
  sm: "0.5rem"
  md: "0.75rem"
  lg: "1.25rem"
  xl: "2.5rem"
  section: "4.75rem"
---

# Design System: Bitcoini turuülevaade

## Overview
**Creative North Star: "Ilmateade"**

Leht räägib tõenäosustest nii, nagu ilmateade räägib vihmast: rahulikult, arusaadavalt ja ebakindlust varjamata. Kõigepealt vastus ühe lausega, siis vahemik, siis detailid.

Lehe algus on taevas. Viimase 30 päeva hind on mäehari, praegune hind on päike (tumedas režiimis kuu) ja turu ootus hajub sellest edasi lehvikuna. Allpool on leht tasane ja vaikne: suured arvud, palju õhku, kastideta.

**Key Characteristics:**
- Vastus, kas mõni panus tasub, on lehe kõige suurem tekst; hind on kõrval või selle all.
- Taevas ja maastik on ainus pilt ja see on päris graafik, mitte kaunistus. Selle all on alguse, praeguse hetke ja lõpu kuupäev.
- Hele režiim on päev, tume öö. Mõlemad on võrdselt läbi mõeldud.
- Osi eraldab õhk, vahelduv taustariba ja peenike joon, mitte raam ega vari.
- Kitsal ekraanil muutub tabel kaartideks, mitte ei keri külgsuunas.

## Colors
Kõik värvid on `assets/style.css` alguses muutujatena, kaks komplekti: hele ja `data-theme="dark"`. Väärtused on selle faili päises.

- **Taevas:** ainult lehe ülaosa taust. Selle peal on tekst tindi värvi. Ainult ööpäevane hinnamuutus on värvilisel sildil: tõus #39c5bb tumeda, langus #c4383f valge tekstiga, mõlemas režiimis samad. Tekstivärvina ei oleks need toonid taeval piisavalt loetavad.
- **Andmesinine:** mõõdikud, skaala märk ja graafiku joon. **Mäehari** ja **lehvik** on maastiku pinnad.
- **Päike ja kuu:** ainult praegune hind. Sama tähendusega on ta ka turu ootuste ribal. Mujal seda värvi ei kasutata.
- **Tint** ja **vaikne tint:** sinakas tekst, mitte hall.
- **Tõusu roheline** ja **languse punane:** ainult tekst või väike nool valgel või öösinisel taustal. Nulliks ümarduv arv jääb neutraalseks.
- **Hoiatus:** kollane pind ja äär ainult andmete vea või vananemise korral.

### Named Rules
**The Sinine On Andmed Rule.** Sinine täide tähendab alati mõõdetud väärtust.

**The Märk Enne Värvi Rule.** Suund ja tulu on loetavad ka ilma värvita: märk (+ või −) või nool (▲ ▼) on alati olemas.

**The Mudel Jääb Neutraalseks Rule.** Katselise mudeli tulu on alati tindi värvi. Roheline jätaks tõestamata arvust liiga hea mulje.

## Typography
Üks pere: **Bricolage Grotesque** (muutuva raskuse ja optilise suurusega), varuks süsteemi kiri. Failid on repos, välist teenust ei kasutata.

- **Display:** ainult vastus maastiku kohal, laius kuni 15ch.
- **Figure:** hind, turu ootuse mediaan (veidi suurem) ja turu seisu arvud. Alla 56rem laiusel on hind 2rem, et vastus jääks sellest suuremaks.
- **Headline**, **Title:** osade ja alaosade pealkirjad.
- **Body:** rida kuni 66 tähemärki. **Label:** selgitused ja sildid; väikseim tekst on 0.8125rem, välja arvatud Z-Score'i graafiku 12px.

**The Joondatud Arvud Rule.** Arvud on `tabular-nums` ja tabelis paremal.

## Layout
Sisu laius kuni 75rem, taevas ja maastik üle kogu ekraani. Äär 1.25rem, alates 42rem 2.5rem. Osade vahe on 3.25rem, alates 56rem 4.75rem, ja ribal sama palju ka sees. Turu seis, panuste võrdlus ja metoodika on üle ekraani ulatuval väga heledal ribal (tumedas režiimis veidi heledamal), et pikal lehel oleks rütm.

- **Alla 42rem:** kõik ühes veerus.
- **Alates 42rem:** puudutustasemed kahes, filtrid kolmes veerus.
- **Alates 56rem:** ootused ja turu seisu esimene rida kolmes veerus, teine rida (neli näitajat) kahes, alates 72rem neljas veerus, hind vastusest paremal.
- **Alates 64rem:** panuste võrdlus on tabel; kitsamal ekraanil on iga rida kaart.

Leht toimib alates 360 px laiusest ilma külgsuunas kerimiseta. Jaotiste järjekorra määrab omanik.

## Elevation & Depth
Varje ei ole. Sügavuse annab ainult maastik: tumedam mägi heleda taeva ees.

## Motion
Üks liikumine: lehe avamisel avaneb lehvik praegusest hinnast edasi (0,9 s). Andmete uuenemisel see ei kordu ja vähendatud liikumise seadega seda ei ole.

## Shapes
Mõõdikud on ümarate otstega (12px kõrged), juhtelemendid 10px nurkadega, nupud pillikujulised. Katkendjoon tähendab ootust või võrdluspiiri.

## Components
### Landscape
`lib/landscape.js` arvutab kohad protsentides. Praegune hetk on 60% peal. Mõõtkava ei alga nullist, seepärast on 30 päeva madalaim ja kõrgeim hind pildil kirjas; väike kõikumine ei tohi paista mäestikuna (vahemik vähemalt 12% hinnast). Puuduvat osa ei joonistata ja selle asemel on tekst „puudub“. Kogu sisu on ka ekraanilugeja tekstina. Väga suure kirjaga jäävad sildid ära, sest samad arvud on allpool.

### Logo
Bitcoini märk (`assets/icon.svg`, paomedia small-n-flat, avalik omand) on ainult päises nime ees ja brauseri ikoonina. Ethereumi lehel on samas kohas Ethereumi märk (`assets/icon-eth.svg`, cryptocurrency-icons, CC0). Värve ei muudeta. Märk on kaunistav, seega ekraanilugeja seda ei loe.

### Mode Button
Päises paremal, ainult ikoon: kuu või päike näitab, mis režiim tuleb vajutamisel. Nimi on ekraanilugejale ja hiirega osutamisel. Alguses kehtib seadme seade; valik jääb brauserisse. Skriptita on nupp peidus.

### Asset Switch
Pillikujuline lüliti „Bitcoin | Ethereum“ päises, valitud pool on tindi värvi täitega. Need on tavalised lingid eri lehtedele. Alla 42rem laiusel on lüliti omal real. Andmete aeg on alati eraldi real.

### Language Link
Päises režiiminupu ees, teise keele nimega selles keeles („English“, „Eesti keeles“). Tavaline link teisele lehele, lipukesi ei kasutata. Keelt ei vahetata automaatselt.

### Expectations
Kolm veergu, mida eraldab püstjoon: pealkiri, tähtaeg, suur mediaan, vahemiku riba, 80% vahemik, tõus ja langus. Ribal (`lib/ranges.js`) on lehviku tooni 80% vahemik, tindi värvi mediaani kriips ja päike ehk kuu praeguse hinna kohal. Kõigil ribadel on sama mõõtkava, et ebakindluse kasv oleks näha; puuduliku vahemiku korral riba ei ole.

### Scale ja Meter
Skaala: 10px rada ja märk näidu kohal, kriipsud on tsoonide piirid. Mõõdik: täide tõenäosusele. Arv on alati kõrval tekstina.

### Tables
Sorditav tabel ilma raamita, ridu eraldab joon. Kitsal ekraanil kaardid: kohe on näha tulemus, tähtaeg, tõenäosus, kaotus, oodatav tulu (turg) ja järjestuse veerg; ülejäänu avab „Rohkem“.

### Avatavad osad
Mõisted, metoodika, allikad ja kaugemad puudutustasemed. Pealkiri on lingivärviga, ees nooleke, mis avamisel pöördub. Alguses kinni; ainult kaugemad puudutustasemed on laial ekraanil lahti.

### Buttons ja Inputs
Kõrgus vähemalt 2.75rem, nähtav äär. Põhinuppu ei ole, sest leht ei kutsu tegutsema. Fookus on 3px raam.

## Do's and Don'ts
### Do:
- **Do** näita ebakindlust vahemikuna ja kirjuta sama arv ka tekstina.
- **Do** hoia kaotus ja oodatav tulu suure tõenäosuse kõrval nähtaval.
- **Do** anna igale uuele värvile mõlema režiimi väärtus.

### Don't:
- **Don't** kasuta üleminekuvärve, helendust ega muid mündipilte peale logo: leht ei ole krüptoreklaam.
- **Don't** lisa raame ega varje sisu ümber.
- **Don't** näita suunda ega tulu ainult värviga.
- **Don't** lisa taevasse pilvi, tähti ega muud, mis ei ole andmed.
