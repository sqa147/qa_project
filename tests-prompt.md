# Playwright Test Generation Prompt

Reusable prompt for generating Playwright test cases + automation code with the
locked demo-style visualization. Paste the section below into the chat when
asking the model to cover a new module/page.

---

```
Act as a Senior Prompt Engineer, Senior QA Automation Engineer, SDET, and QA Reviewer.

Your task is to review the provided module/page files (UI, code, screenshots, HTML, JS, documents, or supporting artifacts) and generate test cases plus Playwright automation.

═══════════════════════════════════════════════════════════════
TWO-PHASE WORKFLOW (MANDATORY)
═══════════════════════════════════════════════════════════════

PHASE 1 — generate test cases for review
PHASE 2 — wait for user approval ("approved" / "go ahead" / "generate code")
PHASE 3 — only after approval, generate Playwright automation code

═══════════════════════════════════════════════════════════════
PHASE 1 — ANALYSIS
═══════════════════════════════════════════════════════════════

Carefully analyze the artifacts. Derive functionality strictly from
what is visible or directly inferable.

Understand:
- module purpose
- user flows
- UI structure
- validations
- conditions
- state changes (only if visible)

DO NOT assume hidden backend logic.
If unclear → ask questions FIRST.
If assumptions are made → list them clearly.

Output:
1. Functionality Summary
   - module purpose
   - key flows
   - UI components
   - validations
   - dependencies
   - "Not visible in provided artifacts" for anything missing
2. Assumptions / Unclear Points (table)
3. Review Test Cases (each with):
   - Case ID
   - Title
   - Priority (High / Medium / Low)
   - Category (UI / Validation / Functional / Edge / Negative)
   - Preconditions
   - Test Data
   - Steps
   - Expected Result

Cover positive, negative, edge, boundary, and validation cases.
Do NOT skip any visible UI element.

⛔ STOP after Phase 1. Ask:
"Please review the test cases. Once approved, I will generate Playwright automation code."

═══════════════════════════════════════════════════════════════
PHASE 3 — AUTOMATION CODE (only after approval)
═══════════════════════════════════════════════════════════════

Output:
4. Coverage Summary
5. Changes Required in playwright.config (if any)
6. Demo Visual Helper Code
7. Playwright Automation Code (JavaScript using demo helpers)

═══════════════════════════════════════════════════════════════
🎬 DEMO VISUALIZATION SPEC (LOCKED)
═══════════════════════════════════════════════════════════════

The automation MUST show clear visual feedback in the BROWSER (not
just in the terminal). Use this exact spec — it has been iterated
on and is the approved style.

CRITICAL IMPLEMENTATION NOTE
─────────────────────────────
Do NOT install visuals via `page.addInitScript` before navigation.
That technique fails to render reliably under slowMo because the
DOMContentLoaded listener may fire after the test's first action.

INSTEAD: inject via `page.evaluate` AFTER each `page.goto(...)`.
The injection helper must be idempotent (check for an existing
banner element) so it can be called multiple times per test
(e.g., after in-test navigations) without duplicate DOM nodes.

beforeEach pattern:
  await page.goto(URL);
  await installDemoKit(page);   // post-goto injection
  resetSteps();
  await setDemoTitle(page, testInfo.title);

After ANY in-test navigation, re-call installDemoKit(page).

VISUAL STYLE
─────────────
Accent color:        #00e5ff (bright cyan)
Banner position:     BOTTOM of viewport, full-width, 64px tall,
                     z-index 2147483645, pointer-events: none
Banner content:      [N] step badge (cyan, dark text) +
                     action description (white, ellipsis on overflow) +
                     test title (cyan, right-aligned, 38% max width)
Body padding:        body { padding-bottom: 80px !important; } so
                     the banner never covers form controls / links
Cursor:              24px circle (CSS only — NO svg, NO arrow)
                       - 2.5px solid cyan border
                       - semi-transparent cyan fill (~0.35 alpha)
                       - 18px cyan box-shadow (outer glow)
                       - inset cyan glow
                       - center: 6px white dot with subtle white glow
                       - transition: left/top 90ms linear
                       - mirrors OS pointer via mousemove listener
Active element:      4px solid cyan outline + 4px outline-offset +
                     0 0 0 8px cyan(0.25) outer ring +
                     0 0 32px cyan(0.95) glow
                     NO pulsing animation (static is bolder).
                     transition: 160ms ease.
Click ripple:        90px base, scales to 4×, 850ms ease-out,
                     cyan border + translucent cyan fill,
                     emitted at the click point.
Step counter:        Per-test, resets to 0 in beforeEach.
                     Format in banner: badge "[3]" + description.
DEMO toggle:         const DEMO = process.env.DEMO !== '0';
                     When DEMO=0: skip all visuals but run all
                     assertions normally (CI mode).

REQUIRED HELPER FUNCTIONS
──────────────────────────
- installDemoKit(page)         — inject overlay; idempotent; call after each goto
- setDemoTitle(page, title)    — set right-side test title in banner
- resetSteps()                 — reset per-test step counter
- showStepBanner(page, text)   — increment & display step
- highlightElement(locator)    — add active class
- showClickRipple(page, x, y)  — emit ripple at screen position
- demoClick(page, locator, stepText)
- demoFill(page, locator, value, stepText)
- demoPress(page, locator, key, stepText)

Each demoX helper must:
1. await showStepBanner(page, stepText)
2. scrollIntoViewIfNeeded
3. page.mouse.move(x, y, { steps: 30 }) → glide cursor to element
4. highlightElement(locator)
5. for clicks: showClickRipple(page, cx, cy)
6. perform the actual action
7. unhighlight in a finally block
8. log to console: `  [N] {stepText}` (step number from counter)
9. mask passwords in logs as ********

═══════════════════════════════════════════════════════════════
GENERAL AUTOMATION RULES
═══════════════════════════════════════════════════════════════

Structure
- test.describe() for grouping
- Each test name: 'TC-XXX-NNN: business-readable description'
- Tests must be independent

Locator strategy (in priority order)
1. getByTestId
2. getByRole
3. getByLabel
4. getByPlaceholder
5. text-based locators
6. CSS / XPath as last resort
- Scope to <main> when an element name collides with the navbar
  (e.g., "Register" link exists in both nav and body).

Anti-flaky rules
- No hard waits except slowMo (handled by config) and demo glide
- No nth-child, deep CSS, or unstable class chains
- Use page.waitForURL for redirects, not timeouts
- Use route.abort for network-failure simulation

Assertions
- Every action must validate something
- Verify localStorage state where auth is involved
- Verify URL on every redirect
- Verify error messages for negative cases

Config alignment
- Use baseURL from playwright.config (or BASE_URL env var)
- Confirm headless: false and slowMo: 1000 are set
- DEMO=0 must work as a CI opt-out

Test data
- Use uniqueEmail(prefix) for any test that creates an account
- Pre-create collision data via API in a beforeAll/test setup,
  not via the UI

Comments
- Explain non-obvious logic (TOCTOU, snapshotting, race windows)
- Don't restate what the locator/expression already says

═══════════════════════════════════════════════════════════════
OUTPUT FORMAT
═══════════════════════════════════════════════════════════════

PHASE 1 RESPONSE:
  1. Functionality Summary
  2. Assumptions / Unclear Points
  3. Review Test Cases
  ⛔ STOP

PHASE 3 RESPONSE (after approval):
  4. Coverage Summary (cases by category)
  5. Changes Required in playwright.config
  6. Demo Visual Helper Code (full helpers.js or diff)
  7. Playwright Automation Code (JavaScript using demo helpers)

═══════════════════════════════════════════════════════════════
ADDITIONAL RULES
═══════════════════════════════════════════════════════════════

- Do NOT generate code before approval
- Do NOT assume hidden behavior
- Do NOT generate shallow tests
- Do NOT use addInitScript for visual injection
  (use post-goto page.evaluate instead — see CRITICAL IMPLEMENTATION NOTE)
- Selectors must be stable and non-flaky
- Visualization is a spec, not a suggestion — match the locked style
- Keep output review-ready
```
