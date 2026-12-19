# Auto-weiter nach Nutzungslimit

Datum: 19.12.2026. Status: Kurz-Spec zur Prüfung; noch kein Implementierungsauftrag.

## Absicht

Mario ist nicht am Rechner, ein Agent läuft ins Nutzungslimit (z. B. das 5-Stunden-Fenster) und bleibt stehen. Die Prompt Bar soll ihn nach Ablauf des Limits automatisch mit „weiter“ fortsetzen lassen, damit die Arbeit ohne Anwesenheit weiterläuft.

## Ziele

- Ein Schalter `⏱ Auto-weiter` in der Leiste, an/aus. Gilt für alle Agenten.
- Solange er an ist: alle 15 min jeden Agenten prüfen. Agenten im Limit bekommen `weiter` mit Enter.
- Funktioniert agentenunabhängig (Claude Code, Codex, pi …), soweit deren Limit-Meldung „limit“ oder „quota“ enthält.
- Läuft ein Agent später erneut ins Limit, greift der Schalter wieder, solange er an ist.

## Nicht-Ziele

- Keine Auswertung der Reset-Uhrzeit.
- Keine Persistenz: Herdr beenden oder Mod neu laden beendet den Timer (vom Benutzer ausdrücklich akzeptiert).
- Keine Einstellung für Intervall, Text oder Stichwörter in der Oberfläche.
- Keine Auswahl einzelner Agenten.

Anti-Ziele: Ein fertiger Agent darf kein „weiter“ bekommen. Ein Agent im Zustand `blocked` (wartet auf Freigabe) darf nie etwas bekommen, damit keine Rückfrage versehentlich beantwortet wird. „weiter“ darf nicht doppelt gesendet werden (auch nicht nach schnellem Aus-/Einschalten). Die Leiste läuft nur einmal im Fenster (Benutzer bestätigt).

## Erkennung „im Limit“

Ein Agent aus `agents()` gilt als im Limit, wenn beides zutrifft:

1. `status` ist `idle` oder `done` (nicht `working`, nicht `blocked`).
2. `hc read <address> --lines 20` enthält `limit` oder `quota` (Groß-/Kleinschreibung egal).

Dann: `hc send <address> "weiter"` (wie die bestehende `run`-Aktion). Arbeitet der Agent beim nächsten Durchlauf wieder, passiert nichts mehr.

Restrisiko (bekannt): Steht in den letzten Zeilen eines fertigen Agenten zufällig „limit“ (z. B. „Rate-Limit eingebaut“), bekommt er ein „weiter“.

## Betrachtete Ansätze

| Ansatz                     | Abwägung                                                                                             |
| -------------------------- | ---------------------------------------------------------------------------------------------------- |
| Ein Schalter für alle      | Gewählt. Einfachste Bedienung, deckt mehrere Agenten und wiederholte Limits ab.                      |
| Pro Agent scharf schalten  | Mehr Kontrolle, aber Zustand pro Agent merken und anzeigen.                                          |
| Immer an, ohne Schalter    | Noch einfacher, sendet aber auch, wenn Mario am Platz ist und das Limit selbst sieht.                 |
| Reset-Uhrzeit auslesen     | Verworfen: Wortlaut und Zeitformat je Agent/Version verschieden, Parser bricht bei Textänderungen.   |
| Nur Zustand, ohne Stichwort | Verworfen: würde auch fertige Agenten weitermachen lassen.                                           |

## Claudes Festlegungen (vom Benutzer zu prüfen)

- Intervall 15 min, Text `weiter`, letzte 20 Zeilen (das Eingabefeld unten belegt bei TUI-Agenten mehrere Zeilen, 5 wären zu wenig).
- Standard nach Laden: aus.
- Erster Durchlauf sofort beim Einschalten, danach alle 15 min.
- Button am Ende der Kategorie-Zeile; aktiv dargestellt wie der aktive Kategorie-Tab.
- Fehler beim Lesen/Senden: Benachrichtigung wie bei `run`, Timer läuft weiter.

## Offen für den Umsetzer

- Mit echter `hc read`-Ausgabe eines limitierten Agenten prüfen, dass die Meldung in den letzten 20 Zeilen steht und keine Statuszeile dauerhaft „limit“ zeigt.
- Erkennungslogik als reine Funktion in `prompts.js` mit Unit-Test.
