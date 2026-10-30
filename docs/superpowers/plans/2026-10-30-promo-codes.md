# Promo Codes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Add optional promo codes to world creation with configurable effects, expiry and local redemption limits.

**Architecture:** A dedicated `Game.promoCodes` module validates definitions and input, applies rewards and records successful redemption. World metadata preserves redemption identity; the existing save path determines when a code is consumed.

**Tech Stack:** Existing browser JavaScript modules, localStorage/IndexedDB save system, Node test runner.

**Spec:** `docs/superpowers/specs/2026-10-30-promo-codes-design.md`

## Global Constraints

- No real promo code or new authored map until the user specifies it.
- Repeat message: «Этот промокод есть, но вы его уже использовали».
- Consume only after successful world creation and persistence.
- Expiry must not invalidate existing worlds; deleting a world must not clear redemption.
- Preserve current browser/device scope and existing world creation without a code.

## Review Focus

- Concurrent creation attempts must not allow two one-time redemptions.
- Failed persistence must leave the code available.
- Damaged or unavailable history must not silently permit redemption.
- Reward placement must not overwrite structures or block the player.
- Loading a saved world must not issue another reward.

### Task 1: Promo validation and durable history

**Files:** Create `src/systems/promoCodes.js`, `tests/promo-codes.test.cjs`; modify `index.html`.

**Interfaces:** Produce `Game.promoCodes.validate(input, now)`, returning a definition or a localized error; a configuration catalog with stable IDs, code text, `expiresAt`, `singleUse` and typed effect; helpers to record and recover consumed IDs from successfully saved worlds.

- [x] Write tests for unknown/blank input, case and whitespace, exact expiry boundary, unlimited usage, repeated one-time usage, damaged storage and history recovery. Test definitions stay in the test context.
- [x] Run `node --test tests/promo-codes.test.cjs`; expect failures for missing functionality.
- [x] Implement the module and load it before menu/main. Treat history storage failures explicitly.
- [x] Run the same command; expect all tests passing.

### Task 2: Effects and save integration

**Files:** Modify `src/main.js`, `src/core/save.js`, `src/systems/promoCodes.js`; extend `tests/promo-codes.test.cjs`.

**Interfaces:** Consume validation from Task 1. Produce persisted `worldMeta.promoCode` identity and effect snapshot, map handler dispatch and safe prize chest placement. Record usage in the successful save path, including initial saves.

- [x] Add failing tests for chest contents and safe placement, map handler selection, failed save/retry, competing creation attempts, load without reward duplication and deletion without reuse.
- [x] Run promo tests; confirm failures reflect missing integration.
- [x] Validate before generation; dispatch registered map effect or place chest after generation; preserve metadata through save/load. Recover consumed IDs from saved metadata and retain an independent history after deletion.
- [x] Run `node --test tests/promo-codes.test.cjs tests/storage-fallback.test.cjs tests/world-spawn.test.cjs`; expect all passing.

### Task 3: World creation form and verification

**Files:** Modify `src/app/menuUi.js`, `src/core/appState.js`, `src/main.js`; add UI coverage to `tests/promo-codes.test.cjs`.

**Interfaces:** Consume Task 1 validation and Task 2 creation/save integration. Produce optional promo input and accessible inline feedback without clearing other settings.

- [x] Add failing form tests for empty input, escaped content and invalid/expired/used messages; verify unsuccessful creation retains options.
- [x] Run promo tests and confirm new failures.
- [x] Add the field, error state and creation guard; clear obsolete feedback on edits. Keep the catalog empty in production.
- [x] Run `node --test tests/*.test.cjs`; inspect all failures and report any unresolved ones. Run `git diff --check`.
- [x] Review changed code for each Review Focus item and document the configuration format for future codes.

Implemented inline in the user's existing checkout after the instruction «пиши код». No commits or branch changes performed.

Review found and fixed two accounting gaps, each reproduced by a failing regression test: unreadable world index and missing cross-tab Web Locks. Accounting now uses strict reads, deletion recovers redemption from the saved snapshot, and single-use creation fails safely in browsers without Web Locks. Refreshing IndexedDB under the creation lock accounts for other tabs' committed saves. Multi-use codes remain available without Web Locks.

Targeted verification: 18 promo/storage tests pass. Full-suite verification is recorded in the final response.
