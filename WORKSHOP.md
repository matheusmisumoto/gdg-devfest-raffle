# DevFest 2026 Raffle App — Wails v3 Workshop 🎯

## Branch: `workshop/checkpoint-3` (00:37 – 00:50)

Checkpoints 1 & 2 are complete: our desktop window runs and we can import `sample-participants.csv` using the native OS file picker!

### Workshop Roadmap

| Branch | Time | Topic |
| :--- | :--- | :--- |
| `workshop/checkpoint-1` | `00:00 – 00:22` | ✅ Intro Tour + Creating the Native Window & Registering a Go Service |
| `workshop/checkpoint-2` | `00:22 – 00:37` | ✅ Native OS File Dialogs (`Dialog.OpenFile`) & Local Filesystem Access |
| **`workshop/checkpoint-3`** *(You are here)* | `00:37 – 00:50` | Go ↔ TypeScript Service Bindings (`DrawWinner` & `MarkAsAbsent`) |
| `workshop/checkpoint-4` | `00:50 – 01:00` | Native Application Menu, Keyboard Shortcuts & Production Build |
| `main` | Reference | Complete Final Solution |

---

## Checkpoint 3: Go ↔ TypeScript Service Bindings (00:37 – 00:50)

Take a quick peek inside **`frontend/bindings/devfest-raffle-app/`**:
- **`models.ts`** was automatically generated from `type Participant struct` in `app.go`.
- **`app.ts`** was automatically generated from the exported methods on `type App struct` in `app.go`.

Notice there are **no HTTP endpoints, no ports, and no manual JSON serialization**—Go `(T, error)` return values become TypeScript `Promise<T>` functions automatically!

Let's implement the core raffle logic (`DrawWinner` and `MarkAsAbsent`) in Go and connect them to our **Raffle Stage** buttons in React.

---

### Step 3.1 — Implement `DrawWinner()` in Go (`app.go`)

1. Open **`app.go`** and add `"crypto/rand"` and `"math/big"` to the `import (...)` block at the top of the file:
   ```go
   import (
   	"context"
   	"crypto/rand"
   	"errors"
   	"fmt"
   	"math/big"
   	"os"
   	"strings"
   	"sync"
   	"time"

   	"github.com/wailsapp/wails/v3/pkg/application"
   )
   ```

2. Find `DrawWinner()` (`TODO (Checkpoint 3.1)`) and replace it with our unbiased `crypto/rand` selector that picks strictly from eligible `StatusParticipant` entries (excluding previous winners and absent attendees):
   ```go
   func (a *App) DrawWinner() (*Participant, error) {
   	msg := a.messages()
   	a.mu.Lock()

   	var eligibleIndices []int
   	for i, p := range a.participants {
   		if p.Status == StatusParticipant {
   			eligibleIndices = append(eligibleIndices, i)
   		}
   	}
   	if len(eligibleIndices) == 0 {
   		a.mu.Unlock()
   		return nil, errors.New(msg.errNoEligibleParticipants)
   	}

   	randomPick, err := rand.Int(rand.Reader, big.NewInt(int64(len(eligibleIndices))))
   	if err != nil {
   		a.mu.Unlock()
   		return nil, fmt.Errorf(msg.errRandomDrawFmt, err)
   	}

   	winnerIdx := eligibleIndices[randomPick.Int64()]
   	a.participants[winnerIdx].Status = StatusWinner
   	a.participants[winnerIdx].UpdatedAt = time.Now().Format(time.RFC3339)
   	winner := a.participants[winnerIdx]

   	snapshot, err := a.saveAndSnapshotLocked()
   	a.mu.Unlock()
   	if err != nil {
   		return nil, fmt.Errorf(msg.errPersistWinnerFmt, err)
   	}

   	a.emitParticipantsUpdated(snapshot)
   	return &winner, nil
   }
   ```

---

### Step 3.2 — Implement `MarkAsAbsent()` in Go (`app.go`)

Right below `DrawWinner()` in **`app.go`**, find `MarkAsAbsent(id string)` (`TODO (Checkpoint 3.2)`) and replace it with:

```go
func (a *App) MarkAsAbsent(id string) ([]Participant, error) {
	if strings.TrimSpace(id) == "" {
		return nil, errors.New(a.messages().errParticipantIDRequired)
	}
	return a.UpdateParticipantStatus(id, string(StatusAbsent))
}
```

---

### Step 3.3 & 3.4 — Connect `DrawWinner` & `MarkAsAbsent` in React (`frontend/src/App.tsx`)

1. Open **`frontend/src/App.tsx`** and add `DrawWinner` and `MarkAsAbsent` to the bindings import at the top:
   ```ts
   import {
       ClearParticipants,
       DrawWinner,
       GetParticipants,
       GetStoragePath,
       ImportParticipants,
       MarkAsAbsent,
       ResetStatuses,
       UpdateParticipantStatus,
       UploadParticipantsFromFile,
   } from '../bindings/devfest-raffle-app/app';
   ```

2. In `handleDrawWinner()`, find `TODO (Checkpoint 3.3)` (right after `await runSlotReelAnimation(...)`) and replace the `TODO` block with:
   ```ts
            const drawn = await DrawWinner();
            if (!drawn) {
                setRollingParticipant(null);
                setFeedback({
                    type: 'error',
                    key: 'noEligibleWinner',
                });
                return;
            }

            const winner: Participant = {
                id: drawn.id,
                name: drawn.name,
                status: (drawn.status as ParticipantStatus) || 'winner',
                updatedAt: drawn.updatedAt,
            };

            setRollingParticipant(null);
            setCurrentWinnerId(winner.id);
            setRoundHistoryIds((prev) => [winner.id, ...prev.filter((id) => id !== winner.id)]);
            setParticipants((prev) => prev.map((p) => (p.id === winner.id ? winner : p)));
   ```

3. Right below in `handleMarkCurrentWinnerAbsent()`, find `TODO (Checkpoint 3.4)` and replace the `TODO` block inside `try` with:
   ```ts
            const absentName = currentWinner.name;
            const updated = await MarkAsAbsent(currentWinner.id);
            setParticipants(normalizeParticipants(updated));
            setFeedback({
                type: 'success',
                key: 'markedAbsent',
                name: absentName,
            });
   ```

---

## ✅ Test Your Work!

1. In the running `task dev` window, go to **Raffle Stage** and click **Draw Winner**!
   - Watch the slot-reel animation shuffle through eligible attendees and reveal the winner!
2. Click **Mark Winner as Absent**:
   - The winner's status turns to `absent` (excluding them from future rounds), and you can immediately click **Draw Replacement Winner**.
3. You can also run the Go unit tests in another terminal—all 7 tests in `app_test.go` will now pass:
   ```bash
   go test -v ./...
   ```

---

## ⏭️ Next Step

Move on to **Checkpoint 4** to add native OS menu keyboard shortcuts and build the final production app:

```bash
git checkout workshop/checkpoint-4
```
