# Evaluation interface integration

The platform-independent engine in `src/lib/evaluation` is unchanged.

- `helpers.ts`: derives study configurations, localized rule links and a short English certification report.
- `i18n.ts`: all UI strings in English, Spanish, Brazilian Portuguese and French.
- `app.js`: browser controller. Uses the same engine for study, simulation and certification; DOM is built using textContent, not HTML injection.
- `src/components/evaluation/RoeUkpAssessment.astro`: Starlight integration; loads the four RoE/UKP banks and the certification configuration.

The local language selector changes the questions and UI while retaining question/option order and progress. Navigation to other pages (including the site-wide language selector) or reload resets the attempt. References open in another tab.

Study mode: select RoE, UKP or all topics and the number of questions. Explicitly check a selected answer to lock it. The simulation and certification use the configured five-question exam, three RoE and two UKP; answers can be revised until submission. Unanswered questions count as zero. Only certification requires a player name and produces a copyable English report.

Reports are self-reported, not authenticated. No accounts, network submission, database, or durable attempt storage are implemented. The public answer bank and client-side code are accessible; the UI is **not** a secure proctored exam. A Superior must verify results separately. The user manually chooses when and where to share the report.

## Reusing the interface for guides

The browser controller accepts an optional `profile` with modes, topic IDs, document IDs, localized label overrides, a reference URL function and `showPass`. Its default remains the RoE/UKP certification profile. Shared styles are in `src/styles/evaluation.css`.

`profiles.ts` defines the crypts profile; `CryptAssessment.astro` loads its four compatible banks and configuration from `src/data/evaluation/crypts`. The user may study by topic or take an eight-question self-assessment (two questions per topic) with review at the end. No name, certificate or pass/fail label is shown. Schema 1 requires a positive internal minimumCorrect value; the crypts config uses 1 solely to satisfy that contract. The UI displays only the score, not the internal pass flag. References point to stable anchors in the localized guide. The pure engine is unchanged.

Future guides can supply new banks, configuration and a profile; preserve question and option IDs across translations. Test RoE/UKP separately to protect its existing behavior.

## Validation

Run `npm.cmd test`, `npm.cmd run build` and `npm.cmd run dev` on Windows. Test the four local-language routes and the three modes, both light/dark themes and narrow screens, plus the copy button and language switching mid-attempt. The UI adapter tests exercise the real banks, engine, localized links and report. 
