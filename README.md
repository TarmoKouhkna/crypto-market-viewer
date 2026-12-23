# Bitcoini ja Ethereumi turuülevaade

Eesti- ja ingliskeelne staatiline leht Bitcoini ja Ethereumi turu seisu ja ennustusturgude hinnaootustega. Ainult lugemiseks. Avalik leht: https://tarmokouhkna.github.io/crypto-market-viewer/, inglise keeles https://tarmokouhkna.github.io/crypto-market-viewer/en/. Ethereum: https://tarmokouhkna.github.io/crypto-market-viewer/eth/

## Kohalik käivitamine
Vaja on Node.js 22 või uuemat; sõltuvusi ei ole.

```bash
node --test
```

```bash
node scripts/collect.mjs data
```

```bash
python3 -m http.server 8000
```

Leht avaneb aadressil http://localhost:8000/. Otse failist avades see ei tööta, sest kasutab ES-mooduleid.

Ühe allika tõrget saab proovida lipuga `--fail=markets` (nimed: `price`, `binance`, `fearGreed`, `marketCap`, `zScore`, `mvrv`, `realizedCap`, `markets`).

## Kuidas see töötab
GitHub Actions kogub andmed iga tunni 13. ja 43. minutil. Ajalugu ja täpsuse logi lähevad harusse `data`, värske `latest.json` Actionsi vahemällu ja lehele. Kui allikas ei vasta, jääb alles viimane hea väärtus koos selle ajaga.

Lehe kirjatüüp Bricolage Grotesque on repos (`assets/fonts/`, SIL Open Font License 1.1). Logo `assets/icon.svg` on kogust [small-n-flat](https://github.com/paomedia/small-n-flat), avalik omand; `assets/icon-eth.svg` on kogust [cryptocurrency-icons](https://github.com/spothq/cryptocurrency-icons), CC0. Hele või tume režiim järgib seadet, kuni lugeja vajutab päises nuppu; valik jääb ainult tema brauserisse.

Keeled ja varad: `index.html`, `eth/`, `en/` ja `en/eth/` on sama ehitusega (varade seaded on failis `lib/assets.js`), skriptide tekstid on kõrvuti kujul `t('eesti', 'english')`.

## Ülesseadmine
1. Settings → General → Default branch: `main`. Ajastatud töö käib ainult vaikeharust.
2. Settings → Pages → Source: **GitHub Actions**. Seni andmed kogutakse, aga lehte ei avaldata.

## Väline käivitaja (kui GitHubi ajastus ei tööta)
Tasuta teenus [cron-job.org](https://cron-job.org/en/) saadab GitHubile iga 30 minuti järel päringu, mis käivitab töövoo „Andmed ja leht“.

1. **Võti.** Ava [eeltäidetud vorm](https://github.com/settings/personal-access-tokens/new?name=Andmete+kogumine&description=cron-job.org+kaivitab+toovoo+collect.yml&expires_in=366&actions=write). Vali Repository access → Only select repositories → `crypto-market-viewer`. Õigus on ainult Actions: Read and write (Metadata: Read lisandub ise). Võtit näidatakse ühe korra.
2. **Töö.** cron-job.org → Create cronjob:
   - URL: `https://api.github.com/repos/TarmoKouhkna/crypto-market-viewer/actions/workflows/collect.yml/dispatches`
   - Ajastus: iga tunni 3. ja 33. minut
   - Meetod: `POST`, sisu: `{"ref":"main"}`
   - Päised: `Authorization: Bearer <võti>`, `Accept: application/vnd.github+json`, `Content-Type: application/json`
   - Teavitus tõrke korral sisse.
3. **Katse.** Test run peab vastama `204`. Actionsi lehele ilmub käivitus märkega `workflow_dispatch`.

Võti on ainult cron-job.org-is, mitte repos. Sellega saab käivitada, peatada ja kustutada selle repo töövookäivitusi ning tühjendada vahemälu, aga mitte muuta koodi. Kahtluse korral kustuta võti GitHubis: Settings → Developer settings → Fine-grained tokens. Võti aegub vormis valitud kuupäeval (vaata vastuse päisest `github-authentication-token-expiration`); siis vastab päring `401` ja vaja on uut. Pärast enam kui 25 järjestikust tõrget lülitab teenus töö ise välja.

Kui GitHubi enda ajastus hakkab tööle, lülita väline töö välja, muidu kogutakse andmeid topelt.

## Andmeallikad (kontrollitud 22.12.2026)
| Andmed | Allikas | Märkused |
|---|---|---|
| Turud ja hinnad | Polymarket Gamma API | Võtmeta |
| BTC hind, küünlad | Binance `data-api.binance.vision`, varuks Kraken | Sama allika järgi lahenevad Polymarketi turud |
| Hirmuindeks | alternative.me | Viide peab olema näidu kõrval |
| Turuväärtus | CoinGecko | Tingimusi ei õnnestunud lugeda |
| 200 päeva keskmine, kõikumine, langus tipust | arvutatud hinnast | Kuni 1000 päevaküünalt, tipp kuuküünaldest |
| Puelli kordaja | BGeometrics | 7 päeva vana, ainult Bitcoin |
| MVRV, Z-Score, realiseeritud väärtus | BGeometrics | 15 päringut päevas; MVRV ja Z-Score 7 päeva vanad, Ethereumil ka realiseeritud väärtus; ajaloo andmefaili avaldamine nõuab litsentsi |

Kalshit ei kasutata: selle arendajaleping ei luba API andmeid koguda ega jagada.

## Piirangud
- Ajastatud töö võib hilineda või vahele jääda.
- GitHub lülitab avalikus repos ajastatud töö välja, kui [60 päeva ei ole olnud tegevust](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows). Kas haru `data` commit'id loevad tegevusena, ei ole kinnitatud. Uuesti sisse saab töö lülitada Actions-lehelt.
- Prognoosid logitakse kord päevas kell 8–12 Eesti aja järgi. Kui kõik selle akna käivitused ebaõnnestuvad, jääb päev vahele.
- Täpsuse logi algab 22.12.2026. Järeldusteks on vaja iga turutüübi kohta vähemalt 30 tähtaega ja viit ajalõiku: lõpphinnal umbes kaks ja pool kuud, puudutusel pool aastat. Mudeli arvutusviisi muutmisel algab mudeli loendus uuesti; varasemad tulemused jäävad lehele eraldi reale.
- Platvormide erinevusi leht ei näita, sest teist võrreldavat platvormi ei ole.
- Andmemaht on hinnanguliselt alla 30 MB aastas (kaks vara).
