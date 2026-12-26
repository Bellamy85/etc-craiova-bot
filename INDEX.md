# ETC Craiova — Index proiect și găzduire comună

**Versiune:** 1.4.0  
**Aplicație:** FadeHost — Node.js Starter  
**Repository:** `Bellamy85/etc-craiova-bot`  
**Ramură:** `feature/etc-shared-hosting-architect-2026-12-23`

## Scop

ETC Craiova este procesul principal și coordonatorul comunității Evermore Tattoo Craiova. Găzduiește procese Discord separate, fiecare cu propriul token și propria identitate.

## Boți găzduiți

- **ETC Craiova:** comunicare cu membrii, asistență AI, meniuri, programări, tichete și moderare inițială.
- **ETC Architect:** inspecție și administrare tehnică; planurile generate necesită aprobarea Fondatorului.
- **ETC Guardian:** monitorizare, audit, alerte de raid și verificarea accesului; nu aplică sancțiuni automate.
- **ETC Security:** aplicație/rol separat; sursa și integrarea sa nu sunt prezente în acest repository și nu sunt modificate aici.

## Variabile FadeHost

- `DISCORD_TOKEN` — ETC Craiova.
- `ARCHITECT_DISCORD_TOKEN` — ETC Architect.
- `GUARDIAN_DISCORD_TOKEN` — ETC Guardian.
- `GUARDIAN_DISCORD_OWNER_ID=1433505168712012017` — Fondatorul autorizat pentru comenzile Guardian.
- `GUARDIAN_NOTIFICATION_CHANNEL_ID=1586052663097696337` — canalul central Notificări ETC.
- Variabilele `*_DISCORD_CLIENT_ID`, `*_DISCORD_GUILD_ID` și `*_DISCORD_OWNER_ID` configurează identitatea fiecărui proces, dacă sunt utilizate de cod.

Tokenurile rămân exclusiv în variabilele private FadeHost.

## Arhitectura pornirii

- ETC Craiova pornește ca proces principal.
- Architect și Guardian sunt lansate prin procese Node.js separate.
- Tokenul fiecărui proces secundar este transmis separat.
- Defectarea unui proces secundar nu trebuie să oprească procesul principal.
- Procesele secundare pot fi repornite automat, dar repornirea nu confirmă autentificarea.
- Confirmarea funcționării se face prin mesajul ONLINE al fiecărui bot.

## Fișiere importante

- `index.js` — procesul principal și lansarea boților secundari.
- `bots/etc-architect/src/index.js` — cod Architect.
- `bots/etc-architect/INDEX.md` — documentația Architect.
- `bots/etc-guardian/src/index.js` — cod Guardian.
- `bots/etc-guardian/INDEX.md` — documentația Guardian.

## Ultima corecție principală

Commit cunoscut: `5aa64f488ea70b3b643d01a75ac5a1b1e5fe0038`.

Remediere: eliminarea expresiei regulate invalide din parsarea istoricului AI și folosirea `startsWith()`.

Deploy-ul trebuie verificat separat în FadeHost.

## Diagnostic Guardian

Launcherul transmite valoarea `GUARDIAN_DISCORD_TOKEN` procesului Guardian prin variabila `DISCORD_TOKEN`.

Codul Guardian citește cu prioritate `DISCORD_TOKEN`, apoi `GUARDIAN_DISCORD_TOKEN`.

Eroarea `DiscordjsError [TokenInvalid]` este încă investigată. Nu se consideră rezolvată până la autentificarea reușită și mesajul `ETC GUARDIAN ONLINE`.

## Reguli de securitate

- Nu se publică tokenuri în GitHub sau Discord.
- Nu se afișează tokenuri în loguri.
- Nu se acordă automat permisiunea Administrator.
- Niciun bot nu modifică ierarhia sau configurația serverului fără autorizare.
- Planurile Architect necesită aprobarea Fondatorului.

## Verificare după deploy

1. Confirmarea commitului descărcat de FadeHost.
2. Pornirea ETC Craiova fără erori.
3. Confirmarea mesajului ONLINE pentru Architect.
4. Confirmarea mesajului ONLINE pentru Guardian.
5. Testarea separată a funcțiilor fiecărui bot.
