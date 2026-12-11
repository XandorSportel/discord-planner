# Discord-planner

Start vanuit deze map met Docker Desktop of Docker Engine met Compose.

    docker compose up -d --build

Open http://localhost:8090. Stop met `docker compose down`. Bij een poortconflict kun je PLANNER_PORT instellen in een .env-bestand.

Klik op een naam om deze te wijzigen, op Bewerk om een taak te verplaatsen of aan te passen en op de platformnamen om tests aan of uit te zetten. De eigen actietekst vervangt het standaardlabel in Discord en wordt gewist bij een kleurwijziging. De export splitst lange planningen in berichten die je afzonderlijk kopieert. Controleer eventuele Discord-mentions voor het plakken.

De eerste wijziging slaat de planning op in /app/data/board.json in het Docker-volume planning. Verwijder het volume niet met down -v. Bij gelijktijdige wijzigingen moet de tweede gebruiker de pagina vernieuwen. De app heeft geen login en luistert via Compose alleen op localhost.

Zonder Docker werkt ook Node.js 24 met `node server.mjs` op http://localhost:8080. Deze variant gebruikt een aparte lokale map data.

