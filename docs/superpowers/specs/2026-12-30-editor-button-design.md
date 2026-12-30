# Editor-Button

Datum: 30.12.2026. Status: freigegeben; Umsetzung nach Plan.

## Absicht

Mit einem Klick den Ordner des aktiven Terminals im Editor öffnen. Mario nutzt meist denselben Editor und wechselt selten.

## Verhalten

- Ein Button nur mit Icon, ganz links in der unteren Zeile (Kategorien). Er scrollt nicht mit.
- **Linksklick:** öffnet den aktuellen Ordner des aktiven Terminals im gemerkten Editor, bei Shells und Agenten.
- **Rechtsklick:** öffnet nach oben ein Menü der installierten Editoren, der gemerkte hat einen Haken. Eine Auswahl öffnet den Ordner sofort und merkt sich den Editor.
- **Editoren:** VS Code (`code`), RSCode (`rscode`), Zed (`zed`). Angezeigt wird nur, was über `PATH` gefunden wird.
- **Vorauswahl:** der erste gefundene Editor in dieser Reihenfolge; ebenso, wenn der gemerkte nicht mehr installiert ist. Ohne gefundenen Editor erscheint kein Button.
- **Merken:** eine Auswahl für alle Projekte, bleibt nach einem Neustart erhalten.
- **Tooltip und Name für Screenreader:** „In VS Code öffnen · Rechtsklick: Editor wechseln“, mit dem jeweiligen Editor.
- **Fehler:** Remote-Terminal, unbekannter Ordner oder fehlgeschlagener Start ergeben eine Benachrichtigung.

## Worktrees

Ein Worktree ist ein normaler Ordner und braucht keine Sonderbehandlung: Steht das Terminal darin, öffnet sich der Worktree, nicht das Haupt-Repo.

Grenze: Es zählt der Ordner, den Herdr für das Terminal meldet. Arbeitet ein Agent in einem Worktree, während sein Terminal weiter im Haupt-Repo steht, öffnet sich das Haupt-Repo. Aus einem Unterordner öffnet sich der Unterordner.

## Nicht-Ziele

- Keine Auswahl pro Projekt.
- Kein Öffnen von Remote-Ordnern über SSH.
- Keine weiteren Editoren, keine Einstellungen für Pfade.

Anti-Ziel: Bei einem Remote-Terminal darf nie ein gleichnamiger lokaler Ordner geöffnet werden.

## Betrachtete Ansätze

| Ansatz                            | Abwägung                                                                    |
| --------------------------------- | --------------------------------------------------------------------------- |
| Rechtsklick öffnet ein Menü       | Gewählt. Nur ein Icon, passt zu Herdrs Menüs; der Tooltip weist darauf hin. |
| Pfeil neben dem Icon              | Üblicher und leichter zu entdecken, belegt aber dauerhaft Platz.            |
| Rechtsklick wechselt zum nächsten | Weniger Code, zeigt aber nicht, welche Editoren es gibt.                    |

## Umsetzungshinweise

- Ordner: `focused().cwd`; ein angezeigtes Ersatzterminal (`shown`) hat wie bisher Vorrang. Auswahl: `shared`/`setShared`, von Herdr gespeichert.
- Logos für VS Code und Zed aus der ticket-handler-app (Simple Icons, CC0) als SVG-Dateien im Mod. RSCode bekommt ein eigenes schlichtes Icon.
- Ordnerpfade sind Daten und dürfen nie als Shell-Code ausgewertet werden, auch nicht mit Leerzeichen, `&` oder `%`.
- Am 30.12.2026 geprüft: Herdrs `exec` startet `.cmd`-Dateien über ihren vollen Pfad und gibt Leerzeichen, `&`, `%`, `^` und Umlaute unverändert weiter. Im Handtest offen: ob der Editor nach dem 30-s-Zeitlimit von `exec` weiterläuft.

## Prüfung

- Tests: Editor-Auswahl samt Rückfall, Ordner des Ersatzterminals, Ablehnung bei Remote-Terminals, Start mit Sonderzeichen im Pfad, Klick-Verhalten und Anzeige.
- Im laufenden Herdr: beide installierten Editoren, ein Worktree, ein Ordner mit Leerzeichen, ein Remote-Terminal und das Menü am unteren Rand.
- README um den Button ergänzen.
