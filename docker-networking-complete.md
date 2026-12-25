# Docker Networking Complete Guide (Bridge + Host + NAT)

A complete, beginner-friendly reference merging **Bridge Networking**, **Host Networking**, **NAT & Isolation**, `ip addr show`, and all essential Docker commands with diagrams.

---

## Table of Contents
1. [Docker Network Types Overview](#1-docker-network-types-overview)
2. [Understanding `ip addr show` (Virtual Wires)](#2-understanding-ip-addr-show-virtual-wires)
3. [Essential Container Commands (`ps`, `inspect`, `exec`, `stop`, `rm`)](#3-essential-container-commands)
4. [Bridge Networking (Default vs. Custom)](#4-bridge-networking-default-vs-custom)
5. [Hands-On Lab: Pinging Containers](#5-hands-on-lab-pinging-containers)
6. [How NAT & Bridge Isolation Work](#6-how-nat--bridge-isolation-work)
7. [Host Networking (`--network host`)](#7-host-networking---network-host)
8. [Bridge vs. Host Comparison](#8-bridge-vs-host-comparison)
9. [Quick Command Cheat Sheet](#9-quick-command-cheat-sheet)

---

## 1. Docker Network Types Overview

| Network Type | Analogy | Computers | Best For |
| :--- | :--- | :--- | :--- |
| **Bridge** | Private mobile hotspot / tent | 1 PC | Everyday apps (website + database) |
| **Host** | Living directly inside the house | 1 PC | High-speed apps / many dynamic ports (Linux) |
| **None** | Airplane mode | 1 PC | Offline / isolated tasks |
| **Overlay** | Tunnel between buildings | Many PCs | Multi-server apps (Docker Swarm) |
| **Macvlan / IPvlan** | Gadget on your home Wi-Fi router | 1 PC → LAN | Apps needing a real LAN IP |

---

## 2. Understanding `ip addr show` (Virtual Wires)

Running `ip addr show` (or `ip a`) on Linux or inside a container shows your network interfaces and virtual cables:

```mermaid
flowchart LR
    subgraph Container ["Inside Container (box1)"]
        C_eth0["eth0 (172.18.0.2)"]
    end
    subgraph Host ["On Linux Host PC"]
        Veth["vethXXXX (Virtual Cable)"]
        Bridge["docker0 / br-XXXX (Bridge Switch)"]
        NIC["eth0 / wlan0 (Real Wi-Fi/LAN)"]
    end
    C_eth0 <-->|"Virtual Wire"| Veth <--> Bridge <-->|"NAT"| NIC
```

* **`lo`** (`127.0.0.1`) — Loopback ("myself").
* **`eth0` / `wlan0`** — Your PC's real wired or Wi-Fi network card.
* **`docker0`** (`172.17.0.1/16`) — Docker's default virtual bridge switch.
* **`br-xxxxxxxxxxxx`** — A custom bridge switch created with `docker network create`.
* **`vethxxxxxxx`** — Virtual Ethernet cable connecting each container's `eth0` into the bridge.

> **Windows / Mac Note:** Docker Desktop runs containers inside a hidden Linux VM, so run `sudo docker exec <container> ip addr show` to inspect interfaces inside a container.

---

## 3. Essential Container Commands

### Create & Run a Container
```bash
sudo docker run -d --name box1 alpine sleep 3600
```
* `-d` — Run in the **background**.
* `--name box1` — Friendly name.
* `-p 8080:80` — Map PC port `8080` → container port `80`.

### Check Running & Stopped Containers (`sudo docker ps`)
```bash
sudo docker ps      # Running containers only
sudo docker ps -a   # ALL containers (running + stopped)
```
* Shows `CONTAINER ID`, `IMAGE`, `STATUS` (`Up` or `Exited`), `PORTS`, and `NAMES`.

### Inspect a Container (`sudo docker inspect`)
```bash
sudo docker inspect box1
```
Prints full JSON details (Network, IP Address, MAC Address, Ports, Mounts, Startup Command).
```bash
# Shortcut: print ONLY the container's IP address
sudo docker inspect -f '{{range.NetworkSettings.Networks}}{{.IPAddress}}{{end}}' box1
```

### Open a Shell / Run Commands Inside a Container (`sudo docker exec -it`)
```bash
sudo docker exec -it box1 sh      # Alpine Linux
sudo docker exec -it box1 bash    # Ubuntu / Debian
```
* **`-i`** keeps keyboard input open; **`-t`** gives a terminal prompt. Type `exit` to leave without stopping the container.
* Single-command mode: `sudo docker exec -it box1 ip addr show`

### Stop, Start, and Remove Containers
```bash
sudo docker stop box1    # Gracefully stop
sudo docker start box1   # Start again
sudo docker rm box1      # Delete stopped container
sudo docker rm -f box1   # Force delete running container
```

---

## 4. Bridge Networking (Default vs. Custom)

```mermaid
flowchart LR
    Internet["Outside Internet / Browser"] -->|"-p 8080:80"| Host["Your PC (Bridge / NAT)"]
    subgraph Bridge ["Custom Bridge Network (172.18.0.0/16)"]
        C1["web (172.18.0.2)"]
        C2["db (172.18.0.3)"]
        C1 <-->|"Talk by name (ping db)"| C2
    end
    Host <--> C1
    Host <--> C2
```

| Feature | Default `bridge` (`docker0`) | Custom Bridge (`docker network create`) |
| :--- | :--- | :--- |
| **Talk by IP?** | Yes (`172.17.0.3`) | Yes (`172.18.0.3`) |
| **Talk by Name (DNS)?** | **No** | **Yes** (`ping box2` works automatically) |
| **Isolation** | Shared default pool | Isolated to containers on that network |
| **Best Practice** | Quick tests only | **Always use for real apps** |

### Manage Custom Bridge Networks
```bash
# Create a custom bridge
sudo docker network create my-net

# List all networks
sudo docker network ls
```
Example `sudo docker network ls` output:
```text
NETWORK ID     NAME         DRIVER    SCOPE
74b785836e82   bridge       bridge    local
e6e5f246a378   cg-network   bridge    local
6861008d9a69   host         host      local
d7caeaaa3302   none         null      local
```
* **`bridge`** — Default built-in bridge.
* **`cg-network`** — Custom bridge created by the user (`DRIVER: bridge`).
* **`host`** — Shares host PC network directly.
* **`none`** — Airplane mode (no network).

```bash
sudo docker network inspect my-net                 # See connected containers & IPs
sudo docker network connect my-net box1            # Attach running container
sudo docker network disconnect my-net box1         # Detach container
sudo docker network rm my-net                      # Delete custom network
```

---

## 5. Hands-On Lab: Pinging Containers

```bash
# 1. Create a custom bridge network
sudo docker network create my-net

# 2. Launch two containers on my-net
sudo docker run -d --name box1 --network my-net alpine sleep 3600
sudo docker run -d --name box2 --network my-net alpine sleep 3600

# 3. Check box2's IP
sudo docker exec box2 ip addr show

# 4. Ping box2 from box1 by NAME (and by IP)
sudo docker exec -it box1 ping -c 4 box2
sudo docker exec -it box1 ping -c 4 172.18.0.3

# 5. Clean up
sudo docker stop box1 box2
sudo docker rm box1 box2
sudo docker network rm my-net
```

---

## 6. How NAT & Bridge Isolation Work

### A. How NAT Works in Docker (The Reception Desk)
Your container has a **private fake IP** (like `172.17.0.2`). The outside internet (like `google.com`) has **no idea** where `172.17.0.2` is—thousands of PCs around the world use that exact same private IP!

So Docker uses **NAT (Network Address Translation)** on your PC like a **reception desk**:

1. **Going Out (Container → Internet):**
   * Container (`172.17.0.2`) sends a request: *"Hey Google, send me your homepage!"*
   * Before leaving your PC, Docker's **NAT** erases `172.17.0.2` as the return address and writes **your PC's real IP** (`192.168.1.10`) instead—and writes a note: *"Keep track: `172.17.0.2` asked for this."*
   * Google replies to **your PC** (`192.168.1.10`).
   * NAT checks its note and hands the reply straight to `172.17.0.2`.
2. **Coming In (Internet → Container via `-p 8080:80`):**
   * A visitor knocks on **your PC's door `8080`**.
   * NAT sees your `-p 8080:80` rule and forwards the visitor inside to `172.17.0.2:80`.

```mermaid
flowchart LR
    C["Container (172.17.0.2)"] -->|"1. Request to google.com"| NAT["Docker NAT (Host PC: 192.168.1.10)"]
    NAT -->|"2. Swaps IP to 192.168.1.10"| Internet["Outside Internet (google.com)"]
    Internet -->|"3. Reply to 192.168.1.10"| NAT
    NAT -->|"4. Delivers back to 172.17.0.2"| C
```

### B. Why Bridge A Can't Ping Bridge B (Even Though Both Reach the Internet)
Imagine you created two custom bridges:
* **Bridge A (`net-a`):** `172.18.0.x` (Apartment A)
* **Bridge B (`net-b`):** `172.19.0.x` (Apartment B)

Here is why they can't ping each other, yet both reach Google:
1. **Docker's Isolation Wall (Apartment-to-Apartment = BLOCKED):**
   * Docker automatically puts a firewall rule (`DOCKER-ISOLATION`) between every bridge network.
   * **Why?** Security! If you run *Project A* on `net-a` and *Project B* on `net-b`, Docker makes sure containers from Project A cannot snoop on or ping Project B.
2. **Exit Door to the Street (Apartment → Internet = ALLOWED):**
   * Each bridge has its own **exit path through NAT** to your PC's real Wi-Fi/Ethernet card (`eth0`/`wlan0`).
   * So **Apartment A** can walk out to the street (the internet), and **Apartment B** can walk out to the street—they just don't have a hallway connecting their two apartments directly.

```mermaid
flowchart LR
    BA["Bridge A: net-a (172.18.0.2)"] <-->|"BLOCKED by Docker Isolation"| BB["Bridge B: net-b (172.19.0.2)"]
    BA -->|"Allowed via NAT"| Host["Host PC (eth0 / wlan0)"]
    BB -->|"Allowed via NAT"| Host
    Host --> Internet["Outside Internet"]
```

### C. How to Let a Container Talk to Both Bridges (If You Need To)
If you ever want a container on `net-a` to talk to `net-b`, plug that container into the second bridge too:
```bash
sudo docker network connect net-b my-container
```
Now `my-container` has **two** virtual cables (`eth0` on `net-a`, `eth1` on `net-b`) and can talk to both!

---

## 7. Host Networking (`--network host`)

In **Host** mode, there is **no virtual bridge, no `veth` cable, and no NAT**. The container shares your PC's exact network card, IP address, and ports directly.

```bash
# Start Nginx directly on Host port 80 (no -p needed!)
sudo docker run -d --name my-host-web --network host nginx
curl http://localhost
```

### Port Conflict Gotcha
Because Host containers use your PC's real ports directly, **only one container can use a given port at a time**:

```mermaid
flowchart LR
    W1["web1 (--network host)"] -->|"Claims Port 80 (OK)"| P80["Host PC Port 80"]
    W2["web2 (--network host)"] -->|"Blocked! Port 80 busy"| P80
```

### When to Use Host Networking
* **Use when (Linux):** Apps need hundreds of dynamic ports (VoIP/WebRTC/gaming), maximum speed with zero NAT overhead, local Wi-Fi broadcast discovery (Home Assistant, Pi-hole), or host monitoring (`node_exporter`).
* **Avoid when:** On Windows/Mac (stick to Bridge), running multiple apps on the same port, or when strict isolation is needed.

---

## 8. Bridge vs. Host Comparison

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
| **Own IP?** | **Yes** (`172.17.0.2`) | **No** (Shares host PC's IP) |
| **Needs `-p`?** | **Yes** (`-p 8080:80`) | **No** (`-p` is ignored) |
| **Multiple apps on port 80?** | **Yes** (`-p 8081:80`, `-p 8082:80`) | **No** (Port conflict) |
| **Isolation** | High | Low |
| **Best OS** | Windows, Mac, Linux | Linux |

---

## 9. Quick Command Cheat Sheet

| Task | Command |
| :--- | :--- |
| List networks | `sudo docker network ls` |
| Create custom bridge | `sudo docker network create my-net` |
| Inspect network | `sudo docker network inspect my-net` |
| Run container on custom bridge | `sudo docker run -d --name box1 --network my-net alpine sleep 3600` |
| Run web container with `-p` | `sudo docker run -d --name web --network my-net -p 8080:80 nginx` |
| Run container in Host mode | `sudo docker run -d --name my-web --network host nginx` |
| List running / all containers | `sudo docker ps` / `sudo docker ps -a` |
| Inspect container / get IP | `sudo docker inspect box1` |
| Open shell inside container | `sudo docker exec -it box1 sh` |
| Check interfaces inside container | `sudo docker exec -it box1 ip addr show` |
| Ping container by name | `sudo docker exec -it box1 ping -c 4 box2` |
| Stop / remove container | `sudo docker stop box1` / `sudo docker rm box1` |
| Delete custom network | `sudo docker network rm my-net` |
