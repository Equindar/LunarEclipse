Standard- & Prozess-Phasen

• init / setup / install: Für die erstmalige Einrichtung (z. B. Datenbank-Migrationen, Erstellen von Verzeichnissen oder Laden initialer Konfigurationen).
• start / boot / run: Für den eigentlichen Start der Hauptanwendung oder von Hintergrund-Workern (oft getrennt vom reinen bootstrap, das nur Abhängigkeiten lädt).
• ready / mounted: Wird ausgeführt, sobald alle Dienste erfolgreich gestartet wurden und die Anwendung bereit ist, Anfragen entgegenzunehmen.
• stop / terminate / teardown: Für das kontrollierte Beenden einzelner Dienste oder das Aufräumen von Ressourcen vor dem endgültigen shutdown.
• restart / reload: Zum Neuladen von Konfigurationen oder Neustarten von Prozessen ohne kompletten Systemausfall (Zero-Downtime).

Betrieb & Wartung (Operations)

• health / healthcheck / ping: Endpunkte oder Skripte für Monitoring-Systeme (z. B. Kubernetes Liveness/Readiness Probes), um den Status der App zu prüfen.
• maintenance: Logik zum Aktivieren oder Deaktivieren eines Wartungsmodus.
• migrate / upgrade / update: Skripte, die bei Versionssprüngen oder Deployments ausgeführt werden.
• cleanup / gc: Regelmäßige Aufräumarbeiten (z. B. Cache leeren, temporäre Dateien oder abgelaufene Sessions löschen).

Event- & Fehlerbehandlung

• error / crash / recover: Globale Fehlerbehandlung, Logging bei unerwarteten Abstürzen oder Wiederherstellungsroutinen.
• suspend / resume / pause: Relevant bei Mobile-Apps, Desktop-Anwendungen oder Serverless-Funktionen, wenn der Prozess pausiert und wieder aufgeweckt wird.
