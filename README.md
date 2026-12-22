# Bitcoini turuülevaade

Eestikeelne staatiline leht Bitcoini turu seisu ja ennustusturgude hinnaootustega. Ainult lugemiseks. Avalik leht: https://tarmokouhkna.github.io/crypto-market-viewer/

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

Lehe kirjatüüp Bricolage Grotesque on repos (`assets/fonts/`, SIL Open Font License 1.1). Logo `assets/icon.svg` on kogust [small-n-flat](https://github.com/paomedia/small-n-flat), avalik omand. Hele või tume režiim järgib seadet, kuni lugeja vajutab päises nuppu; valik jääb ainult tema brauserisse.

## Ülesseadmine
1. Settings → General → Default branch: `main`. Ajastatud töö käib ainult vaikeharust.
2. Settings → Pages → Source: **GitHub Actions**. Seni andmed kogutakse, aga lehte ei avaldata.

## Andmeallikad (kontrollitud 22.12.2026)
| Andmed | Allikas | Märkused |
|---|---|---|
| Turud ja hinnad | Polymarket Gamma API | Võtmeta |
| BTC hind, küünlad | Binance `data-api.binance.vision`, varuks Kraken | Sama allika järgi lahenevad Polymarketi turud |
| Hirmuindeks | alternative.me | Viide peab olema näidu kõrval |
| Turuväärtus | CoinGecko | Tingimusi ei õnnestunud lugeda |
| MVRV, Z-Score, realiseeritud väärtus | BGeometrics | 15 päringut päevas; MVRV ja Z-Score 7 päeva vanad; ajaloo andmefaili avaldamine nõuab litsentsi |

Kalshit ei kasutata: selle arendajaleping ei luba API andmeid koguda ega jagada.

## Piirangud
- Ajastatud töö võib hilineda või vahele jääda.
- GitHub lülitab avalikus repos ajastatud töö välja, kui [60 päeva ei ole olnud tegevust](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows). Kas haru `data` commit'id loevad tegevusena, ei ole kinnitatud. Uuesti sisse saab töö lülitada Actions-lehelt.
- Prognoosid logitakse kord päevas kell 8–12 Eesti aja järgi. Kui kõik selle akna käivitused ebaõnnestuvad, jääb päev vahele.
- Täpsuse logi algab 22.12.2026. Järeldusteks on vaja vähemalt 30 tähtaega iga turutüübi kohta: sulgemisturgudel umbes kuu, puudutusturgudel (umbes viis tähtaega kuus) pool aastat.
- Platvormide erinevusi leht ei näita, sest teist võrreldavat platvormi ei ole.
- Andmemaht on hinnanguliselt alla 15 MB aastas.
