# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Põhikasutaja on lehe omanik, lisaks väike ring eestikeelseid tuttavaid. Nad on Bitcoinist huvitatud, kuid ennustusturgude mõisted (tõenäosus, tasu, likviidsus, puudutusturg) vajavad lühikest selgitust.

Lehte vaadatakse võrdselt kahes olukorras: kiire pilk telefonis ja rahulik süvenemine arvutis.

## Product Purpose
Leht vastab ennekõike küsimusele, kas mõni Bitcoini või Ethereumi ennustusturu panus tasub pärast tasusid. Kummalgi varal on oma leht, sama ehituse ja samade reeglitega. Hinnaootused, turu seis ja täpsuse logi annavad sellele tausta.

Leht õnnestub, kui vastus on selge umbes poole minutiga, ka siis, kui vastus on „praegu mitte ükski“, ja kui lugeja mõistab, kui palju seda vastust usaldada saab.

## Positioning
Suure tõenäosuse kõrval on alati näha võimalik kaotus ja oodatav tulu pärast tasusid. Turu ja katselise mudeli prognoosid salvestatakse iga päev enne tulemust ning nende täpsust mõõdetakse avalikult.

## Operating Context
- Avalik staatiline leht GitHub Pagesis. Andmed kogutakse kaks korda tunnis, brauser väliseid API-sid ei kasuta.
- Kõik ajad on Eesti aja järgi, arvud ja kuupäevad lehe keele vormingus. Ingliskeelsel lehel on kirjas, et aeg on Eesti oma.
- Panustamine ise toimub mujal; leht sinna ei suuna.

## Capabilities and Constraints
- Ainult lugemiseks: ei panuseid, kontosid ega rahakotte. Linke panustamislehtedele ega partnerlinke ei lisata.
- Kolm turutüüpi (sulgemine, vahemik, puudutus) hoitakse alati lahus.
- Puuduvat väärtust ei asendata oletusega: kirjas on „puudub“. Vananenud andmetel on hoiatus.
- Ainus turuallikas on Polymarket. Platvormide võrdlust ei ole.
- Vanilla HTML, CSS ja JavaScript ilma sõltuvuste ja ehitussammuta. CSP ei luba väliseid ega reasiseseid skripte ja stiile.
- Z-Score'i graafik on litsentsi tõttu valmis pilt, ilma täpsete väärtusteta.
- Tehnilised ja arvutusreeglid: `CLAUDE.md`.

Panuste võrdlus on lehel viies osa, sest järjestus tuleb algsest kirjeldusest ja seda muudetakse ainult omaniku loal. Seepärast on lühike vastus ja link ka kokkuvõttes.

## Brand Commitments
- Nimi: Bitcoini turuülevaade, Ethereumi lehel Ethereumi turuülevaade. Keel: eesti, lisaks inglise (`/en/`, nimi Bitcoin market overview). Sisu on mõlemas sama.
- Rahulik ja asjalik toon, hele ja tume režiim.
- Keelatud sõnad: „soovitus“, „parim panus“, „kindel“, „osta“. Kasutusel on „kõige tõenäolisem tulemus“ ja „kontrollimist väärt erinevus“ (inglise keeles „a difference worth checking“).
- Mudeli kõrval on alati sõna „katseline“ ja täpsuse logi seis; mudeli tulu ei värvita.
- Nähtav märkus, et leht ei ole investeerimisnõu, ja EMTA märkus Polymarketi kohta.

## Evidence on Hand
- Päris andmed: `latest.json` avalikul lehel, ajalugu ja logi harus `data`, API näidised kaustas `tests/fixtures/`.
- Täpsuse logi algas 22.12.2026 (Bitcoin); Ethereumil on eraldi logi, mis algab hiljem. Mudeli ega turu täpsuse kohta ei ole veel ühtegi järeldust ja seda ei tohi väita.
- Kasutajate tagasisidet ega kasutusstatistikat ei ole.

## Product Principles
1. Vastus enne, tabel pärast.
2. Kaotus ja kulu on sama nähtavad kui võimalik võit.
3. „Ei tea“ ja „mitte ükski“ on täisväärtuslikud vastused.
4. Positiivne tulu mudeli järgi ei ole tõend eelisest.
5. Telefon ja arvuti on võrdsed.

## Accessibility & Inclusion
WCAG 2.2 AA, alates 360 px laiusest. Tõusu ja langust ei eristata ainult värviga.
