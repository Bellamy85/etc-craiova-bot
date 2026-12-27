# ETC AI Engine — configurare pentru cei patru agenți

Motorul central folosește API-ul ETC Craiova Hub:
`https://etc-craiova-hub.fadehost.app/api/engine`

## Variabile private FadeHost

Configurează în serviciul principal ETC Craiova:
- `ETC_ENGINE_URL`
- `ETC_ENGINE_CRAIOVA_KEY`
- `ETC_ENGINE_ARCHITECT_KEY`
- `ETC_ENGINE_GUARDIAN_KEY`
- `ETC_ENGINE_FOUNDER_KEY`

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
- `/engine aproba id:` și `/engine respinge id:` — decid asupra sarcinilor cu risc ridicat.

## Activare

Nu activa integrarea până când PR-ul Hub este revizuit și integrat, migrarea SQL `database/migrations/001_etc_engine.sql` este executată pe PostgreSQL și cheile separate sunt configurate. Toate comunicațiile către Hub trebuie să folosească HTTPS.

Acest modul nu acordă permisiuni Discord și nu permite execuție arbitrară de cod. Tipurile de sarcini necunoscute sunt respinse. Testarea live în Discord/FadeHost rămâne obligatorie înainte de lansare.
