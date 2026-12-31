# Evaluation engine — TypeScript

Framework-independent functions for single-choice study sessions, simulated exams and self-reported certification attempts.
The bank schema permits two or more options; the K344 bank separately requires four options.

## Host contract

1. Load a bank and an assessment configuration, and validate both.
2. Use `assertCompatibleBanks` before offering a translated bank.
3. Call `startSession(bank, config, mode, options)` and keep the returned session in host state.
4. Render `getSessionView(session, activeBank)`. Change `activeBank` to change the question language without creating a new session.
5. On a committed answer, call `answerQuestion(session, questionId, optionId)` and replace the old session with the returned value. Simulation and certification accept null to clear a selection. Study locks the question once answered.
6. Confirm early submission in the UI when answers remain missing, then call `finishSession(session)`. Every selected question contributes to the denominator. The host should also finalize an expired timed session.
7. Render the completed view and `getResult(session, activeBank)`. The result contains language-independent IDs, score, threshold, per-topic counts, and outcomes for reporting.

Use `options.now` and an injected RNG for deterministic tests; ordinary calls use Date.now and Math.random. Selection is always random; shuffle flags affect display order. Optional topic quotas must sum to the total number of questions. Study can use a separate config to select an entire topic or bank, and never issues pass/fail.

The engine provides no GUI, storage, network, player authentication, tamper resistance, or secure certificate. A static site exposes the bank and internal session to the browser. The public view hides correction information until permitted by the mode but that is a presentation rule, not a security boundary. A result report is an unverified self-assessment until a trusted host verifies candidate identity and score.

The host owns translated UI labels/errors, timers, accessible navigation, storage policy, and report formatting.
