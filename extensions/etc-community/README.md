# ETC Craiova

Pachet local pentru coordonarea evenimentelor Discord și verificarea funcțională a canalelor vocale. Necesită Node.js 22.12 sau mai nou.

## Componente

- Motorul comun gestionează evenimentele, înscrierile, reprogramarea și reamintirile.
- `/etc stare` afișează sumarul evenimentelor și înscrierilor.
- `/eveniment creeaza`, `lista`, `detalii`, `reprogrameaza` și `anuleaza` gestionează evenimentele.
- `/etc-test voce` verifică numele și tipurile canalelor vocale, inclusiv `cinema-etc`. Opțiunea `cinema-id` permite verificarea unui ID cunoscut.
- Canalul de notificări primește rapoarte și actualizări când este configurat.

## Pornire locală

1. Copiază `.env.example` în `.env` și completează valorile aplicației Discord și ale serverului. ID-ul canalului Notificări este opțional. Păstrează tokenul privat.
2. Rulează `npm ci`, `npm run register` și `npm start` din acest director.
3. Datele ISO trebuie să includă fusul orar, de exemplu `2027-01-15T19:00+02:00`.

Datele se salvează în `data/events.json`. Procesul trebuie să ruleze pentru reamintiri. Folosește o singură instanță pentru același fișier de date.

## Verificare

`npm test` rulează testele locale. Verificarea live necesită o aplicație Discord și un server configurat.

## Domeniu

Acest pachet este independent de repository-ul existent. Nu include administrarea rolurilor, componentele Guardian sau integrarea dintre aplicațiile ETC existente. Nu a fost instalat pe FadeHost și nu modifică serverul Discord prin simpla descărcare.
