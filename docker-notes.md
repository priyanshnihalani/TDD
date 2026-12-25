# Docker & Containers — Beginner's Study Notes

A simple, plain-English guide to Docker, Containers, Images, Architecture, Virtual Machines, and self-hosting a website from your PC.

---

## 1. The Big Problem Docker Solves

Imagine building a LEGO spaceship in your room and carrying it to a friend's house. Loose pieces might fall off, or your friend might not have the same table or parts—so it breaks, and you end up saying, *"Wait, it worked on my machine!"*

**Docker** solves this by packing your app **and everything it needs to run** into one standard, portable box so it works the exact same way on your laptop, your friend's PC, or a cloud server.

---

## 2. Core Concepts

### Docker
The complete toolkit/platform that lets you package, ship, and run apps inside isolated boxes called containers.

### Image (The Packed Blueprint)
An **Image** is like an **unopened LEGO kit** or a **cookie recipe**. It sits quietly on your hard drive (read-only) and contains everything the app needs:
* **The language** (e.g., Python, Node.js, Java)
* **The set of tools & libraries** (e.g., Flask, Express, Linux utilities)
* **Your app or website code**
* **The startup command** (e.g., `python app.py`)

### Container (The Running App)
A **Container** is what you get when you **open an Image and press Play**.
* If the **Image** is a cookie recipe, the **Container** is the warm cookie you actually baked.
* Each container runs in its own isolated bubble—if one crashes or makes a mess, other containers and your main PC stay safe.
* You can launch **many** containers from **one** image.

### Image vs. Container

| Feature | Image | Container |
| :--- | :--- | :--- |
| **What is it?** | Saved blueprint / packed template | Live, running copy of an Image |
| **State** | Sleeping on your hard drive | Awake and actively doing work |
| **Editable?** | **No (Read-only)** — stays locked | **Yes** — can write temporary files while running |
| **Analogy** | Game disc in its case | Playing the game on your screen |
| **Quantity** | Usually 1 Image per app version | 1, 10, or 100 Containers from the same Image |

---

## 3. Container vs. Container Runtime

Think of a **video game** and a **PlayStation**:
* The **Container** is the **game you are playing**.
* The **Container Runtime** is the **PlayStation console** that powers it, creates its isolated space, and lets it run.

| Feature | Container | Container Runtime |
| :--- | :--- | :--- |
| **What is it?** | A running app inside its own bubble | The background engine that creates and manages the bubble |
| **Role** | **The "What"** — the app doing the work | **The "How"** — starts, pauses, and stops the app |
| **Analogy** | A cake baking in a pan | The oven that bakes it |
| **Examples** | Running Python app, Nginx web server, MySQL | `containerd`, `runc`, `CRI-O` |

---

## 4. Docker Architecture (How It All Works Together)

When you type `docker run` in your terminal, here is the chain of command under the hood:

```mermaid
flowchart TD
    CLI["Docker CLI (docker run)"] -->|Sends command| Engine["Docker Engine (dockerd)"]
    Registry["Docker Registry (Docker Hub)"] -.->|Downloads images| Containerd
    Engine -->|Passes job| Containerd["Containerd (Supervisor)"]
    Containerd -->|Asks to create bubble| Runc["runc (Builder)"]
    Runc -->|Requests isolation & resources| Kernel["Linux Kernel (OS Brain)"]
```

1. **Docker CLI (`docker run`) — The Remote Control:** Takes your command and sends it to the Docker Engine.
2. **Docker Engine (`dockerd`) — The Manager:** Receives your request, checks if the Image is already on your PC, and coordinates the work.
3. **Docker Registry — The Online Warehouse:** An online store (like **Docker Hub**) where Images are stored.
4. **Containerd — The Supervisor:** Part of the Container Runtime. Downloads Images from the Registry, unpacks them, and manages container lifecycles (start, stop, list).
5. **runc — The Builder:** The low-level runtime worker that actually creates the container's bubble and starts the app.
6. **Linux Kernel — The Computer's Brain:** Gives the container its private room (namespaces) and resource limits (cgroups for CPU/RAM) so it stays isolated from the rest of your PC.

---

## 5. Before Containers: Virtual Machines (VMware)

Before containers, teams used **Virtual Machines (VMs)** with tools like **VMware**, **VirtualBox**, and **Hyper-V**:

1. **Physical Servers (1 Computer = 1 App):** Wasteful, like using a whole school bus for one student.
2. **Virtual Machines (VMware):** Divided one big computer into several mini-computers. Like building **separate tiny houses**—each VM needed its **own full Operating System** (Windows/Linux), making it heavy (gigabytes) and slow to boot (minutes).
3. **Containers (Docker):** Like **private apartments in one building**. Every container has its own locked room, but they all share the **same building foundation** (the host's **Linux Kernel**).

| Feature | Virtual Machine (VMware) | Container (Docker) |
| :--- | :--- | :--- |
| **Analogy** | Separate tiny houses | Apartments in one building |
| **Own OS?** | **Yes** (Full OS per VM) | **No** (Shares the host's Kernel) |
| **Size** | Heavy (Gigabytes) | Light (Megabytes) |
| **Startup Time** | Slow (Minutes) | Fast (Milliseconds / Seconds) |

---

## 6. Running a Docker Website on Your PC with a Free Domain

Yes, you can host a website from a Docker container on your own PC and connect it to a free web address:

1. **Run the website in Docker:** Start your app/web server container locally (e.g., on `localhost:8080`).
2. **Get a free domain:**
   * **Free subdomains:** **DuckDNS** (`yourname.duckdns.org`) or **No-IP** (great for home IPs that change).
   * **Instant tunnel URLs:** **Cloudflare Quick Tunnel** (`*.trycloudflare.com`) or **ngrok** (no domain registration needed).
   * **Student perks:** GitHub Student Developer Pack offers free `.me` / `.tech` domains for 1 year.
3. **Connect the internet safely to your PC:**
   * **Option A — Tunneling (Easiest & Safest):** Run **Cloudflare Tunnel** (`cloudflared`) or **ngrok**. It opens a safe outgoing pipe without touching router settings or exposing your home IP.
   * **Option B — Router Port Forwarding + DuckDNS:** Forward ports `80`/`443` on your Wi-Fi router to your PC *(note: blocked if your ISP uses CGNAT)*.

### Things to Remember
* **Your PC must stay powered on and online** for the site to stay live.
* **Keep it secure:** Don't store sensitive personal files inside a container exposed to the public internet.

---

## 7. Quick Cheat Sheet

* **Image** = Packed box (Language + Tools + Code + Startup Command)
* **Container** = Running copy of that Image in its own bubble
* **Container Runtime** = The engine (`containerd` + `runc`) that runs containers
* **Docker Engine** = The manager listening to your `docker` commands
* **Docker Registry** = Online shelf where Images are stored
* **VMware (VM)** = Heavy mini-computer with its own OS; **Docker (Container)** = Lightweight isolated app sharing the host kernel
