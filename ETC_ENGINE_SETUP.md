# ETC AI Engine — configurare pentru cei patru agenți

Motorul central folosește API-ul ETC Craiova Hub:
`https://etc-craiova-hub.fadehost.app/api/engine`

## Variabile private FadeHost

Configurează în serviciul principal ETC Craiova:
- `ETC_ENGINE_URL`
- `ETC_ENGINE_CRAIOVA_KEY`
- `ETC_ENGINE_ARCHITECT_KEY`
- `ETC_ENGINE_GUARDIAN_KEY`
- `ETC_ENGINE_FOUNDER_KEY` (rezervată fluxurilor distincte Fondator; nu este folosită pentru aprobările sarcinilor agenților)

Procesul principal transmite către Architect numai cheia Architect și către Guardian numai cheia Guardian. Cheia Fondatorului rămâne exclusiv în procesul principal.

ETC Test rulează separat și primește numai:
- `ETC_ENGINE_URL`
- `ETC_ENGINE_TEST_KEY`

Nu configura cheia Fondatorului în Architect, Guardian sau ETC Test.

## Sarcini disponibile în această etapă

- `health_check`: acceptată de Craiova, Architect, Guardian și Test.
- `test_suite`: acceptată numai de ETC Test; execută suita de diagnostic existentă și întoarce PASS/FAIL și raportul.

În Discord, ETC Craiova oferă comenzile Fondatorului:
- `/engine status` — solicită verificarea celor trei agenți specializați.
- `/engine teste` — solicită suita ETC Test.
- `/engine aproba id:` și `/engine respinge id:` — comenzile sunt declanșate de Fondator, iar decizia API este autentificată și înregistrată ca ETC Craiova.

## Activare

Hub-ul rulează acum migrarea idempotentă `database/migrations/001_etc_engine.sql` la pornire, înainte să accepte trafic. Nu executa manual schema veche și nu rula `database/schema.sql` pentru activarea motorului. Cheile separate trebuie să existe în variabilele private FadeHost, iar `ETC_ENGINE_URL` trebuie să fie adresa HTTPS `https://etc-craiova-hub.fadehost.app/api/engine`.

Acest modul nu acordă permisiuni Discord și nu permite execuție arbitrară de cod. Tipurile de sarcini necunoscute sunt respinse. Testarea live în Discord/FadeHost rămâne obligatorie înainte de lansare.


## Memoria permanentă ETC Architect

- Baza inițială de cunoștințe versionată: `bots/etc-architect/data/knowledge-base.json`.
- Notele Fondatorului sunt salvate în PostgreSQL Hub, în tabela append-only `etc_architect_memory`, prin rutele autentificate `GET/POST /api/engine/memory`.
- Migrarea `database/migrations/002_etc_architect_memory.sql` este aplicată automat la pornirea Hub-ului, după schema motorului ETC.
- `ETC_ENGINE_ARCHITECT_KEY` autentifică agentul Architect. Memoria comună este disponibilă controlat celor patru agenți principali prin cheile lor individuale.
- Copia locală `bots/etc-architect/src/data/architect-state.json` este păstrată pentru recuperare și sincronizare automată la pornire, la reconectare și periodic la 5 minute.
- În Discord: `/architect memorie` afișează/exportă memoria; `/architect memorie continut:<text>` salvează o notă în Hub și în copia locală.
- Dacă Hub nu este disponibil, nota este păstrată local, marcată ca nesincronizată și reîncercată automat. Comanda nu pretinde că nota a ajuns în PostgreSQL până când Hub nu confirmă.
- Memoria este injectată în contextul asistentului Architect și este disponibilă pentru căutare prin sarcina motorului `knowledge_query`.
- Nu salva tokenuri, chei API, parole sau alte secrete. Publicarea în GitHub nu înseamnă automat că versiunea rulează deja în FadeHost; restartul și testul live rămân obligatorii.
