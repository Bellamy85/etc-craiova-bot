# ETC Guardian — securitate si monitorizare

ETC Guardian este un bot separat, cu token propriu si proces propriu. In aceasta etapa este construit pentru monitorizare, audit si alerte. Nu executa automat sanctiuni si nu modifica roluri, canale, permisiuni sau alti boți.

## Variabile private FadeHost

- `GUARDIAN_DISCORD_TOKEN` — tokenul privat al botului Guardian.
- `GUARDIAN_DISCORD_CLIENT_ID=1584738011826880645`
- `GUARDIAN_DISCORD_GUILD_ID=1583092125204218040`
- `GUARDIAN_DISCORD_OWNER_ID=1433505168712012017`
- `GUARDIAN_NOTIFICATION_CHANNEL_ID` — ID-ul canalului privat de notificari Guardian; trebuie completat dupa confirmarea canalului.
- `GUARDIAN_SCAN_INTERVAL_HOURS=3` — intervalul inspectiei read-only.

Tokenul se introduce numai in panoul privat FadeHost. Nu il trimite in chat si nu il salva in GitHub.

## Permisiuni Discord necesare

Acorda strict permisiunile necesare:
- View Channels
- Send Messages
- Embed Links
- Read Message History
- View Audit Log

Intent privilegiat necesar in Developer Portal:
- Server Members Intent (activeaza-l in sectiunea Bot → Privileged Gateway Intents).

Codul solicita si intent-ul `GuildModeration` pentru evenimentele din audit log; acesta nu este un intent privilegiat separat care trebuie activat in Developer Portal.

Nu acorda Administrator doar pentru comoditate. Daca Guardian nu poate vedea un canal, inspectia lui nu poate evalua overwrite-urile acelui canal. Canalul de notificari trebuie sa fie un canal privat accesibil doar Fondatorului si rolurilor autorizate.

## Comenzi

- `/guardian status`
- `/guardian inspectie`
- `/guardian audit`
- `/guardian ajutor`

Numai proprietarul serverului cu ID-ul configurat poate folosi comenzile.

## Protectii si limite

- Rolurile Fondator, Vicepresedinte, Guardian, ETC Craiova si Architect sunt tratate ca roluri protejate in cod.
- Guardian doar detecteaza si alerteaza asupra modificarilor. Nu incearca sa le inverseze.
- Botii noi sunt raportati, nu aprobati sau eliminati automat.
- Actiunile sensibile sunt raportate cu actorul si tinta cand Discord expune informatiile in audit log.
- Protectia nu este absoluta: conturile cu Administrator, contul Fondatorului si tokenurile compromise necesita securizare separata.
