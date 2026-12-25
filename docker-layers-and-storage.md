# Docker Image Layers, Container Layers, Volumes & Bind Mounts — Complete Study Notes

A comprehensive, visual, and practical guide to how Docker stores filesystems, builds immutable image layers, isolates container changes with Copy-on-Write (CoW), handles lifecycle deletion (`stop`, `rm`, `--rm`, `rmi`), and persists data with Volumes and Bind Mounts.

---

## Table of Contents

1. [The Core Idea: Why Docker Uses Layers](#1-the-core-idea-why-docker-uses-layers)
2. [Docker Image Layers (Read-Only Stack)](#2-docker-image-layers-read-only-stack)
3. [Docker Container Layers (Read-Write Layer)](#3-docker-container-layers-read-write-layer)
4. [Copy-on-Write (CoW) & OverlayFS Under the Hood](#4-copy-on-write-cow--overlayfs-under-the-hood)
5. [What Gets Deleted vs. What Remains (`stop`, `rm`, `--rm`, `rmi`)](#5-what-gets-deleted-vs-what-remains-stop-rm---rm-rmi)
6. [Build-Time vs. Runtime: Code, Dependencies & Metadata](#6-build-time-vs-runtime-code-dependencies--metadata)
7. [Why Read-Only Image Layers Are Kept](#7-why-read-only-image-layers-are-kept)
8. [Persistent Storage: Volumes vs. Bind Mounts vs. `tmpfs`](#8-persistent-storage-volumes-vs-bind-mounts-vs-tmpfs)
9. [Deep Dive: MySQL Container Example (`-v` + `--rm`)](#9-deep-dive-mysql-container-example--v----rm)
10. [Exact Difference: Volume vs. Bind Mount on the Same Example](#10-exact-difference-volume-vs-bind-mount-on-the-same-example)
11. [CLI Cheat Sheet & Best Practices](#11-cli-cheat-sheet--best-practices)

---

## 1. The Core Idea: Why Docker Uses Layers

If you run 10 containers from a `200 MB` Ubuntu + Python image:
- **Without layers**, Docker would have to copy `200 MB × 10 = 2 GB` of files onto your disk, and starting each container would take several seconds or minutes.
- **With layers**, Docker stores the `200 MB` image **once** as a stack of **read-only** layers, and gives each container a tiny, empty **read-write** layer on top (`0 B` at startup).

```text
  Container 1 [R/W]     Container 2 [R/W]     Container 3 [R/W]
         │                     │                     │
         └─────────────────────┼─────────────────────┘
                               ▼
              ┌─────────────────────────────────┐
              │   Shared Read-Only Image Stack  │  (Stored ONCE on disk: 200 MB)
              └─────────────────────────────────┘
```

This is powered by a **Union Filesystem** (on modern Linux systems, Docker uses **`overlay2`**), which merges multiple directories on disk into a single unified view (`/`).

---

## 2. Docker Image Layers (Read-Only Stack)

A **Docker Image** is not one giant monolithic file. It is a **stack of immutable, read-only filesystem layers**, stacked one on top of another.

### 2.1 How `Dockerfile` Instructions Create Layers

When you run `docker build`, Docker reads your `Dockerfile` from top to bottom. Each instruction that **adds or modifies files** creates a new read-only layer containing *only the difference (delta)* from the layer below it.

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ Dockerfile Instruction              │ Image Layer Created (Read-Only)   │
├─────────────────────────────────────┼───────────────────────────────────┤
│ CMD ["python3", "app.py"]           │ Layer 4: Metadata only (0 B)      │
│ COPY ./app /app                     │ Layer 3: App code (14 MB)         │
│ RUN apt-get install -y python3      │ Layer 2: Python runtime (85 MB)   │
│ FROM ubuntu:22.04                   │ Layer 1: Base OS rootfs (77 MB)   │
└─────────────────────────────────────┴───────────────────────────────────┘
```

### 2.2 Which Instructions Create Filesystem Layers vs. Metadata?

Not every `Dockerfile` line creates a filesystem layer with files:

| `Dockerfile` Instruction | Creates Filesystem Layer? | What It Stores |
| :--- | :---: | :--- |
| `FROM` | **Yes** | Pulls the base image's existing read-only layers |
| `RUN` | **Yes** | Executes a command and saves all added/changed/deleted files as a new layer |
| `COPY` | **Yes** | Copies files/folders from your build context into a new layer |
| `ADD` | **Yes** | Copies files (and can auto-extract `.tar` archives) into a new layer |
| `ENV` | **Metadata only (0 B)** | Sets default environment variables in the image config JSON |
| `WORKDIR` | **Metadata / Empty dir** | Sets the default working directory |
| `EXPOSE` | **Metadata only (0 B)** | Documents which port the container listens on |
| `LABEL` | **Metadata only (0 B)** | Key-value metadata (author, version, description) |
| `CMD` / `ENTRYPOINT` | **Metadata only (0 B)** | Default command executed when a container starts |

### 2.3 Content-Addressable Storage & Build Cache

Every image layer is identified by a cryptographic **SHA-256 digest** of its contents and parent history. Because layers are immutable:

1. **Layer Caching**: When you rebuild your image after editing `app.py`, Docker sees that `FROM ubuntu:22.04` and `RUN apt-get install -y python3` have not changed. It reuses those cached layers in milliseconds and only rebuilds `COPY ./app /app`.
2. **Cross-Image Sharing**: If Image A (`my-python-api`) and Image B (`my-worker`) both start with `FROM ubuntu:22.04` and install `python3`, they **share the exact same physical layer files on disk**.
3. **Order Matters**: Always place things that change **rarely** (OS packages, `requirements.txt`, `package.json`) near the **top** of your `Dockerfile`, and things that change **often** (`COPY . .`) near the **bottom**.

```dockerfile
# GOOD: Dependencies are cached even when app code changes
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
CMD ["python", "app.py"]
```

```dockerfile
# BAD: Every code edit invalidates the pip install cache!
FROM python:3.11-slim
WORKDIR /app
COPY . .
RUN pip install --no-cache-dir -r requirements.txt
CMD ["python", "app.py"]
```

### 2.4 Inspecting Image Layers

You can view every layer in an image using `docker history`:

```bash
docker history mysql:8.0
```

This shows each layer's creation command, size, and age. Layers marked `<missing>` in older history outputs simply mean they were built on another machine (like Docker Hub's build servers) or squashed, while still existing as valid layers in the image manifest.

---

## 3. Docker Container Layers (Read-Write Layer)

When you run `docker run <image>`, Docker creates a **Container** by taking the read-only image stack and adding **one thin Read/Write (R/W) layer** on top.

```mermaid
flowchart TB
    subgraph Container["Running Container (Merged View: /)"]
        RW["Container Read/Write Layer (upperdir) — Starts at 0 B"]
        L3["Image Layer 3: COPY ./app /app (Read-Only)"]
        L2["Image Layer 2: RUN apt-get install python3 (Read-Only)"]
        L1["Image Layer 1: FROM ubuntu:22.04 (Read-Only)"]
    end
    RW --> L3 --> L2 --> L1
```

### 3.1 What Exactly Does the Read/Write Layer Contain?

At container creation, the R/W layer is **completely empty (`0 B`)**. As the container runs, it stores **only the filesystem changes** made by that specific container:

```text
Container R/W Layer (upperdir)
├── /app/config.json          ← Modified file (copied up from image & edited)
├── /var/log/app.log          ← Newly created file (logs, temp files, caches)
├── /tmp/session.dat          ← Newly created file
└── /app/.wh.old_script.sh    ← "Whiteout" file (marks old_script.sh as deleted)
```

Specifically, the R/W layer holds **4 types of entries**:

1. **Newly Created Files & Directories**
   - Log files (`/var/log/...`), temporary files (`/tmp/...`), PID files, caches, or packages installed manually inside a running container (`docker exec ... apt install`).
2. **Modified Copies of Image Files (Copy-on-Write)**
   - If the container modifies a file that originally came from a read-only image layer, Docker copies that file into the R/W layer first and applies the edits there.
3. **Whiteout Files (Deletions)**
   - If a process inside the container runs `rm /app/old_script.sh`, Docker cannot delete it from the read-only image layer. Instead, it creates a special **whiteout** entry (e.g., a `0/0` character device in `overlay2` or `.wh.<filename>` marker) in the R/W layer that hides the file from the container's merged view.
4. **Metadata Changes**
   - Running `chmod`, `chown`, or `touch` on an existing image file also triggers a copy-up into the R/W layer because file permissions and timestamps are part of the inode metadata.

### 3.2 What Is *NOT* in the Read/Write Layer?

- **Unchanged image files** — read directly from the shared read-only image layers (`lowerdir`).
- **Docker Volumes** — stored in `/var/lib/docker/volumes/...` on the host, bypassing the R/W layer.
- **Bind Mounts** — stored in your chosen host directory, bypassing the R/W layer.
- **In-memory filesystems** (`tmpfs`, `/proc`, `/sys`) — live only in RAM.

### 3.3 Inspecting What Is Inside a Container's R/W Layer

You can inspect every file added, changed, or deleted in a container's R/W layer at any time:

```bash
docker diff <container_name_or_id>
```

The output prefixes each path with a single letter:
- `A` — **Added** (new file or directory created in the R/W layer)
- `C` — **Changed** (existing file/dir copied up and modified in the R/W layer)
- `D` — **Deleted** (whiteout marker created in the R/W layer)

To see how much disk space a container's R/W layer is currently using:

```bash
docker ps -s
```

Look at the `SIZE` column:
- `12.4MB (virtual 188MB)` means the container's **R/W layer** is using `12.4 MB`, while the shared **read-only image** is `176 MB`.

---

## 4. Copy-on-Write (CoW) & OverlayFS Under the Hood

Docker's default storage driver on Linux is **`overlay2`**, which uses four directory concepts:

| OverlayFS Directory | Role in Docker |
| :--- | :--- |
| **`lowerdir`** | The stack of **Read-Only image layers** (can be multiple layers separated by `:`) |
| **`upperdir`** | The **Container's Read-Write layer** (all runtime changes go here) |
| **`workdir`** | Internal scratch directory used by the kernel to make atomic filesystem operations |
| **`merged`** | The **unified mount point** (`/`) that the container actually sees |

### Step-by-Step: How Operations Work

1. **Reading a file (`/usr/bin/python3`)**:
   - Kernel checks `upperdir` (R/W layer). Not there.
   - Kernel checks `lowerdir` (Image layers) from top to bottom. Finds it in Layer 2 and reads it directly. Zero copying occurs.
2. **Creating a new file (`/tmp/hello.txt`)**:
   - Written directly to `upperdir` (R/W layer).
3. **Modifying an existing image file (`/app/config.json`)**:
   - Kernel sees `/app/config.json` is in `lowerdir` (Read-Only).
   - Kernel performs **Copy-up**: copies `/app/config.json` from `lowerdir` into `upperdir`.
   - Applies the write to the copy in `upperdir`.
   - From now on, this container sees the version in `upperdir`. **Other containers sharing the same image still see the original untouched file in `lowerdir`.**
4. **Deleting an existing image file (`/app/old.txt`)**:
   - Kernel creates a whiteout file in `upperdir` that masks `/app/old.txt` in the `merged` view.
   - The file still exists in `lowerdir` for other containers.

```text
Container A edits config.json           Container B (untouched)
┌───────────────────────────┐           ┌───────────────────────────┐
│ R/W: config.json (v2)     │           │ R/W: (empty)              │
└─────────────┬─────────────┘           └─────────────┬─────────────┘
              │ copy-up on write                      │ reads directly
              ▼                                       ▼
┌───────────────────────────────────────────────────────────────────┐
│ Shared Read-Only Image Layer: config.json (v1) — UNTOUCHED        │
└───────────────────────────────────────────────────────────────────┘
```

> **Performance Tip:** Because modifying a large file (e.g., a 2 GB database file) inside an image triggers a **copy-up** of the entire file into `upperdir` on the first write, you should **never** store databases or heavy write workloads inside the container's R/W layer. Always use a **Volume**.

---

## 5. What Gets Deleted vs. What Remains (`stop`, `rm`, `--rm`, `rmi`)

Understanding what survives each Docker lifecycle command prevents accidental data loss and helps keep your disk clean.

| Resource | `docker stop` | `docker rm` | `docker rm -v` | `docker rmi` |
| :--- | :---: | :---: | :---: | :---: |
| **Running processes & RAM (`tmpfs`)** | **Deleted** | Already gone | Already gone | — |
| **Container R/W layer (`upperdir`)** | **Kept** | **Deleted** | **Deleted** | — |
| **Container metadata & logs** | **Kept** | **Deleted** | **Deleted** | — |
| **Anonymous Volumes** (`-v /data`) | **Kept** | **Kept** (dangling) | **Deleted** | — |
| **Named Volumes** (`-v myvol:/data`) | **Kept** | **Kept** | **Kept** | — |
| **Bind Mounts** (`-v ./host:/app`) | **Kept** | **Kept** | **Kept** | — |
| **Read-Only Image Layers** | **Kept** | **Kept** | **Kept** | **Deleted** *(if unused)* |

### Lifecycle Breakdown

1. **`docker stop <container>`**
   - Sends `SIGTERM` (then `SIGKILL` after 10s) to the main process.
   - **Deleted:** Process memory, CPU state, and `tmpfs` mounts.
   - **Kept:** The container's **Read/Write layer**, logs, container configuration, and all volumes. If you run `docker start <container>`, everything in the R/W layer is still there.

2. **`docker rm <container>`** *(or automatic removal via `--rm` when the container stops)*
   - **Deleted:** The container's **Read/Write layer** (every file added, edited, or deleted at runtime), container logs, and container-level metadata (ID, name, IP, port bindings).
   - **Kept:** The underlying **Read-Only Image layers**, **Named Volumes**, **Bind Mounts**, and **Anonymous Volumes** (unless you pass `-v`).

3. **`docker rm -v <container>`**
   - Same as `docker rm`, plus it **deletes Anonymous Volumes** attached to that container. **Named Volumes** and **Bind Mounts** are still **kept**.

4. **`docker rmi <image>`**
   - **Deleted:** The **Read-Only Image layers**—*only* if no other image or container (running or stopped) references them.

5. **What survives *all* of the above?**
   - **Named Volumes** (only removed with `docker volume rm <name>` or `docker volume prune`).
   - **Bind Mounts** (Docker **never** deletes files in your host directories).

---

## 6. Build-Time vs. Runtime: Code, Dependencies & Metadata

A common point of confusion is: *"If `docker rm` or `--rm` deletes the container, do my code files, dependencies, and metadata also get deleted?"*

The answer depends on **when** they were added:

| Item | Added at **Build Time** (`Dockerfile` → Image) | Added/Changed at **Runtime** (`docker run` / `exec` → Container) |
| :--- | :--- | :--- |
| **Metadata** | `ENV`, `CMD`, `ENTRYPOINT`, `EXPOSE`, `WORKDIR`, `LABEL` <br>→ **Remains** (baked into Image config) | Container ID, container name, `-p` port mappings, network IP, exit code, stdout/stderr logs <br>→ **Deleted** on `docker rm` |
| **Code files** | Files copied via `COPY` or `ADD` <br>→ **Remains** (stored in Read-Only Image layers) | Code edited or files created inside the running container <br>→ **Deleted** on `docker rm` *(unless in a Volume/Bind Mount)* |
| **Dependencies** | Packages installed via `RUN apt-get` / `pip install` / `npm install` <br>→ **Remains** (stored in Read-Only Image layers) | Packages installed manually inside a running container (`docker exec ... pip install`) <br>→ **Deleted** on `docker rm` |

### Turning Runtime Changes into an Image (`docker commit`)

If you ever *did* make changes inside a running container's R/W layer and wanted to save them permanently, `docker commit <container> <new-image-name>` freezes the container's R/W layer into a new **Read-Only Image layer**. However, in practice, it is always better to put changes in your `Dockerfile` and rebuild so builds stay reproducible.

---

## 7. Why Read-Only Image Layers Are Kept

Why doesn't Docker delete the read-only image layers when you remove a container? Think of the **Image** as a **blueprint (or class)** and the **Container** as a **running instance (or object)**:

1. **Multi-Container Sharing**:
   - Five containers running from `mysql:8.0` all share the exact same read-only layers on disk. Deleting Container 1 cannot delete the shared layers without breaking Containers 2–5.
2. **Instant Clean Restarts**:
   - Docker encourages **ephemeral containers**—stopping and removing a container, then launching a fresh one. Keeping the read-only layers locally means `docker run` starts a clean container in milliseconds without re-downloading hundreds of megabytes from Docker Hub.
3. **Immutability & Reproducibility**:
   - Because containers can never alter read-only image layers, every new container is guaranteed to start from the exact same uncorrupted baseline.
4. **Faster Rebuilds (Build Cache)**:
   - Local read-only layers act as a build cache for `docker build`.
5. **Easy Rollbacks**:
   - Keeping versioned image layers (`myapp:v1`, `myapp:v2`) lets you roll back instantly if a deployment fails.

---

## 8. Persistent Storage: Volumes vs. Bind Mounts vs. `tmpfs`

Because a container's R/W layer is **ephemeral** (deleted on `docker rm`) and slower for heavy writes (due to Copy-on-Write), Docker provides **mounts** that bypass the UnionFS entirely.

```text
                HOST MACHINE
  ┌──────────────────────────────────────────────────────┐
  │                                                      │
  │  /var/lib/docker/volumes/pgdata/_data/   (Volume)    │◄── Managed by Docker
  │  /Users/you/my-app/src/                  (Bind Mount)│◄── Managed by you
  │  Host RAM                                (tmpfs)     │◄── Memory only
  │                                                      │
  └───────────────────┬──────────────────────┬───────┬───┘
                      │                      │       │
                      ▼                      ▼       ▼
  ┌──────────────────────────────────────────────────────┐
  │ CONTAINER                                            │
  │  ├── /var/lib/postgresql/data  (Volume)              │
  │  ├── /app/src                  (Bind Mount)          │
  │  ├── /app/secrets              (tmpfs — RAM only)    │
  │  ├── /var/log/app.log          (Container R/W Layer) │◄── Deleted on `docker rm`
  │  └── /usr/bin/python3          (Image R/O Layers)    │◄── Immutable
  └──────────────────────────────────────────────────────┘
```

### 8.1 Docker Volumes

Volumes are **the preferred way** to persist data generated by and used by Docker containers.
- **Managed by Docker**: Stored in a dedicated area on the host (`/var/lib/docker/volumes/<volume-name>/_data/` on Linux, or inside Docker Desktop's Linux VM on Windows/macOS).
- **Named vs. Anonymous**:
  - **Named Volume**: `-v mydb-vol:/var/lib/mysql` — has a human-readable name, easy to reuse across containers, survives `docker rm -v`.
  - **Anonymous Volume**: `-v /var/lib/mysql` — Docker generates a random 64-char hex ID; hard to reuse; deleted by `docker rm -v`.
- **Pre-population**: If you mount an **empty** volume into a container directory that already has files in the image, Docker **copies those image files into the volume** before starting the container.

### 8.2 Bind Mounts

Bind mounts link **any specific file or directory on your host machine** directly into a container.
- **Managed by You**: You specify a host path starting with `/`, `./`, or a Windows path like `D:\app\src`.
- **Shadowing (No Pre-population)**: Unlike volumes, a bind mount **completely hides** whatever existed at that target path inside the image. If your host folder is empty, the container sees an empty folder.
- **Read-Only Bind Mounts**: Append `:ro` (e.g., `-v ./nginx.conf:/etc/nginx/nginx.conf:ro`) so the container can read the config file but cannot modify or delete it on your host.
- **Ideal Use Case**: Local development with hot-reload (edit code in VS Code on your host, and the container sees the change immediately) or injecting host config files.

### 8.3 `tmpfs` Mounts (Linux)

- Stored **only in host RAM**—never written to disk, never saved in the R/W layer, and wiped immediately when the container stops.
- **Syntax**: `--tmpfs /app/cache` or `--mount type=tmpfs,destination=/app/cache,tmpfs-size=64m`
- **Ideal Use Case**: Sensitive secrets, session tokens, or high-speed temporary scratch files.

### 8.4 Full Comparison: Volumes vs. Bind Mounts

| Feature | **Docker Volume** | **Bind Mount** |
| :--- | :--- | :--- |
| **Syntax (`-v`)** | `-v mydata:/app/data` (name, no slash) | `-v ./src:/app/src` (host path with `/` or `./`) |
| **Syntax (`--mount`)** | `--mount type=volume,src=mydata,dst=/app/data` | `--mount type=bind,src=./src,dst=/app/src` |
| **Who manages location?** | Docker (`/var/lib/docker/volumes/...`) | You (any host path) |
| **Pre-populated from image?** | **Yes** (if volume is empty) | **No** (host folder shadows image contents) |
| **Performance (macOS / Win)** | **Fast** (native Linux VM storage) | **Slower** on large trees (crosses host–VM boundary) |
| **Linux permissions (`chown`)** | **Works cleanly** | Can fail or mismatch on Windows/macOS |
| **Editable from host IDE?** | No (hidden in Docker storage) | **Yes** (direct access in VS Code / Explorer) |
| **Tracked by `docker volume ls`?** | **Yes** | **No** |
| **Deleted on `docker rm`?** | **No** | **No** |

---

## 9. Deep Dive: MySQL Container Example (`-v` + `--rm`)

Let's examine this real-world command in full detail:

```bash
sudo docker run -d --rm --name mydb -v mydb-vol:/var/lib/mysql -e MYSQL_ROOT_PASSWORD=root mysql
```

### 9.1 Flag-by-Flag Breakdown

1. **`sudo`**: Runs the command as root (required on Linux if your user is not in the `docker` group).
2. **`docker run`**: Creates and starts a new container from an image.
3. **`-d` (Detached)**: Runs the container in the background and prints its container ID instead of blocking your terminal.
4. **`--rm`**: Automatically deletes the container (and its R/W layer) as soon as it stops.
5. **`--name mydb`**: Assigns the friendly name `mydb` instead of a random name.
6. **`-v mydb-vol:/var/lib/mysql`**: Creates (if needed) and mounts the named volume `mydb-vol` to `/var/lib/mysql` inside the container, which is where MySQL stores all databases, tables, and indexes.
7. **`-e MYSQL_ROOT_PASSWORD=root`**: Sets an environment variable inside the container. On first boot, the official `mysql` image reads this variable to initialize the `root` user password.
8. **`mysql`**: The image to run (defaults to `mysql:latest`).

### 9.2 What Happens Across the Container Lifecycle?

1. **First `docker run`:**
   - Docker pulls `mysql` (read-only image layers) if not already cached.
   - Docker creates the volume `mydb-vol` on the host (`/var/lib/docker/volumes/mydb-vol/_data/`).
   - Docker creates container `mydb` with an empty R/W layer.
   - MySQL initializes system databases inside `/var/lib/mysql` → **written directly into `mydb-vol`**.
2. **While running:**
   - Every `CREATE TABLE` and `INSERT` goes straight into `mydb-vol`, bypassing the container's R/W layer.
   - Container logs or temp files outside `/var/lib/mysql` go into the container's R/W layer.
3. **When you run `docker stop mydb`:**
   - Because of **`--rm`**, Docker immediately deletes the `mydb` container, its R/W layer, and its container-level metadata.
   - The **`mysql` image** (MySQL binaries, `ENV`, `CMD`, `EXPOSE 3306`) **remains** on disk.
   - The **`mydb-vol` volume** (all your database tables and data) **remains** on disk.
4. **Second `docker run` (same command):**
   - Docker spins up a brand-new container from the cached `mysql` image and attaches the existing `mydb-vol`.
   - MySQL sees `/var/lib/mysql` is already initialized and **all your databases and tables are still there**.

### 9.3 Example with a Custom Network (`blog-my-db`)

```bash
sudo docker run -d --name blog-my-db --rm -v blog-db-vol:/var/lib/mysql -e MYSQL_ROOT_PASSWORD=root --network blog-net mysql
```

- **`--name blog-my-db`**: Names the container `blog-my-db` (also acts as its DNS hostname inside `blog-net`).
- **`--rm`**: Auto-deletes the container and its R/W layer when stopped.
- **`-v blog-db-vol:/var/lib/mysql`**: Persists all MySQL data in the named volume `blog-db-vol` even after `--rm` removes the container.
- **`-e MYSQL_ROOT_PASSWORD=root`**: Sets the initial MySQL `root` password.
- **`--network blog-net`**: Attaches the container to the custom Docker network `blog-net` (create it first with `docker network create blog-net`) so other containers on `blog-net` (e.g., your blog backend) can connect using host `blog-my-db` and port `3306`.

---

## 10. Exact Difference: Volume vs. Bind Mount on the Same Example

Compare these two commands side by side:

```bash
# Option A: Named Volume
docker run -d --rm --name mydb -v mydb-vol:/var/lib/mysql -e MYSQL_ROOT_PASSWORD=root mysql

# Option B: Bind Mount
docker run -d --rm --name mydb -v ./my-mysql-data:/var/lib/mysql -e MYSQL_ROOT_PASSWORD=root mysql
```

1. **Folder Ownership**:
   - **Option A (`mydb-vol`)**: Docker creates and owns `/var/lib/docker/volumes/mydb-vol/_data/`.
   - **Option B (`./my-mysql-data`)**: You own `./my-mysql-data` in your current working directory.
2. **Initial Files**:
   - **Option A**: If `mydb-vol` is empty and the `mysql` image had default files in `/var/lib/mysql`, Docker copies them into `mydb-vol` first.
   - **Option B**: `./my-mysql-data` completely shadows `/var/lib/mysql` inside the container.
3. **Database Compatibility & Speed**:
   - **Option A**: Recommended for MySQL. Linux file permissions (`mysql:mysql`) and `fsync` I/O work natively and fast on Linux, macOS, and Windows.
   - **Option B**: On Windows/macOS, MySQL inside a bind mount often suffers from slow disk I/O and permission errors (`chown` failures) across the host–VM filesystem bridge.
4. **Cleanup**:
   - **Option A**: Tracked by Docker (`docker volume ls`, `docker volume rm mydb-vol`).
   - **Option B**: Invisible to `docker volume ls`; managed manually via your file manager or `rm`.

---

## 11. CLI Cheat Sheet & Best Practices

### Inspecting Images & Layers
```bash
docker images                      # List local images and their total sizes
docker history <image>             # Show each read-only layer in an image
docker inspect <image>             # Show image metadata (ENV, CMD, layer SHA256s)
```

### Inspecting Container R/W Layers
```bash
docker ps -s                       # Show running containers + R/W layer size
docker diff <container>            # List Added (A), Changed (C), Deleted (D) files in R/W layer
```

### Managing Volumes
```bash
docker volume ls                   # List all Docker volumes
docker volume create myvol         # Create a named volume manually
docker volume inspect myvol        # Show exact host Mountpoint path
docker volume rm myvol             # Delete a specific unused volume
docker volume prune                # Delete all unused volumes (careful!)
```

### Cleaning Up Unused Layers & Containers
```bash
docker container prune             # Remove all stopped containers (and their R/W layers)
docker image prune                 # Remove dangling (<none>) untagged layers
docker image prune -a              # Remove ALL images not used by any container
docker system df                   # Show disk usage breakdown (images, containers, volumes)
```

### Golden Rules to Remember
1. **Treat containers as disposable**: Never rely on the container's R/W layer for important data.
2. **Use Volumes for stateful data**: Databases, uploads, and caches belong in Named Volumes.
3. **Use Bind Mounts for dev & configs**: Mount your local source code during development and config files with `:ro`.
4. **Order your `Dockerfile` from least-changed to most-changed**: Maximize read-only layer caching for fast builds.

---

## 12. Multi-Stage Builds (Shrinking Image Layers)

Because every `RUN` and `COPY` adds a permanent read-only layer, a naive `Dockerfile` can accidentally ship compilers, build tools, and temporary caches in the final image.

**Multi-stage builds** solve this by using one temporary stage to compile/build, and a clean minimal stage for the final image—discarding all intermediate build layers.

```dockerfile
# Stage 1: Build stage (heavy SDK, compilers, dev dependencies)
FROM node:20 AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: Production stage (tiny runtime image, only compiled output)
FROM node:20-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
CMD ["node", "dist/server.js"]
```

```text
Builder Stage (1.1 GB) — discarded after build!
  ├── node:20 base + gcc/python
  └── src/ + tests/ + dev tools

Final Production Image (140 MB) — only what is needed to run!
  ├── node:20-alpine base
  └── dist/ + production node_modules
```

---

## 13. Common Pitfalls & Troubleshooting

### 13.1 Forgetting `.dockerignore`
When you run `COPY . .`, Docker sends your entire build directory to the daemon. Without a `.dockerignore` file, huge folders like `node_modules/`, `.git/`, or local `.env` secrets get baked into a read-only image layer—slowing builds and leaking secrets.

Always create a `.dockerignore` next to your `Dockerfile`:
```text
node_modules
.git
.env
*.log
dist
```

### 13.2 Deleting Files in a Later `RUN` Layer Doesn't Shrink the Image
If Layer 1 downloads a `500 MB` archive and Layer 2 runs `rm archive.tar.gz`, **the final image is still 500 MB**! Layer 2 only adds a whiteout marker; Layer 1 still holds the `500 MB` file.

**Fix:** Download, extract, and delete in the **same `RUN` instruction**:
```dockerfile
RUN curl -O https://example.com/big.tar.gz \
    && tar -xzf big.tar.gz \
    && rm big.tar.gz
```

### 13.3 Anonymous Volume Buildup
Some images (like `mysql` or `postgres`) declare `VOLUME /var/lib/mysql` in their `Dockerfile`. If you run `docker run mysql` *without* `-v myvol:/var/lib/mysql`, Docker silently creates an **anonymous volume** every time. Over weeks, these pile up and eat disk space.

**Fix:** Always use a **named volume** (`-v mydb-vol:/var/lib/mysql`) or pass `--rm` / `docker rm -v` when removing throwaway containers.

### 13.4 Using Volumes in `docker-compose.yml`
In Docker Compose, you declare named volumes at the bottom under `volumes:` and bind mounts directly as relative paths:

```yaml
services:
  db:
    image: mysql:8.0
    environment:
      MYSQL_ROOT_PASSWORD: root
    volumes:
      - mydb-vol:/var/lib/mysql          # Named Volume (managed by Docker)
      - ./init.sql:/docker-entrypoint-initdb.d/init.sql:ro  # Read-only Bind Mount

volumes:
  mydb-vol:
```

---

## 14. Base Image Tags: No Suffix vs. `-slim` vs. `-alpine`

When choosing a Docker base image (e.g., `node:20` vs. `node:20-slim` vs. `node:20-alpine`), the tag suffix controls the underlying Linux distribution, installed tools, C library, and final image size.

| Feature | **No Suffix** (`node:20`) | **`-slim`** (`node:20-slim`) | **`-alpine`** (`node:20-alpine`) |
| :--- | :--- | :--- | :--- |
| **Base OS** | Full Debian | Minimal Debian | Alpine Linux |
| **Typical Size** | **~900 MB – 1.1 GB** | **~130 – 200 MB** | **~50 – 195 MB** |
| **C Library** | `glibc` | `glibc` | `musl` |
| **Shell Included** | `bash` | `bash` | `sh` only (no `bash`) |
| **Package Manager** | `apt` | `apt` | `apk` |
| **Build Tools (`gcc`, `git`, `curl`)** | **Yes** | **No** (can install via `apt`) | **No** (can install via `apk`) |

### `npm install` on Alpine
- For **pure JavaScript** packages (`express`, `ejs`, `mysql2`), `npm install` on `node:20-alpine` works cleanly and fast.
- For packages with **native C/C++ addons** (`node-gyp`, e.g., `bcrypt`, `canvas`, `sqlite3`), Alpine lacks `python3`, `make`, `g++`, and `glibc`. Either switch to `node:20-slim` or install build tools first (`apk add --no-cache python3 make g++`).

---

## 15. Understanding `docker image ls` Sizes (`DISK USAGE` vs. `CONTENT SIZE`)

When running `sudo docker image ls`:
- **`DISK USAGE`** (e.g., `237MB` for `blog-my-app-image` vs. `194MB` for `node:20-alpine`): The **uncompressed, unpacked** size of all layers on disk.
  - Because `blog-my-app-image` sits on top of `node:20-alpine`, the shared `194 MB` base layers are **not duplicated** on disk—your app only adds `~43 MB` (`node_modules` + code).
- **`CONTENT SIZE`** (e.g., `55.5MB` vs. `48.8MB`): The **compressed** (tar + gzip) size of the image blobs transferred over the network.

---

## 16. End-to-End Multi-Container Project: Express + EJS + MySQL

A complete setup connecting an Express + EJS frontend/API container (`blog-my-app`) to a MySQL container (`blog-my-db`) over a custom Docker bridge network (`blog-net`).

```text
Browser (localhost:3000)
   │
   ▼  (-p 3000:3000)
┌──────────────────────────────────┐
│  Container: blog-my-app          │  Image: blog-my-app-image (node:20-alpine)
│  Express + EJS (port 3000)       │
└────────────────┬─────────────────┘
                 │  Docker DNS: blog-my-db:3306 (--network blog-net)
                 ▼
┌──────────────────────────────────┐
│  Container: blog-my-db           │  Image: mysql:latest
│  MySQL Server (port 3306)        │
└────────────────┬─────────────────┘
                 │  -v blog-db-vol:/var/lib/mysql
                 ▼
         [ Volume: blog-db-vol ]   (Persists on host disk)
```

### 16.1 Network & MySQL Database Container
```bash
sudo docker network create blog-net
sudo docker run -d --name blog-my-db --rm -v blog-db-vol:/var/lib/mysql -e MYSQL_ROOT_PASSWORD=root --network blog-net mysql
```

### 16.2 Express + EJS Project Files (`~/blog-api/`)

**`package.json`** *(can be written directly—no host `npm` required because `docker build` installs dependencies inside the image)*:
```json
{
  "name": "blog-api",
  "version": "1.0.0",
  "main": "server.js",
  "dependencies": {
    "ejs": "^3.1.10",
    "express": "^4.21.0",
    "mysql2": "^3.11.0"
  }
}
```

**`server.js`** *(note `allowPublicKeyRetrieval: true` for MySQL 8+/9 `caching_sha2_password` over non-TLS Docker networks)*:
```javascript
const express = require('express');
const mysql = require('mysql2/promise');

const app = express();
app.set('view engine', 'ejs');
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const dbConfig = {
  host: process.env.DB_HOST || 'blog-my-db',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'root',
  allowPublicKeyRetrieval: true,
};

const pool = mysql.createPool({
  ...dbConfig,
  database: process.env.DB_NAME || 'blog',
  waitForConnections: true,
  connectionLimit: 10,
});

async function initDb() {
  const conn = await mysql.createConnection(dbConfig);
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME || 'blog'}\``);
  await conn.end();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS posts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      content TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

app.get('/', async (req, res) => {
  try {
    const [posts] = await pool.query('SELECT * FROM posts ORDER BY created_at DESC');
    res.render('index', { posts });
  } catch (err) {
    res.status(500).send(err.message);
  }
});

app.post('/web/posts', async (req, res) => {
  const { title, content } = req.body;
  if (!title || !content) return res.redirect('/');
  try {
    await pool.query('INSERT INTO posts (title, content) VALUES (?, ?)', [title, content]);
    res.redirect('/');
  } catch (err) {
    res.status(500).send(err.message);
  }
});

app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'connected' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

const PORT = process.env.PORT || 3000;
initDb()
  .then(() => app.listen(PORT, () => console.log(`Express server running on port ${PORT}`)))
  .catch((err) => {
    console.error('Failed to initialize DB:', err);
    process.exit(1);
  });
```

**`.dockerignore`** vs **`Dockerfile`**:
- **`.dockerignore`** tells `docker build` which host files/folders to **exclude** (`node_modules`, `.git`, `.env`).
- **`Dockerfile`** tells `docker build` **how** to assemble the image (`FROM`, `WORKDIR`, `COPY`, `RUN`, `CMD`).

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
EXPOSE 3000
CMD ["node", "server.js"]
```

### 16.3 Build, Run & Verify
```bash
sudo docker build -t blog-my-app-image .
sudo docker run -d --name blog-my-app --rm -p 3000:3000 --network blog-net blog-my-app-image
sudo docker logs blog-my-app
curl http://localhost:3000/health   # {"status":"ok","db":"connected"}
```

*(If `npm` is not installed on the host and you want to run `npm` commands locally without installing Node.js, use a temporary container with a bind mount: `sudo docker run --rm -v "$(pwd)":/app -w /app node:20-alpine npm install <pkg>`.)*

---

## 17. Practical Linux & Docker Debugging Gotchas

1. **`--rm` hides startup crashes**:
   - If a container crashes immediately on startup with `--rm`, Docker deletes it right away and `docker inspect <name>` returns `no such object`.
   - **Fix:** Run without `--rm` so the exited container stays around, then inspect `sudo docker logs <name>` and `sudo docker inspect <name>`.
2. **`PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED` with `mysql:latest` + `mysql2`**:
   - MySQL `latest` uses `caching_sha2_password`. Over a non-TLS Docker bridge network, `mysql2` needs `allowPublicKeyRetrieval: true` in the connection config.
3. **`mysql -u root password` → `Access denied (using password: NO)`**:
   - Typing `password` without `-p` tells `mysql` to connect to a database named `password` with no password.
   - **Fix:** Use `mysql -u root -p` (interactive prompt) or `mysql -u root -proot` (**no space** between `-p` and the password).
4. **`docker exec -it <container> bash` fails on Alpine**:
   - Alpine images (`node:20-alpine`) do not include `bash`. Use `sh` instead: `sudo docker exec -it <container> sh`.
   - For MySQL queries, jump straight into the MySQL CLI: `sudo docker exec -it blog-my-db mysql -uroot -proot`.
5. **`sudo cd` & `/root` permissions**:
   - `cd` is a shell built-in, not a binary, so `sudo cd` fails (`command not found`). Always keep project folders inside your user home directory (`~/blog-api`), not `/root`.
6. **Deleting files & non-empty folders in bash**:
   - Delete a file: `rm <filename>` (`sudo rm -f <filename>` if protected).
   - Delete a non-empty directory: `rm -rf <foldername>` (`rmdir` only works on empty directories).
