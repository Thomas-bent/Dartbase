# Dartbase

**[Windows-Paket herunterladen](https://github.com/Thomas-bent/Dartbase/releases/latest/download/Dartbase-Windows-x64.zip)** · ZIP vollständig entpacken und `Dartbase-Start.cmd` doppelklicken. Das Paket enthält die Offline-Installation.

## Ein Laptop als Server, ein zweiter für die Turnierleitung

1. Unter Windows 10 oder 11 x64 die Datei `Dartbase-Windows-x64.zip` vollständig in einen beschreibbaren Ordner entpacken. `Dartbase-Start.cmd` doppelklicken. Der erste Start richtet die Laufzeit aus `Dartbase-Pakete.zip` offline im Unterordner `.runtime` ein und öffnet die App im Browser. Das Serverfenster geöffnet lassen. Der Browser auf diesem Gerät kann geschlossen bleiben. Bei Bedarf lässt sich die Einrichtung bei gestopptem Server mit `Dartbase-Installieren.cmd` separat ausführen oder reparieren. `Dartbase-Server.cmd` startet ohne Browser.
2. Der Server zeigt die aktuelle Netzwerkadresse mit Port 5181 und einen neuen Zugangscode an. Auf dem Serverlaptop können beide auch unter [Serverzugang](http://127.0.0.1:5181/) eingesehen werden. Der Server muss wach bleiben. Bei einem WLAN-Wechsel neu starten. Optional legt die Umgebungsvariable `DARTBASE_IP` die lokale IPv4-Adresse fest.
3. Auf Laptop 2 im selben vertrauenswürdigen WLAN die angezeigte Netzwerkadresse im Browser öffnen und den Code eingeben. Dieser Zugang erlaubt die Verwaltung aller Turniere. Die Übertragung erfolgt über HTTP. Keine Portweiterleitung ins Internet einrichten. Gastnetze mit Geräteisolierung können Verbindungen verhindern.
4. Am zweiten Laptop bei Bedarf mit Win + P „Erweitern“ wählen und „Beamer öffnen“ verwenden. Für Handys und Zuschauer gibt es in jedem Turnier gesonderte Links. Alle Daten werden zentral in `.dartbase/turniere.sqlite` gespeichert. Nach einem Neustart bleiben Turniere erhalten, die Zugangsdaten und Freigabelinks ändern sich.
5. Zum Beenden im Serverfenster Strg+C drücken oder auf dem Serverlaptop unter „Serverzugang anzeigen“ den Server beenden.

Die bisherige lokale App auf Port 5180 speichert unabhängig davon im jeweiligen Browser. Zum Übernehmen bisheriger Turniere dort unter „Alle Turniere“ die Funktion „Turniere exportieren“ verwenden und die Datei in der Server-App unter „Turniere importieren“ einlesen. Jeder Import fügt Kopien hinzu. Der Server startet mit dem 32er-Beispiel.

Der Test `node tests/server.js` verwendet eine separate temporäre Datenbank.

## Windows-Paket weitergeben

Für die Weitergabe ausschließlich `Dartbase-Windows-x64.zip` verwenden. Der entpackte Arbeitsordner kann bereits eigene Daten enthalten. Für eine neue Version auf dem Entwicklungsrechner die offizielle Windows-x64-Version von Node.js 24.16.0 und die Projektabhängigkeiten per `npm ci` bereitstellen. Dann `npm run pack:windows` ausführen. Das Skript verwendet eine feste Dateiliste ohne die Datenbank, lokale Aufnahmen und Testausgaben. Ein reiner Quellcode-Checkout ohne Paketdateien benötigt weiterhin `npm ci` und `npm start`.

## Lokaler Einzelplatzbetrieb

React und Vite, getestet mit Node 24. Nach dem Klonen einmal `npm ci`, dann `npm run dev`. Unter Windows PowerShell bei Bedarf `npm.cmd` verwenden. Die App läuft auf [127.0.0.1:5180](http://127.0.0.1:5180/).

## Turnierablauf

1. Turnier anlegen und Modus wählen. In Liga und Mischmodus ist Open End voreingestellt. Ein Rundenlimit begrenzt die Auslosungen. Nach jeder abgeschlossenen Runde lässt sich die Liga auch vorzeitig beenden.
2. In der Übersicht 2 bis 128 Teilnehmer mit Namen und eindeutigen Künstlernamen eintragen. Im Mischmodus mindestens so viele wie für die K.-o.-Phase ausgewählt. Bis zum Start sind Änderungen am Feld möglich.
3. Vor dem Start über „Paarungen festlegen“ die erste Runde selbst einteilen oder automatisch auslosen lassen. Bei einer ungeraden Teilnehmerzahl in der Liga auch den Gegner für das Zusatzspiel wählen. Nach dem Start die Ergebnisse je Board eintragen.
4. Eine neue Ligarunde fixiert die vorherigen Ergebnisse. Auch im K. o. startet „Nächste Runde“ die Folgerunde. Das Finale schließt das Turnier ab.
5. Über „Turnieransicht“ öffnet sich die Vollbildanzeige. Die Anzahl der Boards lässt sich zwischen 1 und 64 einstellen. Die ersten Spiele starten beim Rundenstart. Nachrücker werden am frei gewordenen Board aufgerufen und mit „Spiel starten“ bestätigt.

## Turniere löschen

Unter „Meine Turniere“ auf den Papierkorb der Turnierkarte klicken und „Turnier löschen“ bestätigen. Das löscht alle Ergebnisse des Turniers dauerhaft und beendet seine Freigaben. Die Spielerprofile bleiben erhalten. Ihre Statistik umfasst nur die übrigen Turniere. Im Serverbetrieb kann nur die angemeldete Verwaltung löschen.

## Spielerverzeichnis und Darstellung

Auf der Startseite unter „Spielerverzeichnis“ lassen sich Profile erstellen, über den Stift bearbeiten und über den Papierkorb nach Bestätigung löschen. Änderungen betreffen das Verzeichnis und künftige Anmeldungen. Bestehende Teilnehmerlisten und Ergebnisse bleiben erhalten. Die Statistik eines Profils umfasst seine Wertungsspiele einschließlich K. o.

Unter „Übersicht“ → „Aus Verzeichnis“ vor dem Start einen oder mehrere Spieler übernehmen. Bei „Spieler hinzufügen“ ist „Im Spielerverzeichnis speichern“ vorausgewählt. Für Gäste den Haken entfernen. Einträge über einen einzelnen Turnierfreigabelink bleiben auf dieses Turnier beschränkt. Beispielspieler sind ausgenommen.

Im Serverbetrieb hat die angemeldete Turnierleitung Zugriff auf das Verzeichnis. Ein einzelner Freigabelink gewährt keinen Zugriff auf die übrigen Turniere. Im lokalen Betrieb bleiben die Profile im jeweiligen Browser. Das Mond- oder Sonnensymbol in der Kopfzeile wechselt das Farbschema pro Browser. Der Beamer behält seine eigene Darstellung.

## Auslosung

Ab Runde zwei optimiert die App alle regulären Paarungen gemeinsam. Bei ungerader Spielerzahl spielt eine Person gegen einen Spieler, dessen reguläres Spiel bereits beendet ist. Für diesen Gegner zählt ausschließlich sein reguläres Spiel. Nur die sonst spielfreie Person erhält das Ergebnis des Zusatzspiels einschließlich Legs und Buchholz. Alte Freilose bleiben im Verlauf und bringen keine Punkte.

Pro Paar zählen 110 mal der quadrierte Punkteabstand, 1500 je früherer Begegnung und 500 für ein direktes Rückspiel. Dazu kommen 12 je Abstand in der Leg-Differenz (höchstens 120), der Rangabstand (höchstens 100) und 60 bei unterschiedlichem letzten Ausgang. Wiederholungen bleiben bei langen Ligen möglich.

Ein Sieg bringt drei Punkte, ein Remis einen, eine Niederlage null. Bei Punktgleichheit entscheiden standardmäßig Leg-Differenz, Buchholz (Summe der Punkte der Gegner je Wertungsspiel), gewonnene Legs und die anfängliche Losreihenfolge. Im Mischmodus kannst du unter „Bei Punktgleichheit“ bis zum K.-o.-Start ein Kriterium vorziehen. Der direkte Vergleich wertet reguläre Spiele innerhalb der punktgleichen Gruppe mit 3/1/0 aus, wenn alle mindestens einmal gegeneinander gespielt haben. Sonst greift die normale Reihenfolge. „Nur Punkte“ lässt an der Qualifikationsgrenze genau die offenen Plätze per Auswahl vergeben. Innerhalb gleicher Punktzahlen bestimmt die ursprüngliche Losreihenfolge die Setzung der Qualifizierten.

Der Mischmodus übernimmt die besten X in den Baum. Die Setzung für acht lautet 1–8, 4–5, 2–7 und 3–6. Unbesetzte Ränge werden zu Freilosen. Im direkten K. o. ist auch eine manuelle erste Runde möglich.

## Speicherung und Tests

Die Daten liegen nach jeder bestätigten Änderung im localStorage unter dartbase.v1. Browserprofil, Host und Port müssen gleich bleiben. Nur einen Tab zur Turnierleitung verwenden. Es gibt keine Serverkopie. Das Löschen der Websitedaten löscht die Turniere.

- `npm test` prüft die Turnierlogik.
- `npm run build` erzeugt die Produktionsdateien in dist.
- Einmal `npx playwright-core install chromium --only-shell`, dann nach dem Build `npm run test:ui` für den Browser-Test mit isoliertem Profil.

Die Matching-Implementierung in src/vendor basiert auf edmonds-blossom 1.0.0 (MIT). Sie verwendet einen ES-Modul-Export und lokal deklarierte Variablen in addBlossom und expandBlossom. Die Lizenz liegt auch im öffentlichen Build.


## Spielregeln und Beispiel

Für neue Ligen sind zwei feste Legs voreingestellt. Erlaubt sind 2:0, 1:1 und 0:2. „First to“ beendet die Partie beim Erreichen der gewählten Anzahl an Gewinnlegs. Für jede K.-o.-Runde kann ein eigenes Ziel gewählt werden. Das Satzformat bleibt optional. Nach dem ersten gespeicherten Ergebnis ist die jeweilige Phase festgelegt. Bei mehreren Sätzen werden die Legs jedes Satzes einzeln erfasst. Der Spielgewinn richtet sich nach Sätzen, die Leg-Statistik summiert alle Legs.

Unter Einstellungen → Vorrundenanzeige stehen für die Turnieransicht und den Beamer drei Varianten zur Wahl. Die klassische Ansicht zeigt aktive Spiele und Warteliste. Die zweite zeigt nur die nächsten zwei Paarungen und die bisherigen Ergebnisse der Runde. Die dritte zeigt die gesamte Runde und markiert die aktuellen Spiele.

„Beispielturnier · Masters 32“ erscheint einmal in der Turnierliste. Die 32 fiktiven Spieler sind für fünf Ligarunden mit vier Boards und anschließender Top-8-Endrunde eingetragen. Das Turnier ist noch nicht gestartet.

## Automatischer Spielstart und Turnierbaum

Nachrückende Paarungen starten standardmäßig 60 Sekunden nach dem Aufruf am Board. Die Frist lässt sich im Turnier in Sekunden ändern. 0 deaktiviert die Automatik. Die Zeit läuft ab dem ursprünglichen Aufruf, auch wenn die Frist nachträglich geändert wird. Ein manueller Start ist jederzeit möglich. Bei geschlossenem Browser werden abgelaufene Aufrufe beim nächsten Öffnen nachgeholt.

Unter „Einstellungen“ → „Aktive Spiele im K.-o.-Modus ausblenden“ kannst du die linke Spalte für die K.-o.-Phase abschalten. Der Turnierbaum nutzt dann die volle Breite der Turnieransicht und des Beamers. Die Vorrunde bleibt unverändert. Ergebnisse lassen sich weiterhin in der normalen Ansicht unter „Turnierbaum“ und per Handy eingeben.

Der Baum passt in der normalen und der Vollbildansicht in die verfügbare Fläche. Ab 64 Baumplätzen laufen die beiden Hälften zur Mitte. In der normalen Ansicht stehen die Spiele der aktuellen Runde separat unter dem Baum zur Bedienung bereit.

## Ergebnisse vom Handy

Den Laptop mit `npm run dev` starten und die App über http://127.0.0.1:5180 öffnen. In der Turnierübersicht „Handy verbinden“ oder im Vollbild das Smartphone-Symbol wählen. Die lokale WLAN-Adresse auswählen, QR-Code anzeigen und mit der Kamera der Handys scannen. Anschließend den Dialog am Laptop schließen, das Turnier aber geöffnet lassen.

Das Handy zeigt die Boards mit den Künstlernamen. Pro aktiver Partie das Board wählen, den Endstand oder bei Satzformat die einzelnen Sätze eingeben und speichern. Die Bestätigung kommt nach der Übernahme in die Laptop-App. Bei unterbrochener Verbindung zuerst am Laptop prüfen. Korrekturen bleiben bei der Turnierleitung.

Die Freigabe ist für ein vertrauenswürdiges lokales Netzwerk gedacht. Alle mit dem QR-Link können offene Ergebnisse eintragen. Der separate HTTP-Server verwendet einen zufälligen Port und einen zufälligen Zugangsschlüssel. Er überträgt unverschlüsselt, nur die Handyansicht und die für die Eingabe benötigten Spieldaten. Er benötigt eine direkte Verbindung zum Laptop, die z. B. in isolierten Gastnetzen nicht möglich ist. Bei mehreren Netzwerkadressen die des gemeinsamen WLANs wählen. Die Option 127.0.0.1 dient nur dem Test am Laptop.

„Freigabe beenden“ trennt die Handys. Nach dem Wechsel des Turniers oder Neuladen des Laptops den QR-Code neu scannen. Die Freigabe läuft nach 45 Sekunden ohne Kontakt zur Laptop-App ab. Eine reine statische Kopie von dist beinhaltet keinen Server. Vite dev und preview unterstützen die Funktion.

Integrationstest nach dem Build mit `node tests/phone.js` (Playwright, zwei separate Handybrowser mit konkurrierenden Meldungen).


## Beamer und zweiter Laptop

Am Hauptlaptop das Turnier öffnen. Für einen direkt angeschlossenen Beamer unter Windows mit Win + P „Erweitern“ wählen. „Beamer öffnen“ erstellt ein eigenes Fenster. Dieses auf die Projektionsfläche ziehen und dort die Vollbildtaste anklicken. Die Hauptansicht bleibt bedienbar. Das Beamerfenster verfolgt nur das ausgewählte Turnier, unabhängig von Formularen und Navigation. Bei Bedarf Pop-ups für die App erlauben.

Für einen zweiten Laptop im vertrauenswürdigen lokalen Netz „Laptop verbinden“ wählen, die WLAN-Adresse auswählen und die Freigabe starten. Der Hauptlaptop muss das Turnier geöffnet lassen. Es gibt drei getrennte Links.

- Zuschauer sehen nur die Anzeige mit Künstlernamen.
- Die Turnierleitung darf das freigegebene Turnier bearbeiten und sieht auch die bürgerlichen Namen. Diesen Link vertraulich halten. Auch auf dem zweiten Laptop öffnet „Beamer öffnen“ ein eigenes Zuschauerfenster.
- Die Handyansicht meldet Ergebnisse für aktive Spiele.

Die Übertragung erfolgt über lokales HTTP ohne Verschlüsselung. Bei einem Konflikt hat der Hauptlaptop Vorrang. „Freigabe beenden“ beendet alle Netzwerkzugänge. Die direkte Beameransicht funktioniert unabhängig davon. Die WLAN-Freigabe ersetzt keine Sicherung der Daten am Hauptlaptop.

Nach dem Build prüft `node tests/displays.js` das Zusammenspiel der beiden Leitungsfenster, der lokalen Projektion und des Zuschauerlinks.











