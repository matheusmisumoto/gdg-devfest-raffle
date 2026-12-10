<div align="center">
  <img src="build/appicon.png" alt="DevFest Raffle Logo" width="96" height="96" />

  # DevFest Raffle

  **A native, live-stage raffle desktop application for community events, built with Go, React, TypeScript, and Wails v3.**

  [![Go](https://img.shields.io/badge/Go-1.26-00ADD8?logo=go&logoColor=white)](https://go.dev/)
  [![Wails](https://img.shields.io/badge/Wails-v3.0.0-DF292D)](https://v3.wails.io/)
  [![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
  [![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
  [![Platform](https://img.shields.io/badge/Platform-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey)](#building--packaging)
</div>

---

## Overview

**DevFest Raffle** is a cross-platform native desktop application built to run live prize giveaways on stage with reliability, zero external runtime dependencies, and instant keyboard control.

> [!NOTE]
> This project was **first designed as a hands-on workshop for DevFest Santos 2026** (organized by Google Developer Groups), demonstrating how to build modern, single-binary desktop apps combining a **Go** backend with a **React + TypeScript** frontend using **Wails v3**.

## Key Features

- **Cryptographically Fair Draws** — Uses Go's `crypto/rand` to pick eligible winners fairly, paired with a smooth slot-reel stage animation and round history tracking.
- **Stage-Ready Presentation Mode** — High-contrast DevFest UI with native fullscreen (**Stage Mode**) support, one-click **Mark as Absent** handling, and instant re-draws when an attendee isn't in the room.
- **Flexible Participant Import** — Import `.csv` or `.txt` attendee lists via native OS file dialogs or text/paste import, with automatic header detection, case-insensitive deduplication, and **Merge** or **Replace** modes.
- **Offline-First Atomic Persistence** — Automatically saves participants (`participants.json`) and preferences (`settings.json`) in the OS-standard user configuration directory using atomic file writes—surviving restarts without an external database.
- **Native Menus & Keyboard Shortcuts** — Cross-platform OS menu bar with keyboard accelerators powered by Wails v3's strongly typed bidirectional event bus.
- **Bilingual UI & Native OS Chrome** — Full internationalization in **English (`en`)** and **Brazilian Portuguese (`pt-BR`)**, dynamically synchronizing React views, window titles, native menus, and OS confirmation dialogs.

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Desktop Runtime** | [Wails v3](https://v3.wails.io/) (native OS WebView, Go ↔ TypeScript bindings, typed Event Bus, native Menus & Dialogs) |
| **Backend** | [Go](https://go.dev/) (`embed`, `crypto/rand`, `encoding/csv`, `sync.RWMutex`, `os.UserConfigDir`) |
| **Frontend** | [React 19](https://react.dev/), [TypeScript 5](https://www.typescriptlang.org/), [Vite 7](https://vite.dev/) |
| **Build & Task Runner** | [Task (`Taskfile.yml`)](https://taskfile.dev/), `wails3` CLI, Docker (optional server/cross-compilation modes) |

## Getting Started

### Prerequisites

Ensure the following tools are installed on your machine:

- **Go** `1.26+` — verify with `go version`
- **Node.js** `18+` and **npm** — verify with `node -v && npm -v`
- **Wails v3 CLI** and **Task**:
  ```bash
  go install github.com/wailsapp/wails/v3/cmd/wails3@latest
  go install github.com/go-task/task/v3/cmd/task@latest
  ```

> [!TIP]
> On Linux, make sure your distribution's WebKitGTK and GTK3 development packages are installed (run `wails3 doctor` to verify platform dependencies).

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/matheusmisumoto/gdg-devfest-raffle.git
   cd gdg-devfest-raffle
   ```

2. **Install frontend dependencies:**
   ```bash
   cd frontend && npm install && cd ..
   ```

### Running in Development Mode

Start the app with live hot reload for both Go and React:

```bash
task dev
```

*(Alternatively, run `wails3 dev -config ./build/config.yml` directly.)*

To try out a draw right away, open **Settings** (`Cmd/Ctrl + ,`) or press `Cmd/Ctrl + O` and import the included [`sample-participants.csv`](./sample-participants.csv) file.

## Usage

### Keyboard Shortcuts

All core stage actions can be triggered directly from the keyboard via native menu accelerators:

| Action | macOS | Windows / Linux |
| :--- | :--- | :--- |
| **Draw Winner** | `⌘ + D` | `Ctrl + D` |
| **Import Participants (`.csv` / `.txt`)** | `⌘ + O` | `Ctrl + O` |
| **Go to Raffle Stage** | `⌘ + 1` | `Ctrl + 1` |
| **Go to Settings** | `⌘ + ,` | `Ctrl + ,` |
| **Toggle Stage Mode (Fullscreen)** | `⌘ + F` | `Ctrl + F` |
| **Reset All Statuses** | `⌘ + R` | `Ctrl + R` |

### Participant File Format

Both `.csv` and plain `.txt` files are supported:

- **One attendee per row** (for multi-column CSV exports, the first column is used as the participant's name).
- **Header rows are skipped automatically** when the first line matches common headers in English or Portuguese (`name`, `full name`, `participant`, `attendee`, `nome`, `nome completo`, `participante`, `inscrito`, etc.).
- **Duplicate names** (case-insensitive) are automatically deduplicated on import.

Example ([`sample-participants.csv`](./sample-participants.csv)):

```csv
name
Tim Berners-Lee
Steve Jobs
Linus Torvalds
```

### Local Data Storage

Raffle state and language preferences are persisted automatically as JSON inside your OS user config directory:

- **macOS:** `~/Library/Application Support/devfest-raffle-app/`
- **Windows:** `%AppData%\devfest-raffle-app\`
- **Linux:** `~/.config/devfest-raffle-app/`

## DevFest Santos 2026 Workshop

This repository was originally created for a **60-minute hands-on Wails v3 workshop at DevFest Santos 2026**. The full step-by-step instructor and attendee guide (in Brazilian Portuguese) is available in [**`WORKSHOP-INDEX.md`**](./WORKSHOP-INDEX.md).

Each stage of the workshop has a dedicated Git branch with all previous checkpoints solved, allowing participants to start from scratch or catch up at any point:

| Branch | Workshop Stage | Wails v3 Concepts Covered |
| :--- | :--- | :--- |
| `workshop/checkpoint-1` | **Intro & Native Window** | `//go:embed`, `application.New`, `application.NewService`, `Window.NewWithOptions` |
| `workshop/checkpoint-2` | **Native File Dialogs & Storage** | `Dialog.OpenFile()`, `os.ReadFile`, local JSON persistence in `os.UserConfigDir()` |
| `workshop/checkpoint-3` | **Go ↔ TypeScript Bindings** | Auto-generated TypeScript models & typed RPC promises (`DrawWinner`, `MarkAsAbsent`) |
| `workshop/checkpoint-4` | **Native Menus & Event Bus** | `wailsApp.NewMenu()`, keyboard accelerators, `Event.Emit` ↔ `Events.On` |
| `main` | **Complete Reference App** | Full implementation ready for production packaging (`task package`) |

To start from the first workshop exercise:

```bash
git checkout workshop/checkpoint-1
```

## Project Structure

```text
.
├── main.go                  # Entrypoint, embed, window & OS menu
├── app.go                   # Raffle service, draws & status logic
├── helpers.go               # CSV parser, JSON storage & dialogs
├── i18n.go                  # Backend i18n strings (EN / PT-BR)
├── app_test.go              # Unit tests for raffle & storage
├── frontend/
│   ├── bindings/            # Auto-generated Wails TS bindings
│   └── src/
│       ├── components/      # Stage, Settings, Header & Footer
│       ├── hooks/           # Fullscreen window hook
│       ├── i18n/            # Frontend i18n context & strings
│       └── utils/           # Slot-reel animation helpers
├── build/                   # Config, icons & packaging assets
├── Taskfile.yml             # Dev, build & packaging tasks
├── sample-participants.csv  # Sample attendee list for demos
└── WORKSHOP-INDEX.md        # 60-min workshop guide (PT-BR)
```

## Testing

Run the Go unit test suite covering CSV/TXT parsing, deduplication, fair winner selection, status transitions, and disk persistence:

```bash
go test -v ./...
```

## Building & Packaging

Build a development/local binary for your host OS:

```bash
task build
```

Package a redistributable native desktop bundle into `bin/` (`.app` on macOS, installer/executable on Windows, package/binary on Linux):

```bash
task package
```

Additional build targets defined in [`Taskfile.yml`](./Taskfile.yml):

- `task run` — Run the compiled desktop binary
- `task build:server` / `task run:server` — Build and run in headless HTTP server mode
- `task build:docker` / `task run:docker` — Containerized server deployment via Docker


---
Developed with ☕ by [Matheus Misumoto](https://matheusmisumoto.dev) in Santos, Brazil