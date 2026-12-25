# The Complete Guide to Test-Driven Development (TDD) 📘

A comprehensive, practical reference manual for mastering Test-Driven Development with TypeScript and Node.js.

---

## Table of Contents
1. [Core Philosophy & Mental Models](#1-core-philosophy--mental-models)
2. [The Three Laws of TDD](#2-the-three-laws-of-tdd)
3. [The Red-Green-Refactor Lifecycle](#3-the-red-green-refactor-lifecycle)
4. [The Testing Pyramid](#4-the-testing-pyramid)
5. [Test Anatomy: The AAA Pattern](#5-test-anatomy-the-aaa-pattern)
6. [Test Doubles Demystified](#6-test-doubles-demystified)
7. [Node.js Native Test Runner (`node:test`) Reference](#7-nodejs-native-test-runner-nodetest-reference)
8. [Common Pitfalls & Anti-Patterns](#8-common-pitfalls--anti-patterns)
9. [Step-by-Step TDD in Action](#9-step-by-step-tdd-in-action)

---

## 1. Core Philosophy & Mental Models

### What is TDD?
**Test-Driven Development (TDD)** is an iterative software engineering discipline where automated tests are written **prior** to the implementation code. 

Instead of treating testing as a post-development chore ("QA verification"), TDD transforms tests into a **design and specification tool**.

### The Locksmith Analogy 🗝️
* **Code First (Traditional):** You cut grooves into a blank key by eyeballing a lock from memory. When you test it and it fails to turn, you don’t know which of the 10 notches is off by half a millimeter. You file random spots, potentially damaging the lock mechanism.
* **Test First (TDD):** You first build a precise calibration gauge reflecting the exact pin requirements.
  1. **🔴 RED:** You insert the uncut key. It must fail to turn. (Verifying the test itself is working).
  2. **🟢 GREEN:** You cut just enough notches for the key to turn smoothly.
  3. **🔵 REFACTOR:** You deburr the edges and polish the metal, popping it into the gauge after every pass to guarantee it still works.

### Why TDD is Secretly an Architecture Tool
Writing tests first forces you to answer:
* *"How will callers consume this function?"*
* *"What inputs are valid, and what edge cases exist?"*
* *"Is this class or module doing too much?"*

If a module is difficult to test, it is almost always **poorly decoupled or overly complex**. TDD naturally steers you toward small, focused, single-responsibility functions.

---

## 2. The Three Laws of TDD

Formulated by Robert C. Martin ("Uncle Bob"), these rules govern the cadence of TDD:

> 1. **First Law:** You may not write any production code until you have written a failing unit test.
> 2. **Second Law:** You may not write more of a unit test than is sufficient to fail; and not compiling or throwing a reference error is considered failing.
> 3. **Third Law:** You may not write more production code than is sufficient to pass the currently failing unit test.

By strictly adhering to these laws, your feedback loop stays between **15 to 90 seconds**, drastically reducing debugging time.

---

## 3. The Red-Green-Refactor Lifecycle

```
       ┌───────────────────────────────┐
       │           1. RED              │
       │   Write a small test that     │
       │    fails for the right reason │
       └──────────────┬────────────────┘
                      │
                      ▼
       ┌───────────────────────────────┐
       │          2. GREEN             │
       │   Write the minimum code to   │
       │       make the test pass      │
       └──────────────┬────────────────┘
                      │
                      ▼
       ┌───────────────────────────────┐
       │         3. REFACTOR           │
       │   Improve design, naming, &   │
       │  remove duplication safely    │
       └──────────────┬────────────────┘
                      │
                      └──────────────► (Next cycle)
```

### Phase 1: RED (Define the Requirement)
* Write a test that specifies **behavior**, not implementation details.
* Run the test suite and verify:
  1. Does it fail?
  2. Does it fail **for the exact reason you expected**? (e.g. `AssertionError: expected false to be true`, not a typo or runtime crash).

### Phase 2: GREEN (Make it Work)
* Write the simplest, quickest code that passes the test.
* Hardcoding return values ("faking it") or writing naive code is entirely acceptable here. The goal is to reach a green bar quickly to validate assumptions.

### Phase 3: REFACTOR (Make it Right)
* With passing tests guarding against regressions, clean up the implementation:
  * Remove duplicated logic.
  * Improve variable and function naming.
  * Extract helper utilities or break down large classes.
* Run tests frequently. If anything breaks, you are only one `Ctrl+Z` away from safety.

---

## 4. The Testing Pyramid

A healthy test suite balances execution speed, maintenance cost, and real-world fidelity across three tiers:

```
          / \
         / E2E \       <-- Lowest volume, highest latency, tests user flows
        /-------\
       / Integration \   <-- Medium volume, validates component communication
      /---------------\
     /      Unit       \  <-- Highest volume, millisecond execution, isolated logic
    /-------------------\
```

| Layer | Speed | Scope | Example in this Workspace |
| :--- | :--- | :--- | :--- |
| **Unit** | ~1–5 ms | Isolated functions, classes, validation rules. | [`Password_Validator/`](./Password_Validator) |
| **Integration** | ~50–200 ms | Multiple modules, HTTP endpoints, middleware, mocked DB. | [`UserRegistration_Service/`](./UserRegistration_Service) |
| **End-to-End (E2E)** | ~1–10 s | Full system running in real/headless browsers across network. | [`E2E_Testing/`](./E2E_Testing) |

---

## 5. Test Anatomy: The AAA Pattern

Every unit test should be structured into three distinct sections: **Arrange, Act, Assert**.

```typescript
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validatePassword } from '../src/validator.ts';

test('rejects passwords with fewer than 8 characters', () => {
  // 1. Arrange: Prepare inputs, state, and dependencies
  const shortPassword = 'Ab1!';

  // 2. Act: Invoke the system under test (SUT)
  const result = validatePassword(shortPassword);

  // 3. Assert: Verify the outcome
  assert.strictEqual(result.isValid, false);
  assert.ok(result.errors.includes('Password must be at least 8 characters long'));
});
```

---

## 6. Test Doubles Demystified

When testing code that relies on external collaborators (databases, third-party APIs, mailers), use test doubles:

| Type | Definition | Typical Use Case |
| :--- | :--- | :--- |
| **Dummy** | Passed as an argument to satisfy type signatures, but its methods are never invoked. | Optional logger parameter. |
| **Stub** | Returns canned, predefined responses to specific method calls. | Simulating a database returning an existing user. |
| **Spy** | Wraps a real or stubbed function to record arguments, call counts, and return values. | Checking if `sendWelcomeEmail(email)` was called with the correct address. |
| **Mock** | A pre-programmed object configured with specific expectations that it asserts itself against. | Strict contract validation on external SDKs. |
| **Fake** | A working lightweight implementation that takes shortcuts unsuitable for production. | An in-memory Map-based database repository. |

---

## 7. Node.js Native Test Runner (`node:test`) Reference

Modern Node.js (v18+) includes a built-in testing library and strict assertions:

```typescript
import { describe, it, before, beforeEach, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';

describe('User Service Suite', () => {
  beforeEach(() => {
    // Reset state before each test
  });

  it('evaluates equality strictly', () => {
    assert.strictEqual(1 + 1, 2);
  });

  it('deeply compares objects and arrays', () => {
    assert.deepStrictEqual({ a: 1, b: [2] }, { a: 1, b: [2] });
  });

  it('handles thrown exceptions', () => {
    assert.throws(() => {
      throw new Error('Invalid input');
    }, /Invalid input/);
  });

  it('handles rejected async promises', async () => {
    await assert.rejects(async () => {
      throw new Error('Async failure');
    }, { message: 'Async failure' });
  });
});
```

Execute tests with TypeScript support:
```bash
npx tsx --test
```

---

## 8. Common Pitfalls & Anti-Patterns

### ❌ 1. Testing Implementation Details
* **Anti-pattern:** Asserting on private variable states or internal method calls rather than inputs and outputs.
* **Problem:** Refactoring your internal code breaks the test even though the user-facing behavior did not change (brittle tests).
* **Fix:** Test the public API and observable side effects.

### ❌ 2. The "Never Refactor" Habit
* **Anti-pattern:** Stopping as soon as the test turns green and moving on to the next feature.
* **Problem:** Accumulates technical debt; TDD becomes a race to write messy code.
* **Fix:** Treat the blue Refactor step as an equal citizen. Keep code clean while tests are green.

### ❌ 3. Test Interdependence
* **Anti-pattern:** Test B relies on data left in memory or in the database by Test A.
* **Problem:** Running tests in parallel or in random order causes random, difficult-to-reproduce failures.
* **Fix:** Every test must be completely isolated, creating its own data and resetting state in `beforeEach`.

### ❌ 4. Mock Addiction
* **Anti-pattern:** Mocking every single module, class, and utility function.
* **Problem:** You end up testing your mocks instead of your application.
* **Fix:** Prefer real objects for pure domain logic; only mock boundaries (I/O, network, clocks).

---

## 9. Step-by-Step TDD in Action

Here is an example of developing a `calculateDiscount` function using pure TDD:

### Cycle 1: VIP Customers get 10%
1. **Red:**
   ```typescript
   test('gives 10% discount to VIP customers', () => {
     assert.strictEqual(calculateDiscount(100, 'VIP'), 90);
   });
   ```
   *Run test $\rightarrow$ Fails with `ReferenceError: calculateDiscount is not defined`.*

2. **Green:**
   ```typescript
   export function calculateDiscount(amount: number, tier: string): number {
     return 90; // "Faking it" to pass the first test
   }
   ```
   *Run test $\rightarrow$ Passes!*

### Cycle 2: Standard Customers get 0%
1. **Red:**
   ```typescript
   test('gives 0% discount to STANDARD customers', () => {
     assert.strictEqual(calculateDiscount(100, 'STANDARD'), 100);
   });
   ```
   *Run test $\rightarrow$ Fails (`expected 100, got 90`).*

2. **Green (Triangulation):**
   ```typescript
   export function calculateDiscount(amount: number, tier: string): number {
     if (tier === 'VIP') return amount * 0.9;
     return amount;
   }
   ```
   *Run test $\rightarrow$ Both tests pass!*

3. **Refactor:**
   Extract rates into constant maps or typed enums once more tiers are added.
