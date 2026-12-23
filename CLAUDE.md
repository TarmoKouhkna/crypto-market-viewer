# Bitcoini ja Ethereumi turuülevaade

Eesti- ja ingliskeelne staatiline leht (GitHub Pages, alamkaust `/crypto-market-viewer/`, Ethereum `/eth/`, inglise keel `/en/` ja `/en/eth/`). Põhikeel on eesti, põhivara Bitcoin. Ainult lugemiseks: ei panuseid, kontosid ega rahakotte.

Enne sisu või välimuse muutmist loe `PRODUCT.md` (eesmärk, kasutajad, põhimõtted) ja `DESIGN.md` (kujundus „Taevas“). Kui muudatus muudab põhimõtet, uuenda ka vastavat faili.

## Omaniku reeglid
- Ära mõtle välja API välju, tickereid ega tasusid. Kui dokumentatsioon ja päris vastus lähevad lahku, usalda vastust ja ütle kasutajale.
- Repos ega brauserikoodis ei ole ühtegi võtit. Kui võti on vajalik, küsi enne luba ja kasuta GitHub Secretsit.
- Ära kraabi CoinMarketCapi ega Look Into Bitcoini lehti ega hangi tasulist sisu.
- Jaotiste järjekorda muuda ainult omaniku loal.
- „Metoodika ja allikad“ ning „Prognooside täpsus“ on vaikimisi suletud (`details`); link `#log` avab täpsuse osa.
- Impeccable'i oskus (`.claude/skills/impeccable/`) on ilma hook'ide, alamagentide ja `settings.json`-ita; ära neid lisa.

## Arhitektuur
GitHub Actions -> `scripts/collect.mjs` -> JSON (haru `data`) -> Pages -> leht. Brauser ei päri väliseid API-sid.
Vanilla HTML/CSS/JS, ES-moodulid, Node >= 22, npm-sõltuvusi ei ole. Kõik teed on suhtelised.
- `lib/` – puhtad arvutusfunktsioonid, kasutatavad Node'is ja brauseris
- `index.html`, `eth/`, `en/`, `en/eth/`, `assets/` – neli lehte (sama ehitus, seda kontrollib test: teksti muutes muuda kõiki nelja); API tekst ainult `textContent`-ina, CSP ei luba reasiseseid stiile ega skripte
- `assets/theme.js` – hele/tume režiim enne stiile; värvid ainult `style.css` muutujatena (`data-theme`), mitte `prefers-color-scheme`; hinnamuutuse sildi toonid (`--rise`, `--fall`) valis omanik ja need on mõlemas režiimis samad
- `assets/fonts/` – Bricolage Grotesque (OFL); teises failis on ainult š ja ž
- `lib/assets.js` – varade seaded (allikate nimed, väljad, vananemise erandid); leht valib vara `<html data-asset>` järgi
- `lib/lang.js` – keel tuleb `<html lang>` väärtusest; iga nähtav tekst koodis on `t('eesti', 'english')`. Teksti muutes muuda alati mõlemat keelt
- `lib/landscape.js` – päise maastik: 30 päeva hind (`price.history`), praegune hind, turu 80% vahemik
- `lib/ranges.js` – turu ootuste 80% vahemiku ribad ühel mõõtkaval
- `lib/indicators.js` – turu seisu näitajad hinnast: 200 päeva keskmine, kõikumise võrdlus, langus tipust
- `lib/bets.js` – panuste võrdluse read, filtrid ja järjestus
- `lib/consistency.js` – kas seotud turgude hinnad on vastuolus; sellest tuleb lehe peamine vastus
- `lib/accuracy.js` – Brieri skoor ja kalibreerimine, arvutatakse kogumisel (`latest.json` väli `log`)
- `scripts/collect.mjs` – võrk ja failid; puhas osa on `lib/collect.js`
- `tests/`, `tests/fixtures/` – testid ja päris API-vastused (22.12.2026)

## Käsud
- `node --test`
- `node scripts/collect.mjs data` – kogu päris andmed kohalikku kausta, siis `python3 -m http.server`; `--fail=markets,binance` lülitab allika katseks välja

## Andmeallikate otsused
- Turud: ainult Polymarket. Kalshi arendajaleping ei luba andmeid koguda ega jagada; ära lisa ilma kirjaliku loata.
- Hind ja päevahinnad: `data-api.binance.vision` (BTC/USDT ja ETH/USDT, sama allikas lahendab Polymarketi turud), varuks Kraken.
- BGeometrics: tasuta MVRV ja Z-Score on 7 päeva vanad. Ajaloo andmefaili ei tohi avaldada; graafik ainult SVG-pildina (`lib/zscore.js`, tehakse kogumisel); leht paneb selle DOM-i ja värvib ise.
- Ethereumi MVRV, Z-Score ja realiseeritud väärtus on BGeometricsil beetas, arvutatud aadressi keskmisest soetushinnast ja kõik 7 päeva vanad. Piirang 15 päringut päevas: kaks vara võtavad seitse.
- Puelli kordaja on ainult Bitcoini kohta (Ethereumil ei ole kaevandajaid) ja 7 päeva vana. Üks päring kahe vara peale; Ethereumi lehel on kirjas, et see on Bitcoini näit.
- 200 päeva keskmine, hinna kõikumine ja langus tipust arvutatakse hinnaallika küünaldest (`lib/indicators.js`), eraldi allikat ei ole.
- Hirmuindeks on ainult Bitcoini kohta; Ethereumi lehel on see kirjas.
- Vananemise piirid on failis `lib/freshness.js`: 2 h, päevased 48 h, MVRV ja Z-Score 9 päeva.
- Gamma API: üle 50 kirjega lehed nõuavad gzip-päist.

## Andmete hoidmine
- Haru `data`: `history/` ja `log/`, ainult lisamine. Varasemaid ridu ei muudeta kunagi.
- Ethereumil on sama ehitusega alamkaust `eth/`. Varade logisid ei liideta: hinnad liiguvad sageli koos.
- `latest.json` (iga allika viimane hea väärtus) on Actionsi vahemälus, mitte git'is, sest muutub iga kord tervikuna.
- Prognoosid kirjutatakse kord päevas kell 8–12 Eesti aja järgi. Vahele jäänud päeva ei täideta.

## Arvutusreeglid
- Kolm turutüüpi (`close`, `range`, `touch`) hoitakse lahus. Jaotus ainult `close` turgudest.
- Tõenäosus = ostu- ja müügihinna keskmine. Puuduv pool või vahe üle 0,05 = redelist ja logist väljas (`narrow`). Panuste võrdluses on „vähe likviidne“ ka vahe üle poole väiksema poole tõenäosusest (`liquid`); redelis seda piiri ära kasuta, muidu kaovad äärmised tasemed ja 80% vahemik.
- Redel isotoonilise regressiooniga mittekasvavaks, siis interpoleerimine log-hinna ja normaaljaotuse skaalal (sirgjoon tegi lähima vahemiku ~20% liiga laiaks). Redelist väljas = `null`, mitte ekstrapoleerimine.
- Vahemikud viiakse summaga 100% kooskõlla ainult siis, kui kõik on olemas ja müügipakkumisega (`fairRanges`): iga tõenäosus jääb oma pakkumiste vahele. Ära jaga lihtsalt summaga, see näitaks olematut tulu.
- Üksiku panuse tulu turu järgi on definitsiooni järgi alati miinuses. Lehe vastus tuleb seotud turgude võrdlusest (`lib/consistency.js`), piir 0,5%.
- Oodatav tulu = p / ask - 1 - tasu / ask. Tasu määr turu väljast `feeSchedule`; tundmatu tasu = `null`.
- Mudel: lognormaalne, E[S_T] = S_0, volatiilsus on 7, 30 ja 180 päeva keskmiste ruuttootluste segu (`blendedVolatility`); 30 päeva kõikumine on ainult näitaja. `touch` barjääri valemiga.
- Mudelit ei kasutata üle 45 päeva kaugusel tähtaegadel (`MODEL_DAYS`); neid prognoose ka ei logita enne, kui tähtaeg on nii lähedal.
- Osas „Hinnatasemed“ on tähtaegade vahel vähemalt kuu (omaniku soov): kuu turg ja kaugemad „when-will-…-hit“ turud. Nädala turud on ainult panuste võrdluses.
- Puudutusturu aken loetakse iga turu reeglitest: uuesti avatud turg loeb hinda alates enda loomisest. Välja jääb lahendatud turg, mitte tase.
- Täpsuse skoor: rida loeb alles pärast tähtaega (varem laheneks puudutusturg ainult „jah“-iga), `close` ja `touch` eraldi, alla 30 tähtaja või alla 5 ajalõigu (14 või 28 päeva) = liiga vähe. Turu ja mudeli vahe usaldusvahemik ajalõikude järgi.
- Mudeli või logitavate turgude valiku muutmisel suurenda `MODEL_VERSION` (logi väli `v`; puudub = 1). Versioone ei liideta, vanu ridu ei muudeta. Vana mudeli tulemused jäävad lehele eraldi reale „varasem mudel“; turu täpsuses on kõik read, sest see ei sõltu mudelist.
- Ajavööndid IANA nimedega. Puuduvat väärtust ei asendata kunagi oletusega.

## Ligipääsetavus
WCAG 2.2 AA, alates 360 px laiusest ilma külgsuunas kerimiseta, hele ja tume režiim. Suunda ega tulu ei näidata ainult värviga.

## Sõnastus
Eestikeelne tekst olgu loomulik, mitte inglise keelest sõna-sõnalt tõlgitud. Lehel: `close` = „lõpphind“, `touch` = „puudutus“ (osa nimi „Hinnatasemed“), täpsuse logi = „Prognooside täpsus“, „tasub ära“ (mitte „tasub“).
Keelatud: "soovitus", "parim panus", "kindel", "osta", inglise keeles "recommend", "best bet", "guarantee", "buy". Linke panustamislehtedele ega partnerlinke ei lisata. Suure tõenäosuse kõrval on alati kaotus ja oodatav tulu; mudeli tulu juures sõna „katseline“ ja täpsuse logi seis ning seda ei värvita.

## Avaldamine
Repo loomiseks, esimeseks push'iks ja Pages'i sisselülitamiseks küsi kasutajalt luba (kõik kolm on 22.12.2026 antud).
Iga push `main`-i avaldab lehe: tee muudatus tööharus ja küsi iga kord enne luba.
Push'i `main` ja tööharu eraldi käskudega: ühes käsus koos ei käivitanud GitHub `main`-i tööd.
