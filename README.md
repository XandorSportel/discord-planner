# Discord-planner

Maak bij een nieuwe installatie een kopie van `.env.example` met de naam `.env`. Stel `PLANNER_PASSWORD` in op een lang, uniek wachtwoord tussen enkele aanhalingstekens. Deel dit bestand niet en bewaar het buiten de webroot. Start na elke wijziging vanuit deze map met Compose.

    docker compose up -d --build

Open http://localhost:8090. Stop met `docker compose down`. Bij een poortconflict kun je PLANNER_PORT instellen in een .env-bestand.

Klik op een naam om deze te wijzigen, op Bewerk om een taak te verplaatsen of aan te passen en op de platformnamen om tests aan of uit te zetten. Bij een kleurwijziging wordt de eigen actietekst gewist.

De eerste wijziging slaat de planning op in /app/data/board.json in het Docker-volume planning. Verwijder het volume niet met down -v. Bij de status Live verschijnen wijzigingen automatisch. Open formulieren behouden hun invoer. Bij een conflict blokkeert de app opslaan en verwijderen totdat je het formulier opnieuw opent. Iedereen gebruikt hetzelfde wachtwoord. Sessies vervallen na 12 uur of bij een herstart. Na vijf mislukte pogingen per IP geldt een wachttijd tot het einde van de minuutperiode.

Zonder Docker werkt ook Node.js 24 met `node --env-file=.env server.mjs` op http://localhost:8080. Deze variant gebruikt een aparte lokale map data.


## Apache op de VPS

Laat de poortbinding op 127.0.0.1 staan. Plaats dit in de bestaande HTTPS-VirtualHost voor het subdomein op dezelfde machine, met een geldig certificaat. Activeer de Apache-modules proxy, proxy_http en headers. Stuur HTTP door naar HTTPS.

    ProxyRequests Off
    ProxyAddHeaders On
    RequestHeader unset X-Forwarded-For
    SetEnvIf Request_URI "^/events$" no-gzip=1 no-brotli=1
    ProxyPass / http://127.0.0.1:8090/
    ProxyPassReverse / http://127.0.0.1:8090/

Controleer met `apachectl configtest` en herlaad Apache. Houd `COOKIE_SECURE=true` op de VPS. Gebruik alleen bij lokale HTTP-tests zo nodig `COOKIE_SECURE=false`. Na een wachtwoordwijziging maakt `docker compose up -d` de container opnieuw aan. De planning blijft in het volume.


Live-updates gebruiken Server-Sent Events via /events op dezelfde poort. De server stuurt elke 15 seconden een keepalive. Laat de proxy dit pad zonder buffering of caching doorgeven. Controleer met twee afzonderlijke browsers of een wijziging direct verschijnt. Gebruik één planner-container omdat sessies en verbindingen in het geheugen staan.
