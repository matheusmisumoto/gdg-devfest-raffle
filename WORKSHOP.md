# DevFest 2026 Raffle App — Wails v3 Workshop 🎯

## Branch: `workshop/checkpoint-2` (00:22 – 00:37)

Checkpoint 1 is complete: the native desktop window opens and our Go `App` service is registered!

### Workshop Roadmap

| Branch | Time | Topic |
| :--- | :--- | :--- |
| `workshop/checkpoint-1` | `00:00 – 00:22` | ✅ Intro Tour + Creating the Native Window & Registering a Go Service |
| **`workshop/checkpoint-2`** *(You are here)* | `00:22 – 00:37` | Native OS File Dialogs (`Dialog.OpenFile`) & Local Filesystem Access |
| `workshop/checkpoint-3` | `00:37 – 00:50` | Go ↔ TypeScript Service Bindings (`DrawWinner` & `MarkAsAbsent`) |
| `workshop/checkpoint-4` | `00:50 – 01:00` | Native Application Menu, Keyboard Shortcuts & Production Build |
| `main` | Reference | Complete Final Solution |

---

## Checkpoint 2: Native OS File Dialogs & Local Filesystem (00:22 – 00:37)

In a normal web browser, JavaScript is trapped inside a security sandbox—it cannot open native OS dialogs configured from a backend or arbitrarily read/write files in the user's application data folder.

In Wails, your Go backend runs natively on the host OS! Let's implement **`UploadParticipantsFromFile`** in Go and connect it to our React **Settings** screen.

---

### Step 2.1 — Open a Native File Picker & Read the File in Go (`app.go`)

1. Open **`app.go`** and add `"os"` to the `import (...)` block at the top of the file:
   ```go
   import (
   	"context"
   	"errors"
   	"fmt"
   	"os"
   	"strings"
   	"sync"
   	"time"

   	"github.com/wailsapp/wails/v3/pkg/application"
   )
   ```

2. Scroll down to `UploadParticipantsFromFile(replace bool)` (`TODO (Checkpoint 2.1)`) and replace the function body with:
   ```go
   func (a *App) UploadParticipantsFromFile(replace bool) ([]Participant, error) {
   	msg := a.messages()
   	if a.wailsApp == nil {
   		return nil, errors.New(msg.errRuntimeNotInit)
   	}

   	dialog := a.wailsApp.Dialog.OpenFile().
   		SetTitle(msg.openFileTitle).
   		AddFilter(msg.openFileFilter, "*.csv;*.txt")
   	if a.mainWindow != nil {
   		dialog.AttachToWindow(a.mainWindow)
   	}

   	selectedFile, err := dialog.PromptForSingleSelection()
   	if err != nil {
   		return nil, fmt.Errorf(msg.errOpenFileDialogFmt, err)
   	}
   	// If the user cancelled the dialog, keep the current list unchanged
   	if selectedFile == "" {
   		return a.GetParticipants(), nil
   	}

   	rawBytes, err := os.ReadFile(selectedFile)
   	if err != nil {
   		return nil, fmt.Errorf(msg.errReadFileFmt, selectedFile, err)
   	}

   	return a.ImportParticipants(string(rawBytes), replace)
   }
   ```

> **Bonus Look (`helpers.go`):** Check out `defaultStoragePath()` in `helpers.go`! `ImportParticipants` uses Go's `os.UserConfigDir()` to automatically save `participants.json` on disk (`~/Library/Application Support/devfest-raffle-app/participants.json` on macOS, `%AppData%` on Windows, `~/.config` on Linux) so closing the app never loses raffle progress.

---

### Step 2.2 — Call `UploadParticipantsFromFile` from React (`frontend/src/App.tsx`)

1. Open **`frontend/src/App.tsx`** and add `UploadParticipantsFromFile` to the generated bindings import at the top of the file:
   ```ts
   import {
       ClearParticipants,
       GetParticipants,
       GetStoragePath,
       ImportParticipants,
       ResetStatuses,
       UpdateParticipantStatus,
       UploadParticipantsFromFile,
   } from '../bindings/devfest-raffle-app/app';
   ```

2. Find `handleNativeFileUpload()` (`TODO (Checkpoint 2.2)`) and replace the `TODO` inside the `try` block with:
   ```ts
           const beforeCount = participants.length;
           const updated = await UploadParticipantsFromFile(replaceOnImport);
           const normalized = normalizeParticipants(updated);
           setParticipants(normalized);

           if (normalized.length !== beforeCount || replaceOnImport) {
               setFeedback(
                   replaceOnImport
                       ? { type: 'success', key: 'nativeReplaced', count: normalized.length }
                       : { type: 'success', key: 'nativeLoaded', count: normalized.length }
               );
           }
   ```

---

## ✅ Test Your Work!

1. Run `task dev` (if not already running).
2. Click the **Settings** tab in the top-right header.
3. Click **"Choose .CSV / .TXT via Native Dialog"** and select **`sample-participants.csv`** from the project root.
4. Watch all **25 DevFest attendees** load into the Participant Directory table and auto-save to `participants.json`! Try closing and reopening the app—everyone is still there!

---

## ⏭️ Next Step

Move on to **Checkpoint 3** to build the cryptographic Name Randomizer and Absent workflow:

```bash
git checkout workshop/checkpoint-3
```
