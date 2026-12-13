// @ts-check

/**
 * @typedef {Object} Prompt
 * @property {string} id Stable prompt identifier.
 * @property {string} label Button label.
 * @property {"paste" | "run"} action How the prompt is delivered.
 * @property {string} text Prompt text, including intentional whitespace.
 */

/**
 * @typedef {Object} PromptGroup
 * @property {string} id Stable group identifier.
 * @property {string} label Group label for future navigation.
 * @property {Prompt[]} prompts Prompts in display order.
 */

/**
 * @typedef {Object} PromptCatalog
 * @property {PromptGroup[]} groups Groups in display order.
 */

/** @type {PromptCatalog} */
const catalog = {
  groups: [
    {
      id: "general",
      label: "Allgemein",
      prompts: [
        {
          id: "improve-prompt",
          label: "Prompt verbessern",
          action: "paste",
          text: `Verbessere diesen Benutzer-Prompt, damit er für einen Coding-Assistenten klarer und besser umsetzbar ist.

Anweisungen:

1. Erweitere vage Anfragen zu konkreten, umsetzbaren Anweisungen
2. Ergänze relevanten Kontext aus der Aufgabe und den Namen der geänderten Dateien
3. Kläre mehrdeutige Begriffe oder Anforderungen
4. Gliedere den Prompt übersichtlich, wo es passt mit nummerierten Schritten
5. Behalte die ursprüngliche Absicht bei – ändere nicht, was der Benutzer erreichen will
6. Fasse dich kurz – keine unnötige Ausführlichkeit

Ausgabeformat:

Gib NUR den verbesserten Prompt-Text zurück, fertig zum Senden an den Coding-Assistenten.
Füge keine Erklärungen oder Meta-Kommentare um den Prompt herum hinzu.
Ändere noch nichts.`,
        },
        {
          id: "brainstorming",
          label: "brainstorming",
          action: "paste",
          text: `brainstorming. Ändere noch nichts.`,
        },
        {
          id: "spec",
          label: "spec",
          action: "paste",
          text: `erstelle die spec`,
        },
        {
          id: "plan",
          label: "plan",
          action: "paste",
          text: `erstelle einen plan`,
        },
        {
          id: "native",
          label: "native",
          action: "paste",
          text: `native umsetzten, eigener branch und worktree, spec und plan darein einchecken, go`,
        },
        {
          id: "subagent",
          label: "subagent",
          action: "paste",
          text: `subagent driven umsetzten, eigener branch und worktree, spec und plan darein einchecken, go`,
        },
        {
          id: "german",
          label: "deutsch",
          action: "paste",
          text: `Code und Kommentare auf englisch. chat, spec und plan auf deutsch.`,
        },
        {
          id: "git-status",
          label: "git status",
          action: "run",
          text: `git status`,
        },
        {
          id: "herdr-job",
          label: "herdr job",
          action: "paste",
          text: `Starte für die oben genannte TODO-ID eine Brainstorming-Sitzung:

1. Suche in TODO.md im Repo-Root den Eintrag "- [ ] <ID> ..." und nimm ihn
   mit allen eingerückten Unterpunkten wörtlich. Gibt es die ID nicht oder ist
   sie schon abgehakt, brich ab und sag es mir.
2. Starte mit hc eine neue Claude-Sitzung im Repo-Root:
   hc run --bg --name <id-kleingeschrieben> --cwd "<Repo-Root>" --outlive-parent claude
3. Schicke ihr mit hc send diesen Prompt, wobei <EINTRAG> der kopierte Eintrag ist:

   /brainstorming

   Aufgabe aus TODO.md (<ID>):

   <EINTRAG>

   Arbeite diesen Punkt im Brainstorming mit mir aus und schreib am Ende
   die Spec. Noch keinen Code schreiben. Wenn die Spec steht, ergänze den
   Eintrag in TODO.md um " - Spec: <Pfad>" und ändere sonst nichts an der Datei.

4. Prüfe mit hc read, ob der Prompt angekommen ist und die Sitzung arbeitet.
   Antworte mir dann nur mit dem Sitzungsnamen und "hc attach <name>".`,
        },
        {
          id: "handover",
          label: "handover",
          action: "paste",
          text: `Erstelle eine Übergabe für einen neuen Chat, damit ich dort nahtlos weiterarbeiten kann. Halte fest:
- Ziel und aktueller Stand
- Anforderungen und Einschränkungen
- Getroffene Entscheidungen mit Begründung
- Bereits erledigte Arbeiten und relevante Ergebnisse
- Offene Fragen, bekannte Probleme und nächste Schritte
- Wichtige Dateien, Links und technische Details
Verwende den gesamten bisherigen Verlauf. Kennzeichne Unsicherheiten und überholte Ansätze. Formuliere die Übergabe so, dass der neue Chat ohne den ursprünglichen Verlauf weiterarbeiten kann. Füge am Ende einen konkreten Arbeitsauftrag für den nächsten Schritt hinzu.`,
        },
        {
          id: "migrate-to-bun",
          label: "migrate to bun",
          action: "paste",
          text: `Analysiere dieses Repository und erarbeite einen konkreten Plan zur Modernisierung des Dienstes.

Zielstack:
- Bun statt Node.js als Runtime
- Hono als HTTP-Framework
- Zod mit OpenAPI-Integration für Validierung und API-Dokumentation
- pnpm als Paketmanager
- Oxfmt für Formatierung
- Oxlint für statische Codeanalyse
Untersuche zuerst Architektur, Abhängigkeiten, Tests, Scripts sowie Docker-, CI- und Deployment-Konfiguration.

Beantworte anschließend:
1. Welche Änderungen sind für die Migration erforderlich? Prüfe insbesondere Bun-Kompatibilität, verwendete Node.js-APIs und native Abhängigkeiten.
2. Welche Abhängigkeiten sollten aktualisiert, entfernt oder ersetzt werden? Nenne konkrete Pakete, geeignete Versionen und begründe jede Empfehlung anhand ihrer Verwendung im Projekt.
3. Wie lassen sich Validierung und OpenAPI-Dokumentation aus gemeinsamen Zod-Schemas ableiten?
4. Welche zusätzlichen Modernisierungen bringen einen nachvollziehbaren Nutzen, etwa bei Tests, Fehlerbehandlung, Logging, Konfiguration oder Deployment?
5. Welche Anpassungen benötigen package.json, Lockfile, Formatter-/Linter-Konfiguration und Git-Hooks?
Trenne notwendige Änderungen von optionalen Verbesserungen. Bewerte Nutzen, Aufwand, Risiken und mögliche Breaking Changes. Prüfe aktuelle Versions- und Kompatibilitätsangaben anhand offizieller Quellen.

Erstelle einen schrittweisen Migrationsplan mit betroffenen Dateien und überprüfbaren Abnahmekriterien. Bestehende Funktionen und API-Verträge sollen erhalten bleiben; kennzeichne erforderliche Abweichungen ausdrücklich.

Ändere zunächst keine Dateien. Analyse und Plan auf Deutsch, Code und Code-Kommentare auf Englisch.`,
        },
      ],
    },
  ],
};

export default catalog;
