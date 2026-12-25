# Test-Driven Development (TDD) Workspace 🧪

A practical repository for learning and mastering **Test-Driven Development (TDD)** in Node.js and TypeScript, ranging from pure unit tests to API integration and end-to-end (E2E) testing.

---

## 📖 What is TDD?

Test-Driven Development is a software design process where you write automated tests **before** writing the production code. 

### The Real-Life Analogy: The Locksmith & The Gauge 🗝️
* **Traditional Way ("Code First, Test Later"):** You carve a key from memory and guess the pin heights. When you test it on the customer's lock and it jams, you don't know which cut was wrong, and filing down random notches often ruins the key.
* **TDD Way ("Test First"):** You construct a precision gauge matching the lock's exact pin heights first.
  1. **🔴 RED:** Insert an uncut blank key into the gauge — it must fail to turn. (Proves the test catches unfinished work).
  2. **🟢 GREEN:** Cut only the exact notches required to make the key turn.
  3. **🔵 REFACTOR:** Polish and smooth the edges, verifying after each adjustment that it still turns cleanly.

---

## 🔄 The Heartbeat: Red ➔ Green ➔ Refactor

```
    ┌──────────────┐
    │   1. RED     │ ➔ Write a small, focused test for behavior that doesn't exist yet.
    │  (Must Fail) │   Run it and confirm it fails for the expected reason.
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │  2. GREEN    │ ➔ Write the simplest code possible to pass the test.
    │  (Must Pass) │   No premature optimization—just make it green.
    └──────┬───────┘
           │
           ▼
    ┌──────────────┐
    │ 3. REFACTOR  │ ➔ Clean up duplication, improve naming, optimize structure.
    │ (Stay Green) │   Keep running tests to guarantee zero regressions.
    └──────┬───────┘
           │
           └─────────► Repeat for the next requirement
```

---

## 📂 Repository Structure

This workspace is organized by testing scope and realism:

| Project | Testing Level | Tools & Stack | Purpose |
| :--- | :--- | :--- | :--- |
| **[`Password_Validator/`](./Password_Validator)** | Unit Tests | Node.js Test Runner, TypeScript, `tsx` | Pure algorithmic TDD: incremental validation rules, edge cases, zero external dependencies. |
| **[`UserRegistration_Service/`](./UserRegistration_Service)** | Unit & Integration | Express 5, Supertest, TypeScript, `tsx` | Testing HTTP REST endpoints, middleware, status codes, and service-layer mocking. |
| **[`E2E_Testing/`](./E2E_Testing)** | End-to-End (E2E) | Playwright, TypeScript | Full-system browser/HTTP validation across the entire application stack. |

---

## 📚 Deep-Dive Guide

For an in-depth reference manual covering:
- The Three Laws of TDD
- The Testing Pyramid (Unit vs. Integration vs. E2E)
- The Arrange-Act-Assert (AAA) Pattern
- Test Doubles (Mocks, Stubs, Spies, Fakes)
- Common Pitfalls and Anti-Patterns

👉 **Check out the comprehensive guide:** [**TDD_GUIDE.md**](./TDD_GUIDE.md)

---

## ⚡ Quick Start

Run tests in any subproject using Node's native test runner with `tsx`:

```bash
# Password Validator (Unit Tests)
cd Password_Validator
npm test

# User Registration Service (Unit + Integration Tests)
cd ../UserRegistration_Service
npm test

# E2E Tests (Playwright)
cd ../E2E_Testing
npx playwright test
```
