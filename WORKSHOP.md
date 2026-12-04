# DevFest 2026 Raffle App — Wails v3 Workshop 🎯

## Branch: `workshop/checkpoint-4` (00:50 – 01:00)

Checkpoints 1, 2, & 3 are complete: you have a working native desktop Raffle App with local JSON persistence, native OS file dialogs, random winner draws, and absent replacement draws!

### Workshop Roadmap

| Branch | Time | Topic |
| :--- | :--- | :--- |
| `workshop/checkpoint-1` | `00:00 – 00:22` | ✅ Intro Tour + Creating the Native Window & Registering a Go Service |
| `workshop/checkpoint-2` | `00:22 – 00:37` | ✅ Native OS File Dialogs (`Dialog.OpenFile`) & Local Filesystem Access |
| `workshop/checkpoint-3` | `00:37 – 00:50` | ✅ Go ↔ TypeScript Service Bindings (`DrawWinner` & `MarkAsAbsent`) |
| **`workshop/checkpoint-4`** *(You are here)* | `00:50 – 01:00` | Native Application Menu, Keyboard Shortcuts & Production Build |
| `main` | Reference | Complete Final Solution |

---

## Checkpoint 4: Native Menu & Bidirectional Events (00:50 – 00:57)

So far, React has initiated communication with Go (`Frontend → Go` via bound service methods).

What if **Go needs to push an action to React**—for example, when the user presses **`⌘D` / `Ctrl+D`** in the native OS application menu bar? That's where Wails' **Event Bus** shines:
- **Go emits:** `wailsApp.Event.Emit("menu:draw-winner")`
- **React listens:** `Events.On("menu:draw-winner", () => { ... })`

*(Notice in `main.go`'s `init()` function, custom events are registered with `application.RegisterEvent[...]` so TypeScript even gets strongly typed event payloads!)*

---

### Step 4.1 — Add Native Menu Items & Shortcuts in Go (`main.go`)

Open **`main.go`**, locate `TODO (Checkpoint 4.1)` inside `buildAppMenu(...)`, and replace the `TODO` and `_ = raffleMenu` with the native menu items and keyboard accelerators:

```go
	raffleMenu := appMenu.AddSubmenu(msg.menuRaffle)
	raffleMenu.Add(msg.menuDrawWinner).
		SetAccelerator("CmdOrCtrl+D").
		OnClick(func(_ *application.Context) {
			wailsApp.Event.Emit("menu:draw-winner")
		})
	raffleMenu.Add(msg.menuImportFile).
		SetAccelerator("CmdOrCtrl+O").
		OnClick(func(_ *application.Context) {
			wailsApp.Event.Emit("menu:import-file")
		})
	raffleMenu.AddSeparator()
	raffleMenu.Add(msg.menuStage).
		SetAccelerator("CmdOrCtrl+1").
		OnClick(func(_ *application.Context) {
			wailsApp.Event.Emit("menu:navigate", "stage")
		})
	raffleMenu.Add(msg.menuSettings).
		SetAccelerator("CmdOrCtrl+,").
		OnClick(func(_ *application.Context) {
			wailsApp.Event.Emit("menu:navigate", "settings")
		})
	raffleMenu.AddSeparator()
	raffleMenu.Add(msg.menuResetStatuses).
		SetAccelerator("CmdOrCtrl+R").
		OnClick(func(_ *application.Context) {
			wailsApp.Event.Emit("menu:reset-statuses")
		})
	raffleMenu.Add(msg.menuToggleFullscreen).
		SetAccelerator("CmdOrCtrl+F").
		OnClick(func(_ *application.Context) {
			wailsApp.Event.Emit("menu:toggle-fullscreen")
		})
```

> **macOS Pro-Tip (`main.go` line 138):** Notice `appMenu.AddRole(application.EditMenu)` right below—on macOS, custom app menus must include `EditMenu` so `⌘C`, `⌘V`, and `⌘A` shortcuts continue working inside WebView `<input>` boxes!

---

### Step 4.2 — Subscribe to Menu Events in React (`frontend/src/App.tsx`)

Open **`frontend/src/App.tsx`**, find `TODO (Checkpoint 4.2)` inside `useEffect(...)`, and add the `Events.On(...)` listeners right after `Events.On('raffle:updated', ...)`:

```ts
            unsubscribers.push(
                Events.On('raffle:updated', (ev) => {
                    setParticipants(normalizeParticipants(ev.data));
                }),
                Events.On('menu:draw-winner', () => {
                    setActiveView('stage');
                    menuActionsRef.current.drawWinner();
                }),
                Events.On('menu:import-file', () => {
                    setActiveView('settings');
                    menuActionsRef.current.importFile();
                }),
                Events.On('menu:navigate', (ev) => {
                    if (ev.data === 'stage' || ev.data === 'settings') {
                        setActiveView(ev.data);
                    }
                }),
                Events.On('menu:reset-statuses', () => {
                    menuActionsRef.current.resetStatuses();
                }),
                Events.On('menu:toggle-fullscreen', () => {
                    menuActionsRef.current.toggleFullscreen();
                })
            );
```

---

## 🎉 Finale: Package Your Native Desktop App & Run a Raffle! (00:57 – 01:00)

1. Test your keyboard shortcuts in `task dev`:
   - Press **`⌘/Ctrl + O`** to import `sample-participants.csv`.
   - Press **`⌘/Ctrl + F`** to enter Stage Fullscreen mode.
   - Press **`⌘/Ctrl + D`** hands-free to draw a DevFest prize winner!

2. Stop `task dev` and package your production desktop application bundle:
   ```bash
   task package
   # (or `task build` for a quick binary in ./bin/)
   ```

3. Check the **`bin/`** directory: you now have a standalone native desktop app (`.app` on macOS, `.exe` on Windows, binary on Linux) with custom DevFest icons, bilingual EN/PT-BR menus, and zero external runtime dependencies!

> Need to compare against the completed solution? Check out `main`:
> ```bash
> git checkout main
> ```
