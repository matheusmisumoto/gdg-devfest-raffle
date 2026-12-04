# DevFest 2026 Raffle App — Wails v3 Workshop 🎯

## Branch: `workshop/checkpoint-1` (00:00 – 00:22)

Welcome to the **60-Minute Introductory Wails v3 Workshop**! Today we are building a native desktop **DevFest 2026 Raffle Application** combining **Go** on the backend with **React + TypeScript** on the frontend—all compiled into a single, lightweight native executable.

### Workshop Roadmap

| Branch | Time | Topic |
| :--- | :--- | :--- |
| **`workshop/checkpoint-1`** *(You are here)* | `00:00 – 00:22` | Intro Tour + Creating the Native Window & Registering a Go Service |
| `workshop/checkpoint-2` | `00:22 – 00:37` | Native OS File Dialogs (`Dialog.OpenFile`) & Local Filesystem Access |
| `workshop/checkpoint-3` | `00:37 – 00:50` | Go ↔ TypeScript Service Bindings (`DrawWinner` & `MarkAsAbsent`) |
| `workshop/checkpoint-4` | `00:50 – 01:00` | Native Application Menu, Keyboard Shortcuts & Production Build |
| `main` | Reference | Complete Final Solution |

---

## Part 0: Quick Tour of Wails v3 (00:00 – 00:10)

Before writing code, take a quick look at three files already in the starter project:

1. **Single-Binary Asset Embedding (`main.go`)**:
   ```go
   //go:embed all:frontend/dist
   var assets embed.FS
   ```
   Wails uses Go's standard `embed.FS` to bake your compiled Vite/React app directly into the Go binary—no external web server and no bundled 150MB Chromium like Electron!

2. **Controlling the Native Window from React (`frontend/src/hooks/useFullscreen.ts`)**:
   `@wailsio/runtime` gives your frontend direct access to native window controls such as `Window.Fullscreen()` and `Window.UnFullscreen()`.

3. **Opening System Browser Links (`frontend/src/components/Footer.tsx`)**:
   Instead of navigating inside the app's WebView, `Browser.OpenURL(url)` delegates external links to the user's default OS browser.

---

## Checkpoint 1: Create the Window & Register a Go Service (00:10 – 00:22)

Right now, if you run the app, no window appears yet and our Go `App` struct isn't exposed to React. Let's wire both in **`main.go`**!

### Step 1.1 — Register `raffleService` as a Wails Service

Open **`main.go`** and find `TODO (Checkpoint 1.1)` inside `application.New(...)`. Add `application.NewService(raffleService)` to the `Services` slice:

```go
		Services: []application.Service{
			application.NewService(raffleService),
		},
```

> **Why this matters:** In Wails v3, any struct registered with `application.NewService(...)` automatically exposes its exported Go methods to your React frontend as typed async functions—no REST endpoints or `fetch()` calls required!

---

### Step 1.2 — Create the Main Native Desktop Window

Still in **`main.go`**, find `TODO (Checkpoint 1.2)` (around line 58) and replace `var mainWindow *application.WebviewWindow` with `wailsApp.Window.NewWithOptions(...)`:

```go
	// Explicitly instantiate the main native window (Wails v3 multi-window architecture)
	mainWindow := wailsApp.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:     messagesForLocale(initialLocale).windowTitle,
		Width:     1200,
		Height:    800,
		MinWidth:  900,
		MinHeight: 640,
		// Matches the DevFest light canvas (#F8F9FA) to prevent any dark flash on startup
		BackgroundColour:   application.NewRGB(248, 249, 250),
		URL:                "/",
		UseApplicationMenu: true,
	})
```

---

## ✅ Test Your Work!

Start the live development server with hot reload:

```bash
task dev
# (or: wails3 dev -config ./build/config.yml)
```

You should see:
1. The **DevFest 2026 — Raffle** native desktop window open at `1200×800`.
2. Switching between **Raffle Stage** and **Settings** tabs works.
3. Clicking **Stage Mode** toggles native OS fullscreen, and the **Language** menu switches between English and Português (Brasil)!

---

## ⏭️ Next Step

Once your window opens, move on to **Checkpoint 2** (or check it out directly if you want a clean starting point):

```bash
git checkout workshop/checkpoint-2
```
