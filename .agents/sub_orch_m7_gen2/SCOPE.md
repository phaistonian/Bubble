# Scope: Milestone 7 - Final Acceptance & Adversarial Hardening

## Architecture
Milestone 7 exercises all system components (Engine, Renderer, StageManager, Physics, Player, Bubble, Enemy, Collectible, AudioManager, PeerConnection, SyncManager, UIController, Storage) through integration testing.
It uses Playwright for E2E browser tests and is driven by `npm run test:e2e` for Phase 1.
For Phase 2, a white-box challenger is used to audit code coverage, find edge cases, and run adversarial tests.
For Phase 3, the Forensic Auditor runs dynamic and static integrity checks.

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | M7.1: E2E T1-T4 Pass | Pass all 87 E2E tests in `npm run test:e2e` | None | DONE |
| 2 | M7.2: White-box Hardening | White-box test generation, edge case validation, and fixing bugs | M7.1 | IN_PROGRESS |
| 3 | M7.3: Forensic Audit | Forensic Auditor integrity verification (CLEAN verdict) | M7.2 | PLANNED |
