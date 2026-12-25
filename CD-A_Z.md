# GitHub Actions CD — Notes (A to Z)

### A — What is CD?
If **CI** is the **automatic proofreader** that checks your code, **CD** is the **automatic delivery driver** that ships your app to users once the checks pass.

CD stands for two slightly different things:
- **Continuous Delivery:** Your app is automatically packaged and **ready** to deploy, and a human clicks an "Approve / Deploy" button.
- **Continuous Deployment:** No human button—if CI is green, your app is **automatically deployed live** right away.

---

### B — How do CI and CD connect?
Think of them as two gates in a row:

`Push code` → **CI** (Typecheck + Tests) → *Green check?* → **CD** (Deploy app)

- If **CI fails (Red X)** → **CD never runs.** Broken code never reaches your server.
- If **CI passes (Green check)** → **CD runs** and updates your live app.

*(You use `needs:` so the `deploy` job waits for the `test` job to succeed.)*

---

### C — What does CD actually do? (3 simple steps)
Whenever CD runs, it usually does 3 things:
1. **Package your app** (for example, compile TypeScript or build a **Docker image**).
2. **Send it to where it runs** (your PC, a cloud server, or a container registry).
3. **Restart the app** with the new version so users see the update.

---

### D — Packaging your app (`Dockerfile` / Build)
When you deploy an app, you usually pack it into a **clean, ready-to-run box** first—most commonly a **Docker image** (using a `Dockerfile`).

Think of a Docker image as a **lunchbox**: it packs Node.js, your code, and your `node_modules` together so the app runs the exact same way on your PC or any server.

---

### E — Where can CD deploy? (Common Targets)
Your CD job just needs a destination. The 3 most common ones are:
1. **Your own PC (Self-Hosted Runner):** GitHub tells your PC to rebuild and restart the Docker container locally (free and great for learning).
2. **A Cloud Server (via SSH):** GitHub logs into a server (like AWS EC2 or DigitalOcean) and restarts the app there.
3. **A Hosting Platform:** Services like GitHub Pages, Render, or Vercel that host it for you.

---

### F — Connecting CI → CD (`needs:` + `if:`)
You don't want CD to run on Pull Requests or when tests fail! Add two guardrails on your `deploy` job:

```yaml
jobs:
  test-server:
    runs-on: ubuntu-latest
    steps:
      - run: npm test

  deploy:
    needs: test-server
    if: github.ref == 'refs/heads/main' && github.event_name == 'push'
    runs-on: self-hosted
    steps:
      - run: echo "Deploying new version!"
```

- **`needs: test-server`** → Only deploy if `test-server` passed (Green check).
- **`if: github.ref == 'refs/heads/main' ...`** → Only deploy when code is pushed to `main` (not on Pull Requests).

---

### G — Self-Hosted Runner (`runs-on: self-hosted`)
To deploy directly to **your own PC**, install GitHub's **Runner** app on your PC (*Settings → Actions → Runners → New self-hosted runner*) and use:

```yaml
deploy:
  needs: test-server
  runs-on: self-hosted
```
Your PC reaches *out* to GitHub to pick up the job—so you don't need a public IP address or port-forwarding.

---

### H — Environments & Manual Approval (`environment:`)
In real teams, you often have **Staging** (auto-deploys) and **Production** (waits for human approval).

In GitHub (**Settings → Environments → production**), you can add **Required reviewers** and attach it to your job:
```yaml
deploy:
  environment: production
  needs: test-server
  runs-on: self-hosted
```
GitHub will pause after CI and wait for you to click **Approve** before deploying.

---

### I — Container Registries (`ghcr.io` / Docker Hub)
If you deploy to a remote server, GitHub's cloud runner builds the Docker image and uploads it to a **Container Registry** (like **GitHub Container Registry `ghcr.io`** or **Docker Hub**—a warehouse for Docker images). Your server then simply downloads (`docker pull`) and runs it.

---

### J — Versioning your builds (Tags & `${{ github.sha }}`)
Don't only name your Docker image `:latest`—tag each build with GitHub's automatic commit ID variable `${{ github.sha }}`:

```yaml
- run: docker build -t my-app:${{ github.sha }} .
```
GitHub automatically fills in the commit ID on every push, so you always know **exactly which commit** is running.

---

### K — Replacing the old container cleanly
When a new version is ready, CD stops the old container and starts the new one. With Docker Compose, one command handles both:

```bash
docker compose up -d --build
```
- `-d` = run in the background ("detached")
- `--build` = rebuild with the new code and swap the old container for the new one

---

### L — Health Check after Deploy (Verify it's actually alive)
Just because a container started doesn't mean the app is healthy. A good CD workflow checks `/health` right after deploying:

```yaml
- name: Verify server is healthy
  run: curl --fail --retry 5 --retry-delay 2 http://localhost:3000/health
```
If `/health` fails, CD fails immediately and alerts you.

---

### M — Rollbacks (Undo a bad deploy)
If a deploy breaks something, a **rollback** switches back to the last working version:
1. Run the previous working Docker tag (`my-app:<previous_sha>`), **or**
2. `git revert` the bad commit and push—CD automatically deploys the fixed version.

---

### N — Production Secrets (`.env` without Git)
Never commit `.env` files to Git. Store production passwords/keys in **GitHub Secrets** and pass them when starting the container:

```yaml
- name: Start container
  run: docker run -d -p 3000:3000 -e API_KEY=${{ secrets.PROD_API_KEY }} my-app:latest
```

---

### O — Preventing colliding deploys (`concurrency:`)
If you push twice in a few seconds, `concurrency:` stops two deploys from colliding:

```yaml
deploy:
  concurrency:
    group: production-deploy
    cancel-in-progress: false
```
`cancel-in-progress: false` queues the 2nd deploy so the 1st deploy finishes cleanly first.

---

### P — Cleaning up old Docker images (`prune`)
Building a new Docker image on every push leaves old unused images on your disk. Add a cleanup step at the end:

```yaml
- name: Clean up old Docker images
  run: docker image prune -f
```

---

### Q — Deploying to a Cloud Server (SSH)
If you deploy to a remote server (like AWS EC2 or DigitalOcean), GitHub's cloud runner connects via **SSH** using keys stored in **GitHub Secrets**:

```yaml
- name: Deploy over SSH
  uses: appleboy/ssh-action@v1
  with:
    host: ${{ secrets.SERVER_IP }}
    username: ubuntu
    key: ${{ secrets.SSH_KEY }}
    script: |
      cd /var/www/my-app
      git pull
      docker compose up -d --build
```
*(With a self-hosted runner on your PC, you skip SSH—your PC runs the commands directly.)*

---

### R — Deploy Notifications (`if: failure()` / `if: success()`)
Send alerts to Slack, Discord, or email so you don't have to watch the Actions tab:

```yaml
- name: Notify on failure
  if: failure()
  run: echo "Send alert to Discord/Slack webhook!"
```

---

### S — Staging vs. Production (Different Branches)
Deploy different branches to different servers:
- Push to `develop` → deploys to **Staging** (private test server)
- Push to `main` → deploys to **Production** (live app for users)

```yaml
  deploy-staging:
    if: github.ref == 'refs/heads/develop'
    ...

  deploy-prod:
    if: github.ref == 'refs/heads/main'
    ...
```

---

### T — Deploying only on Version Releases (`tags: v*`)
To deploy only when you create a version tag (like `v1.0.0`) instead of on every push:

```yaml
on:
  push:
    tags:
      - 'v*'
```
Run `git tag v1.0.0 && git push --tags` to trigger a release deploy.

---

### U — Blue-Green & Canary Deploys (Zero Downtime)
- **Blue-Green:** Start the **new** version (Green) *while* the **old** version (Blue) is still running. Once Green passes `/health`, switch traffic to Green and stop Blue (**zero downtime**).
- **Canary:** Send **5–10% of users** to the new version first; if there are no errors, roll it out to 100%.

---

### V — Verification (Smoke Tests on the Live URL)
Right after CD finishes deploying, run a quick **smoke test** against the live URL to be 100% sure users can reach it:

```yaml
- name: Smoke test live URL
  run: curl --fail https://your-app.com/health
```
*(Or `http://localhost:3000/health` on your PC.)*

---

### W — Watchtower (Pull-Based CD)
Instead of GitHub **pushing** updates to your server, you can use **Pull-Based CD**:
- GitHub pushes your new Docker image to `ghcr.io` or Docker Hub.
- A tiny tool on your PC/server (like **Watchtower** for Docker) checks every few minutes for a newer image and updates itself automatically.

---

### X — Emergency Stop (The "Off Switch")
When CD is active, every push to `main` automatically touches your live app. During an outage, maintenance, or bad bug, you can freeze all deploys immediately without editing code:

**Actions tab → click your workflow → `...` menu → Disable workflow**

Once the issue is fixed, click **Enable workflow** to turn CD back on.

---

### Y — Reusable Workflows (`workflow_call`)
If you have multiple apps that deploy the exact same way, write the CD steps **once** in a shared "master recipe" workflow (`on: workflow_call:`) and call it from your other repos instead of copy-pasting.

---

### Z — Putting it all together (Complete CI + CD Template)

```yaml
name: Node.js CI & CD

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  # 1. CI: Check & test on GitHub's cloud computer
  test-server:
    runs-on: ubuntu-latest
    steps:
      - name: Download Code
        uses: actions/checkout@v4

      - name: Install Node.js
        uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm

      - name: Install Packages
        run: npm ci

      - name: Typecheck
        run: npm run typecheck

      - name: Run tests
        run: npm test

  # 2. CD: Deploy to your PC in Docker (only if CI passed on main)
  deploy:
    needs: test-server
    if: github.ref == 'refs/heads/main' && github.event_name == 'push'
    runs-on: self-hosted
    concurrency:
      group: local-docker-deploy
      cancel-in-progress: false

    steps:
      - name: Download Code
        uses: actions/checkout@v4

      - name: Build & Restart Docker Container
        run: docker compose up -d --build

      - name: Health Check
        run: curl --fail --retry 5 --retry-delay 2 http://localhost:3000/health

      - name: Clean up old images
        run: docker image prune -f
```
