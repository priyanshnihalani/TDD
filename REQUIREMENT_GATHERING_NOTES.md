# Requirement Gathering & NFR Mastery Notes

## What We Are Watching (Step-by-Step Roadmap)
1. **Boehm's Curve in Requirement Gathering** — Why catching ambiguity early saves 100x cost.
2. **The Funnel in Requirement Gathering** — Moving from broad business goals to narrow, testable specs.
3. **Non-Functional Requirements: Uptime & Downtime Matrix** — Asking the right SLA, RTO/RPO, and maintenance questions.
4. **Translating Vague Expectations into Measurable/Testable Requirements** — Turning adjectives into verifiable thresholds.
5. **The Hexagon of NFRs** — How and what questions to ask across all 6 NFR dimensions.

---

## Step 1: Boehm's Curve in Requirement Gathering

### What is Boehm's Curve?
Introduced by **Barry Boehm** (software engineering pioneer), **Boehm's Cost of Change Curve** shows that the cost of fixing a defect or misunderstood requirement increases **exponentially** as a project progresses through its lifecycle.

```text
Relative Cost to Fix
  ^
100x |                                              * (Production)
     |                                            *
 50x |                                        * (Testing / QA)
     |                                    *
 10x |                              * (Implementation)
  5x |                      * (Design)
  1x |  * (Requirements)
     +---------------------------------------------------> Phase
```

### Why It Matters During Requirement Gathering
* **Requirements (~1x):** Clarifying a missing edge case or wrong assumption takes a conversation and a line edit in a doc.
* **Design (~5x):** Requires changing database schemas, API contracts, or system architecture diagrams.
* **Implementation (~10x):** Requires rewriting code, refactoring modules, and updating unit/integration tests.
* **Testing / QA (~20x–50x):** Requires bug triage, context switching, code rework, and re-running regression suites.
* **Production (~100x+):** Requires emergency hotfixes, data backfills/migrations, incident response, SLA credits, and damaged user trust.

### Practical Rule of Thumb
* **Ambiguity is technical debt before a single line of code is written.**
* Every unanswered *"What if..."* during discovery becomes an expensive bug or architecture mismatch later.
* In **TDD / Spec-Driven Development**, Boehm's Curve is the reason we lock down **acceptance criteria, edge cases, and NFRs** *before* writing tests or code.

---

## Step 2: The Funnel in Requirement Gathering

### 1. What is the Funnel? (Simple Idea)
Think of a **kitchen funnel**: it is **wide at the top** and **narrow at the bottom**.

* At the **top**, the client gives you a big, messy, broad idea (e.g., *"We need a better login system"* or *"Make checkout faster"*).
* At the **bottom**, you need small, exact, crystal-clear rules that a developer can write code for and a tester can test.

The **Funnel** is simply the step-by-step way you ask questions to go from **big/vague ideas** down to **small/exact rules**.

```text
  \   Stage 1: BIG PICTURE (Why & Who?)          /   <- Open questions
   \  Stage 2: MAIN FLOW & SCOPE (What?)        /    <- Step-by-step + Boundaries
    \ Stage 3: EDGE CASES & LIMITS (What if?)  /     <- Failure & weird cases
     \Stage 4: EXACT RULES (Yes/No & Numbers) /      <- Closed questions (Testable!)
      \______________________________________/
```

---

### 2. Why Do We Need a Funnel?
* **If you start too narrow (upside-down funnel):** You ask *"Should the button be blue?"* before knowing *why* the user even needs the screen. You might build the wrong thing completely.
* **If you stay too wide:** You stop at *"Make it easy to use."* Now every developer has to **guess** what that means, which creates bugs later (Boehm's Curve!).

---

### 3. The 4 Stages of the Funnel (Every In and Out)

#### Stage 1: Wide Top — The Big Picture (*"Why & Who?"*)
* **Goal:** Understand the real problem, the business goal, and who will use it. Do not talk about screens, buttons, or databases yet.
* **How to ask:** Use **open questions** (questions that cannot be answered with just "Yes" or "No").
* **Questions to ask:**
  * *"What problem are we trying to solve?"*
  * *"Who is going to use this every day?"*
  * *"How do you do this work right now without this feature?"*
  * *"What is the biggest pain or delay in how you do it today?"*
* **What you get out:** Clear reason *why* we are building this and *who* it helps.

#### Stage 2: Upper-Middle — Main Flow & Scope (*"What?"*)
* **Goal:** Understand the normal, happy path from start to finish, and draw a clear line around what is **in** and what is **out**.
* **Questions to ask:**
  * *"Walk me through step-by-step what happens when everything goes right."*
  * *"Where does the data come from, and where does it go?"*
  * *"What should we definitely NOT build right now (out of scope)?"*
* **What you get out:** A clear step-by-step flow (Step 1 → Step 2 → Step 3) and a boundary so the project does not keep growing endlessly (scope creep).

#### Stage 3: Lower-Middle — Edge Cases & Rules (*"What If?"*)
* **Goal:** Find all the weird, broken, or rare situations *before* anyone writes code. This is where most bugs hide.
* **Questions to ask:**
  * *"What if the user enters wrong data or leaves a field blank?"*
  * *"What if the internet drops or a third-party service is down?"*
  * *"What if two people try to edit the same thing at the exact same time?"*
  * *"Who is allowed to do this, and who should be blocked?"*
  * *"What is the maximum size, count, or limit?"*
* **What you get out:** Error handling rules, permission rules, and limits.

#### Stage 4: Narrow Bottom — Exact & Testable Rules (*"Prove It"*)
* **Goal:** Lock down exact numbers, exact behavior, and confirm there is zero confusion.
* **How to ask:** Use **closed questions** (Yes/No, or picking a specific number/option).
* **Questions to ask:**
  * *"So if a user enters the wrong password 5 times, we lock the account for 15 minutes — is that right?"*
  * *"Should the file size limit be 5 MB or 10 MB?"*
  * *"When payment fails, should we keep the cart items saved? Yes or No?"*
* **What you get out:** Ready-to-code acceptance criteria (e.g., `Given / When / Then`).

---

### 4. The 3 Question Types Used Inside the Funnel

| Question Type | Where in Funnel | Example | Why Use It |
| :--- | :--- | :--- | :--- |
| **Open Questions** | Top (Stage 1–2) | *"How do users currently place an order?"* | Lets the user explain the real story without you guessing. |
| **Probing Questions** | Middle (Stage 2–3) | *"Wait, when you say 'quickly', how many seconds do you mean?"* | Digs deeper when someone uses a blurry word. |
| **Closed Questions** | Bottom (Stage 4) | *"Do we send the receipt by email only, or SMS too?"* | Forces a clear, final decision so coding can start. |

---

### 5. Real-World Mini Example: "We Need a File Upload Feature"

1. **Top (Why & Who):** *"Who uploads files and why?"* → *"Customers upload ID proof so our support team can verify their account."*
2. **Upper-Middle (What & Scope):** *"What happens step-by-step?"* → *"Customer picks a file, clicks Upload, and support sees it on their dashboard. (Out of scope: editing the image inside the app.)"*
3. **Lower-Middle (What If):** *"What if the file is a virus, too big, or the wrong format?"* → *"Only allow PDF/JPG/PNG. Block anything over 5 MB. Scan for viruses before saving."*
4. **Bottom (Exact Rules):** *"So: If file is JPG/PNG/PDF and $\le 5\text{ MB}$, upload succeeds in under 3 seconds. If $> 5\text{ MB}$, show error `'Max file size is 5 MB'`. Correct?"* → *"Yes!"*

---

### 6. Common Mistakes to Avoid
1. **Asking leading questions:** Don't say *"You want a dropdown here, right?"* Say *"How should the user pick from these options?"*
2. **Jumping to Stage 4 too early:** Don't ask about database fields or button colors in the first 5 minutes.
3. **Skipping Stage 3 ("What if"):** If you only ask about the happy path, developers will have to guess all the error cases later.
4. **Accepting blurry words:** Never leave a meeting with words like *"fast"*, *"easy"*, *"secure"*, or *"many"* without asking *"What exact number do you mean?"*

---
*(Next up: Step 3 — What to Ask in Non-Functional Requirements: Uptime & Downtime Matrix)*
