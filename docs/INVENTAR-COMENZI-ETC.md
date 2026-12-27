# INVENTAR COMENZI ETC

Actualizat: 27.12.2026
Ramură verificată: feature/etc-shared-hosting-architect-2026-12-23

Acest inventar separă comenzile confirmate în cod de comenzile care nu au putut fi verificate. Numele comenzilor Discord sunt scrise fără diacritice, conform regulilor Discord; descrierile și explicațiile sunt în limba română.

## ETC Craiova

| Comandă | Ce face | Acces |
|---|---|---|
| /meniu | Publică meniurile oficiale ETC Craiova. | Utilizatori cu acces la comandă |
| /servicii | Afișează catalogul serviciilor. | Utilizatori cu acces la comandă |
| /curata-chat | Curăță mesaje din #discuții-2 sau #discuții-3, numai după previzualizare și confirmarea Fondatorului. Mesajele fixate sunt păstrate; sunt acceptate maximum 500 de mesaje la o operațiune. | Exclusiv Fondatorul |

**Protecții pentru /curata-chat:**
- Nu acceptă alte canale decât discuții-2 și discuții-3.
- Verifică permisiunile botului înainte de operațiune.
- Afișează numărul de mesaje înainte de ștergere și cere confirmare; previzualizarea expiră după 5 minute.
- Confirmarea este legată de mesajele exacte din previzualizare, astfel încât mesajele scrise ulterior nu intră automat în ștergere.
- Păstrează mesajele fixate.
- Folosește ștergere în lot pentru mesajele recente și ștergere individuală pentru mesajele mai vechi de 14 zile.
- Înregistrează rezultatul în canalul privat de Notificări.

## ETC Architect

Comanda principală este /architect.

| Subcomandă | Ce face |
|---|---|
| /architect status | Verifică starea botului și permisiunile sale. |
| /architect ajutor | Afișează comenzile disponibile. |
| /architect inspectie | Inventariază serverul fără modificări. |
| /architect roluri | Listează rolurile, pozițiile și permisiunile. |
| /architect canale | Listează categoriile și canalele. |
| /architect permisiuni | Listează regulile explicite ALLOW și DENY. |
| /architect audit | Execută un audit general al serverului. |
| /architect raport | Descarcă ultimul raport de inspecție sau audit. |
| /architect importa | Încarcă și validează un plan JSON. |
| /architect genereaza | Generează cu AI un plan JSON pe baza serverului real. |
| /architect plan | Afișează planul de configurare importat. |
| /architect previzualizeaza | Arată planul fără să modifice serverul. |
| /architect aprobare | Afișează butoanele de aprobare și respingere. |
| /architect aplica | Execută planul aprobat conform logicii curente din cod. |
| /architect istoric | Afișează istoricul acțiunilor Architect. |
| /architect diagnostic | Verifică starea tehnică și permisiunile botului. |
| /architect securitate | Execută auditul de securitate și al riscurilor serverului. |
| /architect membri | Inventariază membrii și rolurile lor. |
| /architect boti | Inventariază boții serverului, inclusiv offline. |
| /architect organizeaza-membri | Grupează boții ETC separat de membrii umani. |
| /architect atribuie-rol | Atribuie unui membru un rol obișnuit permis; necesită alegerea membrului și a rolului. |

## ETC Guardian

Comanda principală este /guardian.

| Subcomandă | Ce face |
|---|---|
| /guardian status | Verifică starea și accesul Guardian. |
| /guardian inspectie | Inspectează securitatea serverului fără modificări. |
| /guardian audit | Afișează cele mai recente intrări din jurnalul de audit. |
| /guardian acces | Verifică accesul Guardian la canale și jurnal. |
| /guardian boti | Inventariază boții instalați pe server, inclusiv offline. |
| /guardian ajutor | Afișează regulile și comenzile Guardian. |

Guardian este proiectat pentru monitorizare și audit; codul verificat precizează că nu aplică automat kick/ban și nu modifică rolurile sau canalele.

## ETC Test

Comenzile verificate în repository-ul Bellamy85/etc-test-bot:

| Comandă | Ce face |
|---|---|
| /ping | Verifică dacă ETC Test răspunde și afișează ping-ul. |
| /status | Afișează starea conexiunii. |
| /permisiuni | Verifică permisiunile ETC Test în canalul curent. |
| /test-comenzi | Verifică definițiile locale și configurarea laboratorului. |
| /test-boti | Verifică prezența celor trei boți ETC principali. |
| /test-canale | Verifică categoria și cele șase canale ale laboratorului. |
| /test-vocale | Verifică cele cinci canale vocale și accesul rolurilor ETC. |
| /test-permisiuni | Verifică permisiunile ETC Test în laborator. |
| /test-suite | Rulează suita de verificări sigure a laboratorului. |
| /raport | Publică ultimul raport complet de testare. |
| /test-text | Analizează structura unui text. |
| /ai-diagnostic | Analizează cu AI cod, loguri sau text și propune remedieri; este rezervată Fondatorului. |

## Aplicații ETC care necesită inventariere suplimentară

Pentru ETC Security, ETC Manager, ETC Assist, ETC Payments, ETC WhatsApp și ETC FB Messenger nu includ aici comenzi presupuse. Codul sursă al acestor aplicații trebuie verificat separat înainte ca inventarul să fie declarat complet.

## Note de verificare

- Inventarul descrie definițiile găsite în cod; nu dovedește singur că toate comenzile sunt deja publicate sau vizibile în Discord.
- Comenzile devin disponibile după pornirea cu succes a fiecărui bot și înregistrarea comenzilor în aplicația Discord corespunzătoare.
- Pentru o verificare finală trebuie comparate comenzile din acest document cu comenzile efectiv afișate de Discord și cu logurile fiecărui proces.
