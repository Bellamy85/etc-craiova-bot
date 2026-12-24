# ETC Craiova — Index proiect și găzduire comună

**Versiune:** 1.2.0  
**Aplicație FadeHost existentă:** ETC Craiova — Node.js Starter  
**Repository:** `Bellamy85/etc-craiova-bot`  
**Ramură de integrare:** `feature/etc-shared-hosting-architect-2026-12-23`

## Scop
Păstrează ETC Craiova funcțional și permite pornirea separată a ETC Architect în aceeași aplicație Node.js FadeHost, fără a combina identitățile Discord sau tokenurile.

## Boți găzduiți
- **ETC Craiova** — procesul principal, tokenul existent `DISCORD_TOKEN`.
- **ETC Architect** — proces separat pornit de ETC Craiova, tokenul `ARCHITECT_DISCORD_TOKEN`.

## Variabile FadeHost pentru Architect
- `ARCHITECT_DISCORD_TOKEN` — token secret, numai în variabilele private FadeHost.
- `ARCHITECT_DISCORD_CLIENT_ID` — implicit `1585273896309882923`.
- `ARCHITECT_DISCORD_GUILD_ID` — implicit `1583092125204218040`.
- `ARCHITECT_DISCORD_OWNER_ID` — implicit `1433505168712012017`.

Nu se copiază tokenurile în GitHub sau în conversații. Tokenul ETC Craiova nu se reutilizează pentru Architect.

## Pornire și protecție
- ETC Craiova rămâne clientul principal.
- Architect rulează într-un proces copil Node.js separat, cu variabile de mediu distincte.
- Dacă Architect se închide neașteptat, gazda încearcă repornirea după 15 secunde.
- Lipsa tokenului Architect nu oprește ETC Craiova.
- La SIGINT/SIGTERM, procesul Architect este oprit controlat și temporizatorul de repornire este anulat.
- Se previne pornirea duplicată a procesului Architect.
- Înainte de aplicarea unui plan, Architect verifică permisiunile Manage Roles/Manage Channels, ierarhia rolurilor, administrabilitatea elementelor existente și referințele către roluri/categorii.
- Nu se acordă permisiunea Discord Administrator.
- Nu se aplică automat niciun plan de roluri/canale; comenzile Architect cer aprobarea explicită a Fondatorului.

## Fișiere relevante
- `index.js` — ETC Craiova și supravegherea procesului Architect.
- `bots/etc-architect/src/index.js` — codul independent ETC Architect.
- `bots/etc-architect/README.md` — instrucțiuni de utilizare și configurare.
- `bots/etc-architect/INDEX.md` — indexul funcționalităților Architect.
- `bots/etc-architect/.env.example` — numele variabilelor private necesare.

## Stare
- Integrarea este pregătită pe o ramură separată; nu este încă activată în aplicația FadeHost.
- Nu s-a modificat ramura principală și nu s-a făcut redeploy.
- Pentru activare trebuie configurate variabilele private Architect în FadeHost și selectată ramura de integrare.
- După activare se verifică separat logurile ambilor boți și comenzile `/architect status`.
