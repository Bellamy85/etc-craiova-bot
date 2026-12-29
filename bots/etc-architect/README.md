# ETC Architect — găzduire comună ETC

ETC Architect este un bot Discord separat, găzduit împreună cu ETC Craiova în aceeași aplicație Node.js FadeHost, dar rulează ca proces separat și folosește propriul token.

## Variabile private FadeHost
Adaugă următoarele variabile în setările aplicației existente ETC Craiova:

- `ARCHITECT_DISCORD_TOKEN` — tokenul botului ETC Architect.
- `ARCHITECT_DISCORD_CLIENT_ID=1585273896309882923`
- `ARCHITECT_DISCORD_GUILD_ID=1583092125204218040`
- `ARCHITECT_DISCORD_OWNER_ID=1433505168712012017`
- `ARCHITECT_NOTIFICATION_CHANNEL_ID=1586052663097696337`
- `ARCHITECT_SCAN_INTERVAL_HOURS=6`
- `ARCHITECT_ENABLE_GUILD_MEMBERS_INTENT=false` (setează `true` numai după activarea Server Members Intent în Developer Portal)

Tokenul se introduce numai în panoul privat FadeHost. Nu îl trimite în chat și nu îl salva în GitHub.

## Cum funcționează
- ETC Craiova pornește normal cu `DISCORD_TOKEN`.
- După conectarea ETC Craiova, gazda pornește separat `bots/etc-architect/src/index.js`.
- Architect primește propriile variabile Discord, fără să schimbe tokenul ETC Craiova.
- Dacă tokenul Architect lipsește, ETC Craiova continuă să funcționeze.
- Dacă procesul Architect se închide, se încearcă repornirea după 15 secunde.
- La oprirea aplicației (SIGINT/SIGTERM), procesul copil este închis controlat; se evită pornirea duplicată.
- Înainte de aplicarea unui plan, botul verifică permisiunile, ierarhia rolurilor și referințele către roluri/categorii.

## Comenzi
- `/architect status`
- `/architect ajutor`
- `/architect importa`
- `/architect previzualizeaza`
- `/architect aplica`
- `/architect audit`
- `/architect diagnostic`
- `/architect securitate`
- `/architect membri` și `/architect boti` (necesită Server Members Intent)
- `/architect atribuie-rol` (numai roluri obișnuite de membru/client; fără roluri privilegiate)

Numai Fondatorul cu ID-ul configurat poate folosi comenzile. Nu se șterg automat canale, categorii sau roluri. Nu folosi planuri JSON până nu verificăm permisiunile și ierarhia rolului Architect.

## Activare
Această integrare este pregătită pe o ramură GitHub separată. Nu schimba ramura aplicației FadeHost și nu porni redeploy până când variabilele private nu sunt adăugate și confirmate.

## Arhiva persistentă Architect
Architect creează automat următoarea structură în directorul local al aplicației:

    data/archive/
    ├── index.json
    ├── plans/
    ├── reports/
    ├── inspections/
    ├── configurations/
    └── executions/

- Planurile importate și generate, rapoartele, inspecțiile și rezultatele execuțiilor sunt salvate ca fișiere JSON.
- Indexul permite căutarea și redeschiderea fișierelor din Discord.
- `/architect arhiva` listează ultimele fișiere.
- `/architect arhiva cauta:<termen>` caută după titlu, tip și rezumat.
- `/architect arhiva id:<ID>` redeschide fișierul selectat.
- Dacă indexul se deteriorează, Architect încearcă să îl reconstruiască din fișierele existente.
- Fișierele sunt scrise atomic, iar arhiva nu conține tokenuri sau chei API.

**Important pentru FadeHost:** arhiva supraviețuiește repornirilor procesului atât timp cât directorul aplicației rămâne pe discul persistent. Înainte de redeploy sau mutarea aplicației trebuie confirmat dacă FadeHost păstrează `bots/etc-architect/src/data/`; dacă nu, este necesar un volum persistent separat sau backup extern. Nu șterge directorul `data`.

## Protecția ierarhiei Discord
Rolul Fondator (`1583136575179460638`) trebuie să fie deasupra rolului ETC Architect și al celorlalți boți ETC. Codul blochează planurile care modifică roluri cât timp această condiție nu este îndeplinită. Mutarea rolului Fondator în Discord trebuie făcută manual de Fondator; Architect nu își poate repara singur poziția propriului rol.
