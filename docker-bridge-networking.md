# Docker Bridge Networking — Detailed Study Notes & Commands

A complete, beginner-friendly guide to **Docker Bridge Networking**, `ip addr show`, container commands, custom bridge networks, and pinging containers.

---

## 1. What is a Docker Bridge Network?

Think of a **Bridge network** like a **private Wi-Fi hotspot** (or virtual network switch) inside your PC:
* Every container connected to the bridge gets its own **private IP address** (for example, `172.17.0.2`, `172.17.0.3`).
* Containers on the **same bridge** can talk to each other.
* Containers can reach the outside internet through your PC.
* Strangers on the outside internet **cannot** reach inside a bridge container unless you open a port with `-p` (for example, `-p 8080:80`).

```mermaid
flowchart LR
    Internet["Outside Internet / Browser"] -->|"-p 8080:80"| Host["Your PC (docker0 / Bridge)"]
    subgraph Bridge ["Private Bridge Network (172.18.0.0/16)"]
        C1["Container 1: web (172.18.0.2)"]
        C2["Container 2: db (172.18.0.3)"]
        C1 <-->|"ping db / talk by name"| C2
    end
    Host <--> C1
    Host <--> C2
```

---

## 2. Understanding `ip addr show`

When you run `ip addr show` (or `ip a`) on a **Linux** machine (or inside a Linux container), it lists all network cards and virtual cables.

### On the Host PC (Linux)
```bash
ip addr show
```
What you will see:
1. **`lo`** (`127.0.0.1`) — Loopback ("myself"). Used when your PC talks to itself.
2. **`eth0` / `enp0s3` / `wlan0`** — Your PC's **real** wired or Wi-Fi network card.
3. **`docker0`** (`172.17.0.1/16`) — Docker's **default virtual bridge switch** created automatically when Docker starts.
4. **`br-xxxxxxxxxxxx`** — A **custom bridge** switch created when you run `docker network create`.
5. **`vethxxxxxxx@if...`** — Virtual Ethernet cables! Every running container gets one end of a `veth` cable plugged into the bridge (`docker0` or `br-...`).

### Inside a Container
You can also check a container's own IP address from inside it:
```bash
docker exec <container_name> ip addr show
```
* Inside the container, you will see **`lo`** and **`eth0`** (for example, `172.18.0.2/16`). That `eth0` is the container's end of the virtual cable!

> **Note for Windows / Mac Users:** Docker Desktop runs containers inside a hidden lightweight Linux VM, so running `ipconfig` on Windows won't show `docker0`. You can still run `docker exec <container_name> ip addr show` to see the container's Linux network interfaces!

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

---

## 3. Basic Container Commands (Create, Stop, Start, Remove)

### Create & Start a Container (`docker run`)
```bash
# Run an Alpine Linux container in the background (-d) that stays awake for 1 hour
docker run -d --name box1 alpine sleep 3600
```
Common flags:
* `-d` — Run in the **background** (detached mode).
* `--name box1` — Give the container a friendly name.
* `-p 8080:80` — Map PC port `8080` → container port `80`.
* `-it` — Interactive terminal (opens a shell inside the container).

### Check Running & Stopped Containers (`sudo docker ps`)
```bash
# List only currently running containers
sudo docker ps

# List ALL containers (running + stopped)
sudo docker ps -a
```
**What it shows:**
* **`CONTAINER ID`** — Short unique ID of the container.
* **`IMAGE`** — Which blueprint/image it was created from.
* **`STATUS`** — Whether it is `Up` (running) or `Exited` (stopped).
* **`PORTS`** — Which PC ports are mapped to the container (e.g., `0.0.0.0:8080->80/tcp`).
* **`NAMES`** — The friendly name (e.g., `box1`).

### Inspect a Container (`sudo docker inspect`)
```bash
sudo docker inspect box1
```
**What it does:** Prints the complete behind-the-scenes details (in JSON format) about a container, including:
* Its **Network** (`bridge` or custom network like `cg-network`)
* Its **IP Address** and **MAC Address**
* **Port mappings** and **Status** (running/paused/exit code)
* **Mounts/Volumes** and startup **Command**

*(Tip: To print **only** the container's IP address without scrolling through all the JSON):*
```bash
sudo docker inspect -f '{{range.NetworkSettings.Networks}}{{.IPAddress}}{{end}}' box1
```

### Open a Shell / Run Commands Inside a Container (`sudo docker exec -it`)
```bash
# Open an interactive terminal inside a running container (Alpine uses sh, Ubuntu/Debian uses bash)
sudo docker exec -it box1 sh
# or
sudo docker exec -it box1 bash
```
**What the flags mean:**
* **`exec`** — Run a command inside an **already running** container.
* **`-i`** (`--interactive`) — Keeps your keyboard input open so you can type commands.
* **`-t`** (`--tty`) — Gives you a clean terminal screen/prompt.
* Type `exit` when you want to leave the container's shell *(the container keeps running in the background)*.

You can also run a single command without staying inside:
```bash
sudo docker exec -it box1 ip addr show
sudo docker exec -it box1 ping -c 4 box2
```

### Stop a Container
```bash
# Gracefully stop a running container
docker stop box1

# Force-kill immediately if it's stuck
docker kill box1
```

### Start an Existing Stopped Container
```bash
docker start box1
```

### Remove (Delete) a Container
```bash
# Remove a stopped container
docker rm box1

# Force remove a running container
docker rm -f box1
```

---

## 4. Default Bridge vs. Custom Bridge

| Feature | Default `bridge` (`docker0`) | Custom Bridge (`docker network create`) |
| :--- | :--- | :--- |
| **Created by** | Docker automatically | You (`docker network create my-net`) |
| **Talk by IP?** | Yes (`172.17.0.3`) | Yes (`172.18.0.3`) |
| **Talk by Name (DNS)?** | **No!** (Must know IP) | **Yes!** (`ping box2` works automatically) |
| **Isolation** | All default containers share one pool | Only containers you put on `my-net` can talk |
| **Best Practice** | Quick one-off tests only | **Always use for real apps** |

---

## 5. How to Create & Manage a Custom Bridge Network

### Create a Custom Bridge Network
```bash
docker network create my-net
```
*(Optional: specify your own IP range/subnet)*:
```bash
docker network create --driver bridge --subnet 192.168.50.0/24 my-custom-net
```

### List All Networks
```bash
sudo docker network ls
```
Example output:
```text
NETWORK ID     NAME         DRIVER    SCOPE
74b785836e82   bridge       bridge    local
e6e5f246a378   cg-network   bridge    local
6861008d9a69   host         host      local
d7caeaaa3302   none         null      local
```
* **`bridge`** — Docker's built-in default bridge network.
* **`cg-network`** — A **custom bridge** network you created (`DRIVER: bridge`).
* **`host`** — Shares your PC's network directly.
* **`none`** — Airplane mode (no network).

### Inspect a Network (See connected containers & IPs)
```bash
docker network inspect my-net
```

### Attach a Running Container to a Network
```bash
docker network connect my-net existing-container
```

### Disconnect a Container from a Network
```bash
docker network disconnect my-net existing-container
```

### Delete a Custom Network
*(All containers on it must be stopped/disconnected first)*
```bash
docker network rm my-net
```

---

## 6. How to Ping a Container (Step-by-Step Lab)

Let's create a custom bridge network, launch two containers on it, and ping one from the other!

### Step 1: Create the custom bridge network
```bash
docker network create my-net
```

### Step 2: Create two containers on `my-net`
*(We use `alpine` because it is tiny and already has `ping` and `ip` installed.)*
```bash
docker run -d --name box1 --network my-net alpine sleep 3600
docker run -d --name box2 --network my-net alpine sleep 3600
```

### Step 3: Check `box2`'s IP address
```bash
docker exec box2 ip addr show
```
Or grab just the IP address cleanly:
```bash
docker inspect -f '{{range.NetworkSettings.Networks}}{{.IPAddress}}{{end}}' box2
```

### Step 4: Ping `box2` from `box1`!
* **By Name (works on Custom Bridge):**
  ```bash
  docker exec -it box1 ping -c 4 box2
  ```
* **By IP Address (works on Default & Custom Bridge):**
  ```bash
  docker exec -it box1 ping -c 4 172.18.0.3
  ```

### Step 5: Open an interactive shell inside `box1` (Optional)
```bash
docker exec -it box1 sh
# Now you are inside box1! Try:
ip addr show
ping -c 3 box2
exit
```

### Step 6: Clean up when done
```bash
docker stop box1 box2
docker rm box1 box2
docker network rm my-net
```

> **Troubleshooting Tip:**
> * If you get `ping: command not found` inside an Ubuntu/Debian container, install it with: `apt-get update && apt-get install -y iputils-ping` (or use `alpine` for testing).
> * On **Windows/Mac**, you usually cannot `ping 172.17.0.2` directly from your Windows Command Prompt/PowerShell because the bridge lives inside Docker's Linux VM. Always test container-to-container pings using `docker exec`.

---

## 7. How NAT & Bridge Isolation Work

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

## 8. Quick Command Cheat Sheet

| Task | Command |
| :--- | :--- |
| Show network interfaces (Linux / inside container) | `ip addr show` / `docker exec box1 ip addr show` |
| Create custom bridge network | `docker network create my-net` |
| List networks | `docker network ls` |
| Inspect network & container IPs | `docker network inspect my-net` |
| Create & run container on custom bridge | `docker run -d --name box1 --network my-net alpine sleep 3600` |
| Run web container with port mapping | `docker run -d --name web --network my-net -p 8080:80 nginx` |
| List running containers | `docker ps` |
| Stop a container | `docker stop box1` |
| Start a stopped container | `docker start box1` |
| Remove a container | `docker rm box1` |
| Ping `box2` from `box1` | `docker exec -it box1 ping -c 4 box2` |
| Delete custom network | `docker network rm my-net` |
