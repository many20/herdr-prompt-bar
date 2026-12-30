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
2. Ergänze relevanten Kontext aus der Aufgabe und den Namen der betroffenen Dateien
3. Kläre mehrdeutige Begriffe oder Anforderungen aus dem Kontext. Erfinde keine Anforderungen dazu, markiere Unklares als offene Frage
4. Gliedere den Prompt übersichtlich, wo es passt mit nummerierten Schritten
5. Behalte die ursprüngliche Absicht bei – ändere nicht, was der Benutzer erreichen will
6. Nenne bei Umsetzungsaufgaben, woran man erkennt, dass sie fertig sind
7. Fasse dich kurz – keine unnötige Ausführlichkeit

Ausgabeformat:

Gib NUR den verbesserten Prompt-Text zurück, fertig zum Senden an den Coding-Assistenten.
Füge keine Erklärungen oder Meta-Kommentare um den Prompt herum hinzu.
Ändere noch nichts.`,
        },
        {
          id: "triage",
          label: "triage",
          action: "paste",
          text: `Zerlege das oben genannte Feature in einzelne, nacheinander umsetzbare Schritte.

1. Sieh dir zuerst den betroffenen Code an und kläre, was es schon gibt. Stelle Rückfragen nur, wenn die Antwort die Aufteilung ändert.
2. Schneide die Schritte so, dass jeder für sich umsetzbar, testbar und mergebar ist und das Projekt danach weiter funktioniert. Teile nach nutzbarem Verhalten auf, nicht nach technischen Schichten. In der Regel 2–6 Schritte, keine Kleinstaufgaben.
3. Beschreibe jeden Schritt so, dass ein neuer Chat ihn ohne weiteren Kontext umsetzen kann. Gib jeweils an:
   - ID und kurzer Titel
   - Ziel: was danach funktioniert
   - Betroffene Dateien oder Bereiche
   - Abhängigkeiten von anderen Schritten
   - Abnahmekriterien
   - Größe: S, M oder L (L weiter aufteilen)
4. Sortiere nach Abhängigkeit, dann nach Nutzen und Risiko. Markiere, was parallel laufen kann und was für eine erste Version entfallen kann.
5. Nenne zum Schluss offene Fragen und den Schritt, mit dem du anfangen würdest.

Erfinde keine Anforderungen dazu. Nenne, was nicht dazugehört.
Ist das Feature klein genug für einen einzigen Schritt, sag das, statt es künstlich aufzuteilen.
Ändere noch nichts.`,
        },
        {
          id: "german",
          label: "deutsch",
          action: "paste",
          text: `Code und Kommentare auf englisch. chat, spec und plan auf deutsch.`,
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
          id: "herdr-job-uebergabe",
          label: "herdr job-übergabe",
          action: "paste",
          text: `
  1. Starte mit hc eine neue Codex-Sitzung im Repo-Root:

     hc run --bg --name <id-kleingeschrieben> --cwd "<Repo-Root>" --outlive-parent codex

  2. Schicke ihr mit hc send diesen Prompt, wobei <SPEC> der Pfad zu der hier erarbeiteten spec ist und <PLAN> der Pfad des hier erarbeiteten
  Plans ist:

     Schau dir <SPEC> und <PLAN> an
     native umsetzten, eigener branch und worktree, spec und plan darein einchecken, go

  3. Prüfe mit hc read, ob der Prompt angekommen ist und die Sitzung arbeitet.
     Antworte mir dann nur mit dem Sitzungsnamen und "hc attach <name>".`,
        },
      ],
    },
    {
      id: "spec-driven-dev",
      label: "Spec Driven Dev",
      prompts: [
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
          id: "mergen",
          label: "mergen",
          action: "paste",
          text: `mergen und aufräumen`,
        },
      ],
    },
    {
      id: "rework",
      label: "Rework",
      prompts: [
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
        {
          id: "optimize",
          label: "Optimierung",
          action: "paste",
          text: "Analysiere das Projekt auf konkrete Optimierungsmöglichkeiten. Begründe Nutzen und Aufwand anhand des Codes. Ändere zunächst keine Dateien.",
        },
        {
          id: "update-deps",
          label: "Deps updaten",
          action: "paste",
          text: "Prüfe die Abhängigkeiten und erstelle einen Aktualisierungsplan mit Risiken und Breaking Changes. Ändere zunächst keine Dateien.",
        },
        {
          id: "optimize-docker-build",
          label: "Docker-Build",
          action: "paste",
          text: "Analysiere den Docker-Build auf Build-Zeit, Cache-Nutzung und Image-Größe. Schlage konkrete Verbesserungen vor. Ändere zunächst keine Dateien.",
        },
        {
          id: "optimize-deployment",
          label: "Deployment",
          action: "paste",
          text: "Analysiere das Deployment und schlage Verbesserungen für Zuverlässigkeit, Dauer und Rollback vor. Ändere zunächst keine Dateien.",
        },
      ],
    },
    {
      id: "standard-tasks",
      label: "Standardaufgaben",
      // The steps live in the skills of herdr-agent-koordinator, linked for Claude Code only.
      prompts: [
        {
          id: "docker-setup",
          label: "Docker",
          action: "paste",
          text: "Lade den Skill docker-setup und führe ihn für dieses Repo aus.",
        },
        {
          id: "deps-update",
          label: "Deps",
          action: "paste",
          text: "Lade den Skill deps-update und führe ihn für dieses Repo aus.",
        },
        {
          id: "ci-fix",
          label: "CI",
          action: "paste",
          text: "Lade den Skill ci-fix und führe ihn für dieses Repo aus.",
        },
        {
          id: "todo-abgleich",
          label: "TODO",
          action: "paste",
          text: "Lade den Skill todo-abgleich und führe ihn für dieses Repo aus.",
        },
        {
          id: "doku-abgleich",
          label: "Doku",
          action: "paste",
          text: "Lade den Skill doku-abgleich und führe ihn für dieses Repo aus.",
        },
        {
          id: "release-vorbereiten",
          label: "Release",
          action: "paste",
          text: "Lade den Skill release-vorbereiten und führe ihn für dieses Repo aus.",
        },
        {
          id: "security-check",
          label: "Security",
          action: "paste",
          text: "Lade den Skill security-check und führe ihn für dieses Repo aus.",
        },
        {
          id: "staging-update",
          label: "Staging",
          action: "paste",
          text: "Lade den Skill staging-update und führe ihn für das Staging dieses Projekts aus.",
        },
        {
          id: "staging-check",
          label: "Staging-Check",
          action: "paste",
          text: "Lade den Skill staging-check und führe ihn für das Staging dieses Projekts aus.",
        },
      ],
    },
    {
      id: "testing",
      label: "Testing",
      prompts: [
        {
          id: "e2e-playwright",
          label: "E2E · Playwright",
          action: "paste",
          text: "Analysiere die wichtigsten Benutzerabläufe und schlage sinnvolle E2E-Tests mit Playwright vor. Ändere zunächst keine Dateien.",
        },
        {
          id: "unit-tests",
          label: "Unit Tests",
          action: "paste",
          text: "Prüfe die bestehende Testabdeckung und identifiziere die wichtigsten fehlenden Unit Tests. Ändere zunächst keine Dateien.",
        },
      ],
    },
    {
      id: "ai-factory",
      label: "AI Factory",
      prompts: [
        {
          id: "design-workflow",
          label: "Workflow entwerfen",
          action: "paste",
          text: "Erarbeite mit mir einen wiederholbaren KI-Workflow für diese Aufgabe. Kläre zuerst Ziel und Qualitätskriterien.",
        },
        {
          id: "break-down-tasks",
          label: "Aufgaben zerlegen",
          action: "paste",
          text: "Zerlege die Aufgabe in klar abgegrenzte Arbeitspakete mit Abhängigkeiten und Abnahmekriterien. Ändere noch nichts.",
        },
        {
          id: "review-quality",
          label: "Qualität prüfen",
          action: "paste",
          text: "Prüfe das Arbeitsergebnis gegen die vereinbarten Anforderungen und benenne konkrete Lücken. Ändere noch nichts.",
        },
      ],
    },
    {
      id: "cli",
      label: "CLI",
      prompts: [
        {
          id: "git-status",
          label: "git status",
          action: "run",
          text: `git status`,
        },
        {
          id: "design-cli",
          label: "CLI entwerfen",
          action: "paste",
          text: "Entwirf eine CLI für diese Aufgabe mit verständlichen Befehlen, Optionen und Hilfetexten. Ändere zunächst keine Dateien.",
        },
      ],
    },
  ],
};

export default catalog;
