# Docker Host Networking — Detailed Study Notes & Commands

A simple, complete guide to **Docker Host Networking** (`--network host`), how it differs from Bridge, how `ip addr show` looks, commands, and when to use it.

---

## 1. What is Docker Host Networking?

Remember the **House & Tent** analogy:
* **Bridge** = The container sits in a **separate tent** in your backyard with its own private IP (`172.17.0.2`), and you use `-p 8080:80` to forward visitors from your House to the Tent.
* **Host (`--network host`)** = **No tent, no separate IP, no forwarding!** The container lives **directly inside your House** and shares your PC's exact network card, IP address, and ports.

```mermaid
flowchart LR
    Internet["Outside Internet / Browser"] -->|"Direct to PC Port 80 (No -p needed!)"| Host["Your PC Network (e.g. 192.168.1.10)"]
    subgraph HostPC ["Your PC (Same Network Stack)"]
        Host <--> Container["Container (--network host) — Uses PC's IP & Ports Directly"]
    end
```

---

## 2. How `ip addr show` Looks in Host Mode

In **Bridge** mode, running `docker exec box1 ip addr show` shows a tiny container-only `eth0` with `172.17.0.2`.

In **Host** mode:
```bash
docker run -d --name host-box --network host alpine sleep 3600
docker exec host-box ip addr show
```
What you will see:
* It shows **your PC's exact network interfaces** (`lo`, `eth0` / `wlan0` with your real IP like `192.168.1.10`, and even `docker0`!).
* There is **no `veth` virtual cable** and **no `172.17.x.x` container IP** because the container is not in a separate network bubble.

---

## 3. Bridge vs. Host Comparison

```mermaid
flowchart TB
    subgraph BridgeMode ["Bridge Mode (Separate Tent + -p)"]
        I1["Internet"] -->|"Port 8080"| H1["Host PC (192.168.1.10)"]
        H1 -->|"-p 8080:80 (NAT)"| C1["Container (172.17.0.2 : Port 80)"]
    end
    subgraph HostMode ["Host Mode (No Tent, Direct)"]
        I2["Internet"] -->|"Port 80 (Direct)"| H2["Host PC (192.168.1.10)"]
        H2 --- C2["Container (Shares 192.168.1.10 : Port 80)"]
    end
```

| Feature | Bridge (`--network bridge`) | Host (`--network host`) |
| :--- | :--- | :--- |
| **Analogy** | Separate tent in the backyard | Living directly inside the house |
| **Own IP address?** | **Yes** (e.g., `172.17.0.2`) | **No** (Shares the host PC's IP) |
| **Needs `-p` port mapping?** | **Yes** (`-p 8080:80`) | **No** (`-p` is ignored!) |
| **Multiple apps on port 80?** | **Yes** (`-p 8081:80`, `-p 8082:80`) | **No** (Only 1 app can use port 80) |
| **Network speed** | Very fast (tiny NAT overhead) | **Maximum speed** (zero NAT overhead) |
| **Isolation / Security** | High (separate network bubble) | Low (shares host network directly) |
| **Works best on** | Windows, Mac, and Linux | **Linux** |

---

## 4. Hands-On Commands (Create, Test, Stop, Remove)

### Step 1: Start a Web Server in Host Mode
```bash
docker run -d --name my-host-web --network host nginx
```
* Notice we did **not** type `-p 80:80`.
* Because Nginx listens on port `80` inside the container, it immediately opens **port `80` on your PC**!

### Step 2: Test It
Open `http://localhost` (port `80`) or run:
```bash
curl http://localhost
```

### Step 3: Check Network Interfaces Inside the Container
```bash
docker exec my-host-web ip addr show
```

### Step 4: Stop & Remove the Container
```bash
docker stop my-host-web
docker rm my-host-web
```

---

## 5. The #1 Gotcha: Port Conflicts!

Because `--network host` uses your PC's real ports directly, **two containers cannot use the same port at the same time**:

```bash
# Container 1 grabs port 80 — works!
docker run -d --name web1 --network host nginx

# Container 2 tries to grab port 80 — FAILS ("Address already in use")!
docker run -d --name web2 --network host nginx
```
*(If you need to run `web1` and `web2` both listening on port 80, use **Bridge** mode with `-p 8081:80` and `-p 8082:80`.)*

```mermaid
flowchart LR
    W1["web1 (--network host)"] -->|"Claims Port 80 (OK)"| P80["Host PC Port 80"]
    W2["web2 (--network host)"] -->|"Blocked! Port 80 busy"| P80
```

---

## 6. When to Use Host Networking (and When NOT To)

### Use `--network host` when:
1. **An app needs hundreds of ports:** Game servers, VoIP, or WebRTC video apps that open many dynamic ports (avoids writing dozens of `-p` flags).
2. **Maximum speed is critical:** High-traffic reverse proxies (Nginx/Traefik) or media streaming servers where avoiding NAT translation saves CPU and latency.
3. **Discovering local Wi-Fi devices:** Smart-home tools like **Home Assistant** or **Pi-hole** that need to hear local LAN/Wi-Fi broadcast signals (mDNS/UPnP).
4. **Monitoring the host PC:** Tools like **Prometheus `node_exporter`** that need to read the host machine's real network traffic.

### Do NOT use `--network host` when:
1. **You are on Windows or Mac:** Docker Desktop runs inside a Linux VM, so `--network host` doesn't behave the same as native Linux. Stick to **Bridge**.
2. **You run multiple apps using the same port:** They will clash over the port.
3. **You want strict network isolation:** Keep normal websites and databases safely isolated in a **Custom Bridge** network.

---

## 7. Quick Command Cheat Sheet

| Task | Command |
| :--- | :--- |
| Run container in Host mode | `docker run -d --name my-web --network host nginx` |
| Check network interfaces inside container | `docker exec my-web ip addr show` |
| List running containers | `docker ps` |
| Stop a container | `docker stop my-web` |
| Remove a container | `docker rm my-web` |
| Inspect container network mode | `docker inspect -f '{{.HostConfig.NetworkMode}}' my-web` |
