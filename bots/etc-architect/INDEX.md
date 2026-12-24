# ETC Architect — Index proiect

**Versiune:** 0.4.0  
**Application ID:** 1585273896309882923  
**Server:** Evermore Tattoo Craiova  
**Guild ID:** 1583092125204218040  
**Fondator autorizat:** 1433505168712012017  
**Găzduire:** aplicația FadeHost ETC Craiova, proces separat  
**Ramură de integrare:** `feature/etc-shared-hosting-architect-2026-12-23`

## Funcții și comenzi
- `/architect status` — verifică starea botului.
- `/architect ajutor` — afișează comenzile și protecțiile.
- `/architect importa` — importă și validează plan JSON.
- `/architect previzualizeaza` — arată modificările fără să atingă serverul.
- `/architect aplica` — execută numai după confirmarea exactă `APROBA CONFIGURAREA`.
- `/architect audit` — verifică prezența elementelor.

## Protecții
- Acces numai pentru ID-ul Fondatorului configurat.
- Nu permite permisiunea Discord Administrator în planurile automate.
- Nu șterge roluri, categorii sau canale.
- Păstrează elementele existente implicit.
- Pozițiile rolurilor existente nu se modifică fără `updateExisting: true`.
- Planul și aprobarea rămân în memoria procesului și trebuie reimportate după restart.
- Înainte de modificări, verifică permisiunile botului, ierarhia rolurilor și dacă elementele existente pot fi administrate.
- Verifică existența rolurilor și categoriilor folosite în permisiuni și referințele către categoriile canalelor.

## Găzduire comună
Architect rulează ca proces copil separat în aplicația FadeHost ETC Craiova. Folosește variabilele `ARCHITECT_*`, mapate în proces la variabilele `DISCORD_*` așteptate de cod. Tokenul nu se salvează în repository.

## Fișiere
- `src/index.js` — client Discord, comenzi, validare, previzualizare, execuție și audit.
- `README.md` — configurarea găzduirii comune.
- `.env.example` — numele variabilelor, fără secrete.
- `INDEX.md` — inventarul proiectului.
