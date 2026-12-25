# GitHub Actions CI — Notes (A to Z)

### A — What is CI?
- **CI** stands for **Continuous Integration**.
- Think of it as an **automatic proofreader** for your code.
- Every time you make a change, it automatically checks your code so bugs don't pile up.

---

### B — Why do we need CI?
Without CI, code might work on your laptop (`"Works on my machine!"`) and break for everyone else.

With CI, GitHub automatically checks your code **the moment you upload it**, before anyone else uses or merges it.

---

### C — What does GitHub Actions do?
Whenever you upload ("push") code, GitHub Actions does 3 things:
1. Opens a **blank computer** in the cloud.
2. **Copies your code** onto that computer.
3. **Runs your checks/tests** and gives you a result:
   - **Green checkmark** = Everything passed.
   - **Red X** = Something broke.

---

### D — How do you tell GitHub what to test?
You create a special file inside your project at:
`.github/workflows/ci.yml`

Think of this file as a **to-do list** (or sticky note) telling GitHub when to run checks and what commands to execute.

---

### E — The 3 things every workflow needs
1. **When?** (`on:`) — What event starts it (e.g., `push`).
2. **Where?** (`runs-on:`) — Which blank computer to use (e.g., `ubuntu-latest`).
3. **What?** (`steps:`) — The list of tasks to run in order.

---

### F — The smallest example (broken down)

```yaml
on: push

jobs:
  my-first-check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: echo "Hello, CI is working!"
```

#### Line-by-line meaning:
- **`on: push`** → Run this whenever I push code to GitHub.
- **`jobs:`** → The list of tasks to do.
- **`my-first-check:`** → Just a **custom nickname** you choose for this job (shows up next to the green check / red X).
- **`runs-on: ubuntu-latest`** → Use a fresh Ubuntu Linux computer.
- **`steps:`** → The actions to run, one by one:
  - **`uses:`** → Borrow a **pre-made shortcut** written by someone else. (`actions/checkout@v4` downloads your repo's code onto the blank computer in one line.)
  - **`run:`** → Run a **terminal command** you typed yourself (here, printing `"Hello, CI is working!"`).

---

### G — Installing your language and packages
The cloud computer (`ubuntu-latest`) starts **completely blank**—it doesn't have your project's packages installed yet.

Before running tests, you add steps to set up the tools your project needs:

```yaml
steps:
  - uses: actions/checkout@v4          # 1. Download your code
  - uses: actions/setup-node@v4        # 2. Install Node.js
  - run: npm install                   # 3. Install your project's packages
```
*(For Python, you'd use `actions/setup-python@v5` and `pip install -r requirements.txt`.)*

---

### H — Running your actual tests
Once everything is installed, add a `run:` step to execute your real tests—the exact same command you run on your laptop:

```yaml
  - run: npm test
```
*(Or `pytest` for Python.)*

---

### I — What happens when a test fails?
If **any** step fails:
1. **The workflow stops immediately** at that step (later steps don't run).
2. GitHub shows a **Red X** next to your commit.
3. Click the **Actions** tab on GitHub → click the failed run → open the red step to read the exact error message.

---

### J — Checking Pull Requests (`pull_request`)
To check code **before** it gets merged into `main`, listen for both `push` and `pull_request`:

```yaml
on: [push, pull_request]
```
Now GitHub runs your checks right on the Pull Request page so reviewers see a **Green check** or **Red X** before merging.

---

### K — Blocking broken code from `main` (Branch Protection)
By default, GitHub still lets someone merge even if CI is red.

In **Settings → Branches**, turn on **Branch Protection** and check **"Require status checks to pass before merging"**.
- If CI fails (**Red X**), the **Merge button is locked** until the code is fixed and CI turns **Green**.

---

### L — Naming your steps (`name:`)
Add a `name:` to each step so your GitHub logs read like a clean checklist instead of raw commands:

```yaml
steps:
  - name: Download code
    uses: actions/checkout@v4

  - name: Install Node.js
    uses: actions/setup-node@v4

  - name: Install packages
    run: npm install

  - name: Run tests
    run: npm test
```

---

### M — Passing settings with `with:`
Sometimes you want to give a `uses:` shortcut a specific setting—like **which version** of Node.js or Python to install. You do that with `with:`.

```yaml
- name: Install Node.js 20
  uses: actions/setup-node@v4
  with:
    node-version: 20
```
Think of `uses:` as ordering a coffee, and `with:` as saying *"with oat milk."*

---

### N — Running multiple jobs at the same time
You can have **multiple jobs** under `jobs:`.

```yaml
jobs:
  check-style:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm run lint

  run-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm test
```
By default, GitHub gives **each job its own blank computer** and runs them **at the exact same time** (in parallel), which makes CI much faster.

---

### O — Making one job wait for another (`needs:`)
If you want one job to wait until another job succeeds, use `needs:`:

```yaml
jobs:
  run-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm test

  build-app:
    needs: run-tests
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm run build
```
Now `build-app` waits for `run-tests`. If `run-tests` fails, `build-app` is skipped.

---

### P — Keeping passwords and keys safe (`secrets`)
Never write API keys or passwords directly in your `.yml` file. Instead, save them in GitHub under **Settings → Secrets and variables → Actions → New repository secret**, and reference them like this:

```yaml
- name: Run API tests
  run: npm test
  env:
    API_KEY: ${{ secrets.MY_API_KEY }}
```
GitHub automatically hides secret values in logs (showing `***`).

---

### Q — Environment Variables (`env:`)
For normal, non-secret settings (like `NODE_ENV=test`), use `env:` to pass them to a step, job, or workflow:

```yaml
- name: Run tests
  run: npm test
  env:
    NODE_ENV: test
```

---

### R — Caching (making CI faster)
To avoid re-downloading all your packages from scratch on every run, tell GitHub to cache them:

```yaml
- name: Install Node.js 20
  uses: actions/setup-node@v4
  with:
    node-version: 20
    cache: npm
```
If your lockfile hasn't changed, GitHub reuses the saved packages and runs much faster.

---

### S — Testing multiple versions at once (`matrix`)
Suppose your code needs to work on **multiple versions** (e.g., Node 18 and Node 20) or **multiple operating systems** (Ubuntu, Windows, Mac).

Instead of copy-pasting your job multiple times, write it **once** with `matrix`:

```yaml
jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        node-version: [18, 20]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ matrix.node-version }}
      - run: npm test
```
**When to use it:**
- You're building a library/package used on different Python/Node versions or OSes.
- *(If your app only runs on one known server/version, you don't need `matrix`.)*

---

### T — Only running on specific branches (`branches:`)
To avoid running CI on every tiny experiment branch, limit `on:` to specific branches like `main`:

```yaml
on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
```
Now CI only runs when code is pushed to `main` or a Pull Request targets `main`.

---

### U — Saving files from a run (`artifacts`)
The cloud computer is **wiped clean** as soon as the job finishes. An **artifact** is like a "take-home bag"—it saves files on GitHub so you can download them afterward.

```yaml
- name: Save test report
  uses: actions/upload-artifact@v4
  with:
    name: test-report
    path: coverage/
```
**Real scenarios:**
- Saving **screenshots/videos** when UI tests fail.
- Saving a **compiled app** (like an `.apk` or `.zip`).
- Saving **test coverage reports**.

---

### V — Running CI manually (`workflow_dispatch`)
To add a **"Run workflow"** button in GitHub so you can trigger CI by hand anytime (without pushing code), add `workflow_dispatch`:

```yaml
on:
  push:
  workflow_dispatch:
```

---

### W — Running CI on a timer (`schedule`)
To run your tests automatically on a schedule (e.g., every night at midnight UTC, even if nobody pushed code):

```yaml
on:
  schedule:
    - cron: '0 0 * * *'
```

---

### X — Skipping CI (`[skip ci]`)
If you only fixed a typo in `README.md` and don't need CI to run, add `[skip ci]` to your commit message:

```bash
git commit -m "Fix typo in README [skip ci]"
```

---

### Y — Status Badges (a live "Pass / Fail" sticker)
A status badge is a tiny live image at the top of your `README.md` that shows `[ CI | passing ]` (green) or `[ CI | failing ]` (red) based on your latest run.

**How to add it:**
1. Go to the **Actions** tab → click your workflow → click `...` → **Create status badge**.
2. Copy the Markdown image snippet and paste it into your `README.md`.

---

### Z — Putting it all together (Starter Template)

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  workflow_dispatch:

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - name: Download code
        uses: actions/checkout@v4

      - name: Install Node.js 20
        uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm

      - name: Install packages
        run: npm ci

      - name: Run tests
        run: npm test
```
