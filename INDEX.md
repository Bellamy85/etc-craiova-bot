# ETC Craiova — Index proiect și găzduire comună

**Versiune:** 1.3.0  
**Aplicație FadeHost:** ETC Craiova — Node.js Starter  
**Repository:** `Bellamy85/etc-craiova-bot`  
**Ramură activă pentru integrare:** `feature/etc-shared-hosting-architect-2026-12-23`

## Scop
ETC Craiova este procesul principal și coordonatorul comunității Evermore Tattoo Craiova. Aplicația găzduiește procese Discord separate pentru boții configurați, fiecare cu identitatea și tokenul propriu.

## Boți găzduiți
- **ETC Craiova** — procesul principal; răspunde în comunitate, gestionează conversația AI și aplică prima etapă de moderare a limbajului.
- **ETC Architect** — proces separat pentru inspecția și administrarea tehnică a serverului; generatorul de planuri cere aprobarea Fondatorului înainte de aplicare.
- **ETC Guardian** — proces separat pentru monitorizare și alerte de securitate. Autentificarea și pornirea sa trebuie confirmate din logurile FadeHost; nu se consideră funcțional doar pentru că există codul.

## Variabile FadeHost
- `DISCORD_TOKEN` — tokenul privat ETC Craiova.
- `ARCHITECT_DISCORD_TOKEN` — tokenul privat ETC Architect.
- `GUARDIAN_DISCORD_TOKEN` — tokenul privat ETC Guardian.
- Pentru fiecare proces pot exista variabile distincte `*_DISCORD_CLIENT_ID`, `*_DISCORD_GUILD_ID` și `*_DISCORD_OWNER_ID`, dacă sunt folosite de cod.

Tokenurile se păstrează exclusiv în variabilele private FadeHost. Nu se introduc în GitHub, mesaje Discord sau conversații.

## Pornire și protecție
- ETC Craiova pornește ca proces principal.
- Architect și Guardian sunt lansate ca procese Node.js separate de gazda comună.
- Procesele secundare nu trebuie să reutilizeze tokenul ETC Craiova.
- Lipsa sau defectarea unui token secundar nu trebuie să oprească procesul principal.
- Repornirea automată a unui proces secundar nu dovedește autentificarea reușită; confirmarea se face din mesajele ONLINE ale fiecărui bot.
- Architect nu aplică planuri fără aprobarea explicită a Fondatorului.
- Nu se acordă automat permisiunea Discord Administrator.

## Fișiere relevante
- `index.js` — procesul principal ETC Craiova, răspunsurile comunității, moderarea inițială și lansarea proceselor secundare.
- `bots/etc-architect/src/index.js` — codul ETC Architect.
- `bots/etc-architect/README.md` și `bots/etc-architect/INDEX.md` — documentația Architect.
- `bots/etc-guardian/src/index.js` — codul ETC Guardian.
- `bots/etc-guardian/README.md` și `bots/etc-guardian/INDEX.md` — documentația Guardian, dacă sunt prezente.

## Ultima corecție a procesului principal
- Commit: `5aa64f488ea70b3b643d01a75ac5a1b1e5fe0038`
- Fișier: `index.js`
- Remediere: eliminată expresia regulată invalidă din parsarea istoricului AI; prefixele răspunsurilor sunt recunoscute prin `startsWith()`.
- Starea deploy-ului FadeHost trebuie confirmată separat. Un commit GitHub nu înseamnă automat că versiunea a fost preluată și pornită în FadeHost.

## Verificare după deploy
1. Confirmă că FadeHost descarcă commitul `5aa64f4` sau unul ulterior din ramura de integrare.
2. Confirmă că ETC Craiova pornește fără `SyntaxError`.
3. Confirmă separat mesajele ONLINE pentru Architect și Guardian.
4. Testează răspunsul comunității și moderarea într-un canal de test.
