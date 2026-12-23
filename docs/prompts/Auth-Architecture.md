

# Auth-Architektur – Zusammenfassung und offene Aufgaben

## 1. Ziel und Architekturgrundlagen

Die Authentifizierung ist Bestandteil der User-Domäne und wird unabhängig von der Account-Verwaltung umgesetzt.

Die Implementierung folgt den Architekturprinzipien des Projekts:

- Clean Architecture
- Vertical Slices
- Abhängigkeiten zeigen von der Infrastruktur zur Application-/Domain-Schicht.
- Die Application Layer kennt keine Drizzle- oder MySQL-Implementierungsdetails.
- Datenbankzugriffe erfolgen ausschließlich über Repository-Ports.
- Abhängigkeiten wie Clock, TokenService und PasswordHasher werden injiziert.

Die Authentifizierung soll zunächst lokale E-Mail-/Passwort-Anmeldung unterstützen. Google- und Discord-Anmeldung sind als spätere Erweiterungen vorgesehen.

### User- und Account-Modell

Ein User ist unabhängig von einem Account.

- Ein User kann Mitglied mehrerer Accounts sein.
- Ein Account kann mehrere User enthalten.
- Die Zuordnung erfolgt ausschließlich über `account_memberships`.
- `accounts.ownerUserId` verweist auf den Account-Eigentümer.
- Der Eigentümer besitzt zusätzlich eine Membership mit der Rolle `owner`.
- Die Account-Erstellung muss Account und Owner-Membership atomar anlegen.

**Entscheidung:** `accountId` wird aus `users` entfernt.

---

## 2. Token- und Session-Konzept

Es werden drei unterschiedliche Token-Arten verwendet:

| Token | Gültigkeit | Zweck |
|---|---:|---|
| Access Token | 15 Minuten | Authentifizierung von API-Anfragen |
| Refresh Token | 30 Tage | Erneuerung des Access Tokens |
| Password Reset Token | 30 Minuten | Einmalige Passwortzurücksetzung |

### JWT

Für JWT wird `hono/jwt` verwendet.

Die Claims enthalten:

- `sub`: öffentliche User-UUID
- `jti`: öffentliche Session-UUID
- `tokenType`: `access` oder `refresh`
- `iat` und `exp`
- Issuer und Audience

Access- und Refresh-Token enthalten beide User- und Session-Identität.

### Refresh-Token-Rotation

Refresh Tokens werden nicht im Klartext gespeichert.

- Speicherung ausschließlich als SHA-256-Hash.
- Bei jeder Erneuerung wird der bisherige Token verbraucht.
- Ein neuer Refresh Token wird ausgestellt und dessen Hash gespeichert.
- Bereits verbrauchte Tokens werden zur Replay-Erkennung aufbewahrt.
- Bei Replay wird die gesamte Session widerrufen.
- Ein unbekannter Token-Hash darf nicht automatisch eine Session widerrufen.

Die Prüfung, der Verbrauch des alten Tokens und das Einfügen des neuen Tokens erfolgen innerhalb einer Datenbanktransaktion.

Bei parallelen Refresh-Anfragen mit demselben Token darf nur eine Anfrage erfolgreich sein. Die zweite Anfrage führt gemäß der festgelegten Sicherheitsstrategie zur Session-Widerrufung. Der Client muss deshalb parallele Refresh-Anfragen durch Single-Flight-Mechanismen vermeiden.

### Sessions

Eine Session gehört zu genau einem User.

Sie enthält:

- öffentliche Session-UUID
- interne User-ID
- optional eine Trusted-Device-ID
- Ablaufzeitpunkt
- Zeitpunkt der letzten Verwendung
- Widerrufszeitpunkt

Trusted Devices werden unabhängig von Sessions verwaltet. Ein Gerät kann mehrere Sessions besitzen.

---

## 3. Passwort- und Token-Sicherheit

### Passwort-Hashing

- Argon2id wird für Passwort-Hashes verwendet.
- Die ursprünglich festgelegten Parameter sind `m=19456`, `t=2`, `p=1` und eine Tag-Länge von 32 Byte.
- Passwörter werden niemals im Klartext gespeichert.
- Die Verifikation erfolgt über den `PasswordHasher`-Port.

### Token-Hashing

- Opaque Password-Reset-Tokens werden mit ausreichend Entropie erzeugt.
- Refresh- und Reset-Tokens werden ausschließlich als SHA-256-Hash gespeichert.
- Der Klartext-Token wird nur bei der Ausstellung bzw. Zustellung verwendet.
- Tokens dürfen niemals in Logs erscheinen.

### UUID-Konvertierung

Die Datenbank verwendet `BINARY(16)`.

Die vorhandenen Funktionen `uuidToBuffer()` und `bufferToUuid()` konvertieren UUIDs im normalen Byteformat ohne Byte-Swapping.

Interne numerische IDs bleiben von öffentlichen UUIDs getrennt.

---

## 4. Datenbankschema

Die Authentifizierung verwendet folgende Tabellen:

| Tabelle | Aufgabe |
|---|---|
| `users` | User-Identität und persönliche Daten |
| `users_local_credentials` | Lokale Passwort-Zugangsdaten |
| `users_external_identities` | Externe Identitäten wie Google und Discord |
| `auth_sessions` | Aktive und widerrufene Sessions |
| `auth_session_tokens` | Refresh-Token-Historie und Replay-Erkennung |
| `auth_trusted_devices` | Vertrauenswürdige Geräte |
| `auth_login_activities` | Protokollierung von Login-Versuchen |
| `auth_password_reset_tokens` | Passwort-Reset-Tokens |
| `account_memberships` | User-Account-Zuordnungen und Rollen |

### Besondere Beziehungen

- `users_local_credentials.userId` ist gleichzeitig Primary Key und Foreign Key auf `users.id`.
- `auth_sessions.userId` verweist auf `users.id`.
- `auth_session_tokens.sessionId` verweist auf `auth_sessions.id`.
- `auth_password_reset_tokens.userId` verweist auf `users.id`.
- `auth_login_activities.userId` und `deviceId` sind optional.

### Schema-Korrekturen

Noch umzusetzen bzw. zu prüfen:

1. `accountId` aus `users` entfernen.
2. `emailVerified` erhält einen Default von `0`, sofern neue User zunächst unbestätigt angelegt werden.
3. `displayName` muss mit dem Application-Port übereinstimmen. Der bisherige Port erlaubt `null`, während die ursprüngliche DB-Spalte `NOT NULL` ist.
4. In `authLoginActivities` fehlt noch der Unique Constraint auf `uuid`.
5. Unique Constraints und Fremdschlüssel müssen in der generierten Migration überprüft werden.

---

## 5. Application Layer: Ports und Use-Cases

### Vorgesehene Ports

| Port | Aufgabe |
|---|---|
| `UserRepository` | User suchen und erstellen |
| `LocalCredentialsRepository` | Passwort-Zugangsdaten lesen und aktualisieren |
| `RegistrationRepository` | User und Credentials atomar registrieren |
| `SessionRepository` | Sessions erstellen, rotieren und widerrufen |
| `PasswordResetRepository` | Reset-Tokens erstellen und einlösen |
| `LoginActivityRepository` | Login-Versuche protokollieren |
| `PasswordHasher` | Passwort-Hashing und Verifikation |
| `TokenService` | JWT-Erstellung, -Verifikation und Token-Hashing |
| `OpaqueTokenGenerator` | Zufällige Reset-Tokens erzeugen |
| `PasswordResetNotifier` | Reset-Token zustellen |
| `Clock` | Zeitabhängigkeiten injizierbar machen |
| `UuidGenerator` | UUID-Erzeugung |

### Vorgesehene Use-Cases

| Use-Case | Aufgabe |
|---|---|
| `RegisterUser` | User und lokale Credentials registrieren |
| `LoginWithPassword` | E-Mail-/Passwort-Anmeldung |
| `RefreshSession` | Access- und Refresh-Token erneuern |
| `LogoutSession` | Einzelne Session widerrufen |
| `LogoutAllSessions` | Alle Sessions eines Users widerrufen |
| `RequestPasswordReset` | Passwort-Reset anfordern |
| `ResetPassword` | Passwort zurücksetzen und Sessions widerrufen |

### Wichtige Verhaltensregeln

**Login**

- Fehlermeldungen dürfen nicht offenlegen, ob eine E-Mail-Adresse existiert.
- Inaktive oder nicht verifizierte User dürfen entsprechend der später festgelegten Aktivierungsregel nicht angemeldet werden.
- Fehlgeschlagene und erfolgreiche Anmeldeversuche werden protokolliert.
- Bei unbekannten E-Mail-Adressen sollte eine Dummy-Passwortverifikation Timing-Unterschiede reduzieren.

**Registrierung**

- User und lokale Credentials werden atomar angelegt.
- E-Mail-Adressen werden vor dem Speichern normalisiert.
- E-Mail-Duplikate werden gezielt erkannt.
- Die Registrierung erstellt zunächst keinen Account und keine Session.

**Passwort-Reset**

- Die Antwort auf eine Reset-Anfrage ist unabhängig davon, ob ein User existiert.
- Der Reset-Token ist nur einmal verwendbar.
- Die Passwortänderung, das Markieren des Reset-Tokens als verwendet und das Widerrufen aller Sessions erfolgen atomar.
- Bei ungültigen oder abgelaufenen Tokens wird eine generische Fehlermeldung zurückgegeben.

---

## 6. Infrastruktur: aktueller Stand

### Crypto-Package

Vorgesehene Struktur:

```text
packages/infrastructure/crypto/
└── src/
    ├── argon2/
    │   ├── Argon2PasswordHasher.ts
    │   └── index.ts
    ├── jwt/
    │   ├── JwtTokenService.ts
    │   ├── token.constants.ts
    │   └── index.ts
    └── index.ts
```

Argon2id und JWT sind als Implementierungsansatz festgelegt. Die tatsächliche Fertigstellung und Testabdeckung müssen noch überprüft werden.

### Database-Package

Datenbankverbindung und Typisierung sind bereits vorhanden:

- `Database = MySql2Database<typeof schema>`
- `createDatabaseConnection()`
- `checkDatabaseConnection()`
- UUID-Konvertierung über `uuidToBuffer()` und `bufferToUuid()`

Die sechs relevanten Auth-Schema-Dateien wurden bereitgestellt und geprüft.

### Erste Repository-Implementierungen

Folgende Implementierungen wurden als Code vorbereitet:

- `DrizzleUserRepository`
  - `findByEmail()`
  - `findByUuid()`
  - `create()`

- `DrizzleLocalCredentialsRepository`
  - `findByUserId()`
  - `create()`
  - `updatePassword()`

Die Repositories verwenden Dependency Injection über den Konstruktor und erhalten eine gemeinsame `Database`-Instanz.

**Status:** Codevorschläge vorhanden, aber Kompilierung, Typkompatibilität und Tests sind noch nicht bestätigt.

---

# 7. Offene To-dos bis zur vollständigen Umsetzung

## Phase 1 – Schema und Grundlagen abschließen

- [ ] `accountId` aus `users` entfernen.
- [ ] `emailVerified`-Default festlegen und gegebenenfalls auf `0` setzen.
- [ ] Entscheidung über nullable `displayName` treffen und Schema/Ports angleichen.
- [ ] UUID-Unique-Constraint in `authLoginActivities` ergänzen.
- [ ] Drizzle-Migration erzeugen und prüfen.
- [ ] Migration auf einer Testdatenbank ausführen.
- [ ] Schema-Exports im `_index.ts` prüfen.
- [ ] Package-Exports für Database und Crypto überprüfen.

## Phase 2 – Erste Repositories fertigstellen

- [ ] `DrizzleUserRepository` implementieren und kompilieren.
- [ ] `DrizzleLocalCredentialsRepository` implementieren und kompilieren.
- [ ] Imports und Package-Exports korrigieren.
- [ ] Unit- bzw. Integrationstests für beide Repositories erstellen.
- [ ] UUID-Konvertierung in beide Richtungen testen.
- [ ] Verhalten bei nicht vorhandenen Usern und Credentials testen.
- [ ] Verhalten bei doppelten E-Mail-Adressen prüfen.

## Phase 3 – Registrierung implementieren

- [ ] `RegistrationRepository`-Port finalisieren.
- [ ] `DrizzleRegistrationRepository` implementieren.
- [ ] User und Credentials innerhalb einer Transaktion anlegen.
- [ ] Duplicate-Email-Fehler gezielt erkennen.
- [ ] `RegisterUser` implementieren.
- [ ] Passwort-Policy zentral definieren.
- [ ] E-Mail-Normalisierung festlegen und umsetzen.
- [ ] Registrierungs-Tests einschließlich Rollback erstellen.

## Phase 4 – Login und Session-Verwaltung

- [ ] `DrizzleLoginActivityRepository` implementieren.
- [ ] `DrizzleSessionRepository` implementieren.
- [ ] Session-Erstellung mit Refresh-Token-Hash atomar umsetzen.
- [ ] Refresh-Token-Rotation implementieren.
- [ ] `SELECT ... FOR UPDATE` für die erforderlichen Sperren einsetzen.
- [ ] Replay-Erkennung implementieren.
- [ ] Sicherstellen, dass Replay-Widerrufungen committed werden.
- [ ] Verhalten bei unbekannten, abgelaufenen und widerrufenen Tokens testen.
- [ ] `LoginWithPassword` implementieren.
- [ ] `RefreshSession` implementieren.
- [ ] `LogoutSession` implementieren.
- [ ] `LogoutAllSessions` implementieren.
- [ ] Clock-Injektion in allen Use-Cases sicherstellen.

## Phase 5 – Passwort-Reset implementieren

- [ ] `DrizzlePasswordResetRepository` implementieren.
- [ ] Transaktionale Erstellung und Ersetzung aktiver Reset-Tokens umsetzen.
- [ ] Transaktionale Einlösung eines Reset-Tokens implementieren.
- [ ] Passwortänderung und Session-Widerruf atomar ausführen.
- [ ] `RequestPasswordReset` implementieren.
- [ ] `ResetPassword` implementieren.
- [ ] `OpaqueTokenGenerator` implementieren.
- [ ] `PasswordResetNotifier` implementieren.
- [ ] E-Mail-Versand integrieren.
- [ ] Fehlerbehandlung bei fehlgeschlagenem E-Mail-Versand festlegen.
- [ ] Tests für Einmalverwendung, Ablaufzeit und parallele Einlösung erstellen.

## Phase 6 – E-Mail-Verifizierung und Aktivierung

- [ ] Konzept für E-Mail-Verifizierung festlegen.
- [ ] Verifizierungs-Token und Persistierung ergänzen.
- [ ] `VerifyEmail`-Use-Case implementieren.
- [ ] Aktivierungsregeln für User festlegen.
- [ ] Verhalten bei nicht verifizierten und deaktivierten Usern testen.

**Wichtig:** Das bisherige Schema setzt `isActive` standardmäßig auf `0` und `emailVerified` ist ebenfalls standardmäßig `0`. Ohne einen Verifizierungs- und Aktivierungsprozess können neu registrierte User nicht regulär angemeldet werden, sofern der Login diese Zustände berücksichtigt.

## Phase 7 – HTTP/API-Integration

- [ ] Auth-Routen in der API anlegen.
- [ ] Request- und Response-DTOs definieren.
- [ ] Zod-Validierung implementieren.
- [ ] Login-, Registrierungs- und Reset-Endpunkte anbinden.
- [ ] JWT-Middleware implementieren.
- [ ] Access-Token-Claims validieren.
- [ ] Logout-Endpunkte anbinden.
- [ ] Einheitliche Fehlerantworten und HTTP-Statuscodes festlegen.
- [ ] Rate Limiting für Login, Registrierung und Passwort-Reset implementieren.
- [ ] CSRF- und Cookie-Konzept für Refresh-Tokens festlegen, falls Tokens über Cookies transportiert werden.

## Phase 8 – Trusted Devices und externe Identitäten

- [ ] Trusted-Device-Repository implementieren.
- [ ] Geräteerkennung und Gerätebindung umsetzen.
- [ ] Gerätewiderruf implementieren.
- [ ] Repository für externe Identitäten implementieren.
- [ ] Google-OIDC-Anmeldung integrieren.
- [ ] Discord-OAuth2-Anmeldung integrieren.
- [ ] Verknüpfung externer Identitäten mit bestehenden Usern absichern.

Diese Phase ist für die erste lokale Authentifizierung nicht zwingend erforderlich.

## Phase 9 – Tests, Sicherheit und Betrieb

- [ ] Unit-Tests für Use-Cases erstellen.
- [ ] Integrationstests mit echter MySQL-Testdatenbank erstellen.
- [ ] Transaktions- und Rollback-Verhalten testen.
- [ ] Parallelität bei Refresh- und Reset-Anfragen testen.
- [ ] JWT-Ablauf, Issuer und Audience testen.
- [ ] Argon2id-Hashing und Verifikation testen.
- [ ] Token-Hashes und Replay-Erkennung testen.
- [ ] Keine Tokens, Passwörter oder sensiblen Daten protokollieren.
- [ ] Rate Limiting und Missbrauchsschutz testen.
- [ ] Konfiguration und Secrets für Docker/Deployment prüfen.
- [ ] Graceful Shutdown und Datenbankverbindung berücksichtigen.

---

# 8. Definition of Done

Die Authentifizierung gilt als vollständig umgesetzt, wenn:

1. User registriert und ihre E-Mail-Adresse verifiziert werden können.
2. Passwörter sicher mit Argon2id gespeichert und geprüft werden.
3. Login und JWT-basierte API-Authentifizierung funktionieren.
4. Access- und Refresh-Tokens korrekt ausgestellt und erneuert werden.
5. Refresh-Token-Replay erkannt und die betroffene Session widerrufen wird.
6. Einzelne und sämtliche Sessions eines Users widerrufen werden können.
7. Passwort-Reset sicher, einmalig und atomar funktioniert.
8. Login-Aktivitäten nachvollziehbar protokolliert werden.
9. Die API alle Auth-Funktionen über validierte Endpunkte bereitstellt.
10. Integrationstests die kritischen Sicherheits- und Transaktionsabläufe abdecken.
11. User und Accounts unabhängig voneinander verwaltet werden.
12. Alle Infrastrukturimplementierungen die definierten Application-Ports erfüllen.

**Empfohlene nächste Arbeit:** Zuerst Phase 1 abschließen und anschließend die beiden vorbereiteten Repositories aus Phase 2 kompilieren und testen. Danach folgt `DrizzleRegistrationRepository`, da es die Grundlage für den vollständigen Registrierungsablauf bildet.

