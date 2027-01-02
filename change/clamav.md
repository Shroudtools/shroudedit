# Umstellung der Dateiprüfung auf ClamAV

Stand: 02.01.2027. Die Anpassungen liegen im Quellcode und in der lokalen Infrastrukturvorlage. Sie sind damit noch nicht auf dem Server veröffentlicht oder gestartet.

## Was geändert wurde

Der bisherige Scan-Worker sendet hochgeladene Dateien direkt über das ClamAV-Protokoll `INSTREAM` an einen eigenen Docker-Container. Die verpflichtende ClamAV-Prüfung benötigt keinen Token und übermittelt keine Dateien an VirusTotal. Optional kann die Moderation zusätzlich eine VirusTotal-Prüfung anfordern. ClamAV prüft unter anderem Windows-EXE-Dateien, Java-Dateien und unterstützte Archive, ohne die Programme auszuführen.

Die bestehenden Symbole, Farben, Download-Regeln, Warteschlangen, Moderationsentscheidungen und Benachrichtigungsabläufe bleiben erhalten. Das vorhandene Gesamtsymbol bleibt unverändert. Im Hover erscheinen die aktuellen Zustände der beteiligten Scanner. Die Moderation sieht weiterhin die Befunde und kann Fehlalarme wie bisher freigeben. Ein erfolgreich abgeschlossener ClamAV-Scan braucht dafür keinen externen Berichtslink.

```text
Upload → bestehender Dateispeicher → bestehende Kafka-Warteschlange
       → clamav-worker → clamav:3310 → gespeichertes Ergebnis
       → bestehende Download-Freigabe oder technische Moderation
```

ClamAV meldet ein Ergebnis einer einzelnen Engine. Eine optionale VirusTotal-Prüfung verwendet ausschließlich echte VirusTotal-Ergebnisse. Ein Scan ohne Fund ist keine Garantie für Schadsoftwarefreiheit.

## Geänderte Infrastrukturdateien

Produktionsvorlage unter Windows:

```text
A:\Gitea\pr_shroudedit\home\shroudedit\docker\shroudedit\docker-compose.yml
A:\Gitea\pr_shroudedit\home\shroudedit\docker\shroudedit\.env.example
```

Zielverzeichnis auf dem Linux-Server:

```text
/home/shroudedit/docker/shroudedit
```

Die Compose-Datei enthält jetzt den Dienst `clamav` und den bisherigen Worker unter dem Namen `clamav-worker`. Der Worker verwendet dasselbe `API_IMAGE` wie die API und startet mit `--run-background-task clamav-file-scan`. Er wartet beim Start auf einen gesunden Scanner. Der Scanner ist nur mit dem internen Netz `backend` verbunden. Es gibt keinen öffentlichen Port, keinen Proxy-Host und keine zusätzliche Domain für ClamAV.

Das Volume `clamav-data` speichert die Signaturdatenbank unter `/var/lib/clamav`. FreshClam aktualisiert sie automatisch. Dafür braucht der Container ausgehenden Internetzugang und funktionierende DNS-Auflösung. Die hochgeladenen Dateien werden dabei nicht an die Signaturserver übertragen.

Auch die Entwicklungs-Compose-Datei im ShroudEdit-Repository sowie `apps/labrinth/.env.local` und `apps/labrinth/.env.docker-compose` wurden angepasst.

## Ressourcen

Für ClamAV sind 4 GiB RAM als Containerlimit vorgesehen, zusätzlich zum Speicher für API, Datenbanken und weitere Dienste. Signaturwechsel können vorübergehend mehr Speicher als der normale Leerlauf benötigen. Zwei Scan-Threads begrenzen die Parallelität. Bei Speicherproblemen die tatsächliche Auslastung prüfen und das Limit erhöhen.

Das Image ist auf die Versionslinie `clamav/clamav:1.5` eingestellt. Innerhalb dieser Linie bleiben Sicherheitsupdates möglich. Einen bewährten konkreten Digest kann man über `CLAMAV_IMAGE` festlegen. Signaturupdates laufen unabhängig vom Image-Update.

## Warteschlange und Durchsatz

Kafka beziehungsweise Redpanda bleibt die dauerhafte Warteschlange für viele Uploads. Die acht internen ClamAV-Warteplätze sind keine Grenze für die Zahl der wartenden Uploads. Ein Rust-Worker verarbeitet aktuell eine Datei nach der anderen. Der Scanner ist für zwei gleichzeitige Prüfungen konfiguriert, diese Parallelität wird durch den einzelnen Worker noch nicht ausgeschöpft. Das bestehende Kafka-Topic und seine Partitionierung werden nicht umgebaut.

Für die ClamAV-Pflichtprüfung gibt es keine externe Tagesquote. Bei optionalen VirusTotal-Aufträgen gilt weiterhin die separat konfigurierte Anbieterquote. Die tatsächlich erreichbaren Prüfungen pro Minute hängen von Dateigrößen, Archivinhalt, CPU, Speicher und Dateispeicher-Zugriffen ab. Der Durchsatz wurde mit diesem Setup noch nicht gemessen. Zusätzliche Worker allein garantieren bei der vorhandenen Topic-Partitionierung keine parallele Abarbeitung.

## Umgebung konfigurieren

Die bestehende produktive `.env` bearbeiten. Sie nicht mit `.env.example` überschreiben, da sie die vorhandenen Datenbank-, Speicher- und Mail-Zugangsdaten enthält.

```env
CLAMAV_IMAGE=clamav/clamav:1.5
CLAMAV_ADDRESS=clamav:3310
CLAMAV_CONNECT_TIMEOUT_SECONDS=5
CLAMAV_SCAN_TIMEOUT_SECONDS=180
CLAMAV_RETRY_INTERVAL_SECONDS=60
CLAMAV_MAX_SIGNATURE_AGE_HOURS=72
CLAMAV_DETECTION_THRESHOLD=1
```

| Variable                         | Verwendung                                                                                                                                                                        |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLAMAV_IMAGE`                   | Compose-Image des Scanners.                                                                                                                                                       |
| `CLAMAV_ADDRESS`                 | TCP-Ziel des Rust-Workers. Im Produktionsnetz `clamav:3310`, bei lokal laufendem Rust-Prozess `127.0.0.1:3310`. Kein `http://` voranstellen.                                      |
| `CLAMAV_CONNECT_TIMEOUT_SECONDS` | Maximale Dauer eines Verbindungsaufbaus.                                                                                                                                          |
| `CLAMAV_SCAN_TIMEOUT_SECONDS`    | Maximale Gesamtdauer einer Prüfung einschließlich Versionsabfrage und Übertragung.                                                                                                |
| `CLAMAV_RETRY_INTERVAL_SECONDS`  | Abstand für die Wiederaufnahme bereits übermittelter, noch nicht abgeschlossener Prüfungen. Neue Aufträge haben weiterhin bis zu fünf Versuche mit kurzen steigenden Wartezeiten. |
| `CLAMAV_MAX_SIGNATURE_AGE_HOURS` | Maximales Alter der vom Scanner gemeldeten Signaturdatenbank. Ältere Signaturen führen zu einem Scanfehler und keiner automatischen Freigabe.                                     |
| `CLAMAV_DETECTION_THRESHOLD`     | Muss `1` sein. Der ClamAV-Worker lehnt andere Werte beim Start ab. Die zentrale Auswertung berücksichtigt jeden ClamAV-Fund unabhängig von einer fehlerhaft höheren Einstellung.  |

Für den reinen ClamAV-Betrieb `VIRUSTOTAL_ENABLED=false` setzen. Bestehende VirusTotal-Quoten und `VIRUSTOTAL_MAX_ACTIVE_ANALYSES` können in der `.env` erhalten bleiben und werden bei einer späteren Aktivierung wieder verwendet. Ein API-Key ist für ClamAV nicht erforderlich.

`API_IMAGE` muss auf ein veröffentlichtes API-Image zeigen, das diese ClamAV-Änderungen enthält. Das Eintragen von `stable` lädt noch keine unveröffentlichten lokalen Änderungen. API und alle Worker sollten denselben Image-Stand verwenden. Auch das Frontend muss mit den neuen Bezeichnungen veröffentlicht werden.

## Optionale VirusTotal-Zweitprüfung

ClamAV bleibt immer die Pflichtprüfung. VirusTotal ist standardmäßig deaktiviert. Es gibt keinen zusätzlichen Worker, keinen zusätzlichen Docker-Dienst und kein zusätzliches Kafka-Topic. Die bestehende Infrastruktur und derselbe Freigabeprozess werden verwendet.

Für die bewusste Aktivierung in der bestehenden Server-`.env`:

```env
VIRUSTOTAL_ENABLED=true
VIRUSTOTAL_API_KEY=EIGENER_API_KEY
VIRUSTOTAL_REQUESTS_PER_MINUTE=4
VIRUSTOTAL_REQUESTS_PER_DAY=500
VIRUSTOTAL_POLL_INTERVAL_SECONDS=60
VIRUSTOTAL_MAX_ACTIVE_ANALYSES=100
VIRUSTOTAL_DETECTION_THRESHOLD=1
```

Die Werte müssen zur tatsächlich erlaubten API-Nutzung passen. Die kostenlose Public API erlaubt laut Anbieter keine Nutzung in kommerziellen Produkten oder Diensten. Anfragen für Uploads und Ergebnisabfragen zählen ebenfalls gegen die Quote. Vor der Aktivierung die [VirusTotal-API-Bedingungen](https://docs.virustotal.com/reference/public-vs-premium-api) berücksichtigen. Dateien und Berichte können durch VirusTotal weitergegeben werden, wie in den [Hinweisen zur Verarbeitung](https://docs.virustotal.com/docs/how-it-works) beschrieben.

API und gemeinsamen `clamav-worker` nach einer Änderung der Umgebung neu erstellen. Anschließend erscheint in der technischen Moderation die Textaktion „Zusätzlich mit VirusTotal prüfen“. Sie sendet den Auftrag an dieselbe Warteschlange. Ohne diese Aktion werden neue Uploads ausschließlich mit ClamAV geprüft. Das spätere Deaktivieren der Integration löscht keine vorhandenen VirusTotal-Ergebnisse oder Befunde. Der API-Key wird nicht an den Browser ausgegeben.

Eine laufende oder fehlgeschlagene optionale Prüfung verhindert eine bestandene ClamAV-Freigabe nicht. Ein ungeklärter oder als unsicher bestätigter VirusTotal-Fund sperrt dagegen den Download und verwendet die bestehende technische Moderation. Ein unauffälliger Scanner hebt einen Fund des anderen nicht auf. Manuelle Entscheidungen sind an den jeweiligen Scanner und Befund gebunden.

Eine Neuprüfung ersetzt nur den aktuellen Datensatz des angeforderten Scanners. Es gibt keine zusätzliche Ergebnis-Historie. Bestehende globale ClamAV-Fundentscheidungen ohne ursprüngliche Anbietergrenze werden bei der Migration für beide Anbieter übernommen. Neue Entscheidungen gelten nur für den gewählten Scanner. Während einer ClamAV-Neuprüfung bleibt die Pflichtprüfung ausstehend und der Download gesperrt. Während einer VirusTotal-Neuprüfung richtet sich die Freigabe nach ClamAV und anderen noch bestehenden aktuellen Befunden. Die Anzeige vergleicht keine alten Durchläufe. Bei mehreren Dateien entscheidet weiterhin der kritischste aktuelle Gesamtstatus der Version.

Der Hover nennt beide aktuellen Scannerzustände. Für VirusTotal ohne Auftrag steht „nicht angefordert“. Ein vorhandener VirusTotal-Berichtslink bleibt anklickbar. ClamAV stellt keinen externen Berichtslink bereit. Die Oberfläche lädt auch dann weiter nach, wenn ClamAV bestanden hat und eine angeforderte VirusTotal-Prüfung noch läuft.

Die Moderation zeigt pro Datei weiterhin eine Zeile. Darin wird der für die aktuelle Freigabe relevante Bericht angezeigt, bei einem ungeklärten Fund vorrangig dessen Bericht. Die beiden Scannerzustände stehen gemeinsam im Hover.

`VIRUSTOTAL_MAX_ACTIVE_ANALYSES` begrenzt wie bisher gleichzeitig übermittelte, noch offene VirusTotal-Analysen. Der Standardwert bleibt `100`. ClamAV wird dabei nicht mitgezählt. Erreicht VirusTotal die Grenze, bleibt der nächste Auftrag im Zustand `queued` und wird später automatisch fortgesetzt. Die Ergebnisabfrage verwendet wieder die konfigurierte Obergrenze statt eines fest eingetragenen Viererlimits. Bereits übermittelte Analysen werden vor zurückgestellten Uploads abgefragt.

Bei ausgeschöpfter Minuten- oder Tagesquote sowie HTTP `429` wird der Auftrag zurückgestellt, ohne einen Fehlversuch zu verbrauchen. Die bestehende Spalte `next_poll_at` speichert den nächsten Versuch. Derselbe Worker setzt ihn automatisch fort, auch nach einem Neustart. Die Tagesquote wird zum nächsten UTC-Tageswechsel erneut verfügbar. Ein angefangenes Uploadverfahren für Dateien über 32 MiB merkt sich seine Upload-URL im vorhandenen Scan-Datensatz, damit knappe Quoten nicht immer wieder nur für die URL-Abfrage verbraucht werden. Bei einem echten Uploadfehler wird die URL verworfen und bei Bedarf neu angefordert.

ClamAV-Aufträge bleiben während dieser Wartezeiten im selben Worker verarbeitbar. Während einer tatsächlich laufenden HTTP-Anfrage oder Dateiprüfung arbeitet der einzelne Worker weiterhin seriell. Echte Übertragungs- oder Anbieterfehler behalten die begrenzten Wiederholungen. Bei deaktivierter VirusTotal-Integration pausieren offene VirusTotal-Aufträge, vorhandene Ergebnisse und Befunde bleiben erhalten.

Vor dem Einspielen der Migration alle alten API- und Scan-Worker-Instanzen stoppen. Die frühere Software erwartet einen eindeutigen Datensatz nur nach Datei-ID und ist mit dem erweiterten Schlüssel nicht kompatibel. Ein Rückweg nach der Migration benötigt deshalb auch die vorherige Datenbanksicherung. Die alte und neue Software nicht gleichzeitig gegen dieselbe Datenbank starten.

## Scanner-Einstellungen in Compose

Die offizielle Container-Startdatei unterstützt `CLAMD_CONF_*`-Variablen. Deshalb braucht dieses Setup keine zusätzliche `clamd.conf` und keinen selbst gebauten Scanner-Container.

| Einstellung                                     | Wert und Zweck                                                                                                        |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `FRESHCLAM_CHECKS`                              | `12`, Prüfung auf Signaturupdates zwölfmal täglich.                                                                   |
| `TZ`                                            | `Etc/UTC`, einheitliche Zeitbasis für das gemeldete Signaturdatum.                                                    |
| `CLAMD_CONF_StreamMaxLength`                    | `128M`, Obergrenze für übertragene Dateiinhalte.                                                                      |
| `CLAMD_CONF_MaxFileSize`                        | `128M`, Obergrenze für einzelne Dateien. Das aktuelle Uploadlimit der Anwendung beträgt 95 MiB.                       |
| `CLAMD_CONF_MaxScanSize`                        | `512M`, begrenzte Gesamtmenge beim Entpacken eines Uploads.                                                           |
| `CLAMD_CONF_MaxRecursion`                       | `32`, maximale Verschachtelung beim Entpacken.                                                                        |
| `CLAMD_CONF_MaxFiles`                           | `10000`, maximale Zahl verarbeiteter Dateien pro Prüfung.                                                             |
| `CLAMD_CONF_MaxScanTime`                        | `120000`, Zeitlimit des Scanners in Millisekunden. Das Worker-Timeout ist größer gewählt.                             |
| `CLAMD_CONF_MaxThreads` / `CLAMD_CONF_MaxQueue` | `2` / `8`, begrenzte parallele Arbeit und Scanner-Warteschlange.                                                      |
| `CLAMD_CONF_AlertExceedsMax`                    | `yes`, überschrittene Prüflimits werden gemeldet.                                                                     |
| `CLAMD_CONF_AlertEncrypted`                     | `yes`, verschlüsselte unterstützte Archive und Dokumente werden gemeldet.                                             |
| `CLAMD_CONF_FailIfCvdOlderThan`                 | `3`, beim Scannerstart zu alte Signaturdatenbanken ablehnen. Der Worker prüft das Alter zusätzlich bei jeder Prüfung. |

Eine leere, beschädigte oder unerwartete Scannerantwort, ein Timeout, ein Verbindungsfehler sowie gemeldete Entpack- oder Verschlüsselungsgrenzen werden nicht als sauber bewertet. Die Datei bleibt ohne automatische Download-Freigabe. Nach Behebung der Ursache kann die Moderation die Prüfung erneut starten. Für Befunde funktioniert die bestehende manuelle Entscheidung weiterhin.

## Bestehenden Server umstellen

Alle folgenden Befehle auf dem Linux-Server ausführen. Die Änderungen an API, Frontend und Infrastruktur zuerst über die üblichen Veröffentlichungswege bereitstellen. Dieses Dokument führt kein Deployment automatisch aus.

### 1. Konfiguration sichern und alte API-Prozesse stoppen

Noch mit der bisherigen Compose-Datei:

```bash
cd /home/shroudedit/docker/shroudedit
umask 077
cp -p docker-compose.yml docker-compose.before-clamav.yml
cp -p .env .env.before-clamav
docker compose stop api search-worker mail-worker server-ping-worker analytics-cache-worker
docker compose stop virustotal-worker
docker compose rm -f virustotal-worker
```

Wenn der alte VirusTotal-Worker nie eingerichtet wurde, dessen beide Befehle überspringen. Bei einem bereits auf ClamAV umgestellten Server stattdessen `docker compose stop clamav-worker` ausführen. Weitere API-Replikate und Scan-Worker ebenfalls stoppen. Vor dem folgenden API-Start eine aktuelle wiederherstellbare Datenbanksicherung erstellen. Laufende Scans bleiben in PostgreSQL und Kafka erhalten. Keine Datenbank-Volumes oder Kafka-Topics löschen.

### 2. Neue Compose-Datei übernehmen und `.env` ergänzen

Die aktualisierte `docker-compose.yml` aus dem oben genannten Infrastrukturverzeichnis auf den Server übernehmen. Die bestehende `.env` um die oben aufgeführten ClamAV-Werte ergänzen. Für den reinen ClamAV-Betrieb `VIRUSTOTAL_ENABLED=false` setzen. Bestehende VirusTotal-Quoten und die Obergrenze offener Analysen beibehalten. Für die optionale Zweitprüfung den vorherigen Abschnitt verwenden.

```bash
nano .env
docker compose config --quiet
```

Bei einer Fehlermeldung die Konfiguration zuerst korrigieren. `docker compose config` ohne `--quiet` kann aufgelöste Zugangsdaten ausgeben.

### 3. Scanner starten

```bash
docker compose pull clamav
docker compose up -d --wait --wait-timeout 900 clamav
docker compose ps clamav
docker compose exec clamav clamdscan --version
```

Der erste Start kann mehrere Minuten dauern, insbesondere beim erstmaligen Laden der Signaturdatenbank. Erst nach erfolgreichem Healthcheck mit dem Worker fortfahren. Bei Problemen:

```bash
docker compose logs --since 15m clamav
docker stats --no-stream
```

### 4. API und Worker auf denselben neuen Stand bringen

```bash
docker compose pull api clamav-worker search-worker mail-worker server-ping-worker analytics-cache-worker
docker compose up -d api clamav-worker search-worker mail-worker server-ping-worker analytics-cache-worker
docker compose ps
docker compose logs --since 10m clamav-worker
```

Der API-Start führt weiterhin die vorhandenen Migrationen aus. Die Migration `20270104000000_optional_virustotal.sql` ergänzt die bestehenden Tabellen um den Scanner als Teil des Schlüssels. Pro Datei und Scanner gibt es genau einen aktuellen Datensatz. Vorhandene Ergebnisse werden anhand ihrer Analyse-ID zugeordnet. Der neue Worker verarbeitet wartende Aufträge und nimmt unterbrochene `submitted`-Prüfungen mit ClamAV wieder auf. Bereits abgeschlossene alte VirusTotal-Berichte und ihre Moderationsentscheidungen bleiben erhalten. Dateien mit ausschließlich historischen VirusTotal-Ergebnissen benötigen zusätzlich eine ClamAV-Pflichtprüfung und bleiben bis dahin ohne automatische Download-Freigabe. Der bestehende Backfill fordert diese Prüfungen schrittweise an. Ein gewünschter erneuter Scan einer solchen Datei wird über die bestehende Aktion in der technischen Moderation gestartet.

### 5. Funktion nach der Veröffentlichung kontrollieren

Im Frontend die Hover-Texte und die technische Moderation prüfen. Ein neuer Upload muss zunächst warten und nach einem vollständigen Scan ohne Fund freigegeben werden. Ein Fund muss weiterhin die technische Prüfung auslösen. Eine manuelle Freigabe muss weiterhin den bisherigen blauen Status erzeugen.

Die praktische Abnahme sollte außerdem eine harmlose EXE, JAR und ZIP, einen EICAR-Prüffall, ein verschlüsseltes Archiv und einen nicht erreichbaren Scanner abdecken. EICAR ist eine künstliche Testdatei, kein Beleg für die allgemeine Erkennungsrate. Keine echten Schadprogramme dafür herunterladen oder ausführen. Neue Projekte und Versionen für die Abnahme über das Frontend erstellen.

## Lokale Entwicklung

Für eine lokal gestartete Rust-API genügt zunächst der Scanner:

```bash
docker compose up -d --wait --wait-timeout 900 clamav
```

In `apps/labrinth/.env` die Werte aus `.env.local` übernehmen, insbesondere `CLAMAV_ADDRESS=127.0.0.1:3310`. Vorhandene andere Einstellungen beibehalten. Den Worker aus `apps/labrinth` starten:

```bash
cargo run -p labrinth -- --run-background-task clamav-file-scan
```

Für API und Worker innerhalb der Entwicklungs-Compose-Umgebung:

```bash
docker compose --profile with-labrinth --profile with-clamav up -d clamav labrinth clamav-worker
```

Hier verwendet der Worker `apps/labrinth/.env.docker-compose` mit `CLAMAV_ADDRESS=clamav:3310`. Das benötigte lokale API-Image vorher mit dem vorhandenen Entwicklungs-Build erstellen. Nur in der Entwicklungs-Compose-Datei ist Port 3310 an `127.0.0.1` des Hosts gebunden.

## Updates, Fehlerbehebung und Rückweg

Signaturupdates erledigt FreshClam automatisch. Für ein Scanner-Image-Update:

```bash
docker compose pull clamav
docker compose up -d --wait --wait-timeout 900 clamav
```

Bei Signaturdownload-Fehlern Internetzugang, DNS, Serverzeit und mögliche Downloadbegrenzungen prüfen. Bei `signature database is too old` zuerst die Updates reparieren. Bei `INSTREAM size limit exceeded` die Größenlimits von Anwendung und Scanner vergleichen. Bei Speicherabbrüchen die RAM-Auslastung während eines Signaturwechsels prüfen. Fehlgeschlagene Dateien nach Behebung der Ursache in der Moderation erneut prüfen lassen.

Für einen Rückweg API und gemeinsamen `clamav-worker` stoppen. Nach Einspielen der optionalen VirusTotal-Migration zusätzlich die vorherige Datenbanksicherung wiederherstellen. Anschließend die gesicherten Konfigurationen und den vorherigen konkreten API-Image-Stand wiederherstellen und die vorherigen Dienste starten. Die alte `.env` wird dann wieder benötigt. Ein Rückwechsel führt wieder zu externen VirusTotal-Übermittlungen. Während der Umstellung keinen alten und neuen Scan-Worker gleichzeitig betreiben.

Die historischen SQL-Tabellen, Kafka-Topics, Consumer-Gruppe, internen API-Pfade und gespeicherten Benachrichtigungstypen mit `virustotal` im technischen Namen bleiben zur Kompatibilität bestehen. Das vermeidet einen Umbau bestehender Daten und offener Nachrichten. Der optionale VirusTotal-Client wird nur bei aktivierter Integration verwendet. Die Pflichtprüfung verwendet `CLAMAV_*`. Der gemeinsame Worker startet weiterhin mit `clamav-file-scan` und verarbeitet beide Scanner über denselben Kafka-Consumer. Der alte Aufgabenname bleibt als Alias akzeptiert.

Der Scanner verändert nicht das vorhandene Speicher- und CDN-Berechtigungsmodell. Die bestehende Download-Freigabe der Anwendung bleibt bestehen. Ein öffentlicher Speicherort wird durch diese Umstellung nicht nachträglich privat.

## Quellen

- [Offizielle ClamAV-Docker-Dokumentation](https://docs.clamav.net/manual/Installing/Docker.html)
- [ClamD-Protokoll und INSTREAM](https://docs.clamav.net/manual/Usage/ClamdProtocol.html)
- [Offizielle Container-Startdatei mit CLAMD_CONF-Unterstützung](https://github.com/Cisco-Talos/clamav-docker/blob/main/clamav/1.5/alpine/scripts/docker-entrypoint.sh)
- [ClamAV-Konfigurationsoptionen](https://github.com/Cisco-Talos/clamav/blob/main/etc/clamd.conf.sample)
