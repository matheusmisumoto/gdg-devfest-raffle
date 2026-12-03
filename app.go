package main

import (
	"context"
	"crypto/rand"
	"encoding/csv"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math/big"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/wailsapp/wails/v3/pkg/application"
)

// ParticipantStatus represents a participant's eligibility in the raffle.
type ParticipantStatus string

const (
	StatusParticipant ParticipantStatus = "participant" // Eligible for future raffle rounds
	StatusWinner      ParticipantStatus = "winner"      // Won a round (excluded from future rounds)
	StatusAbsent      ParticipantStatus = "absent"      // Marked absent (excluded from future rounds)
)

// Wails Talk Concept #3: Automatic Go-to-TypeScript Model Generation
// Because Participant is exported and returned by bound App service methods, Wails v3
// automatically generates a matching TypeScript model in frontend/bindings.
type Participant struct {
	ID        string            `json:"id"`
	Name      string            `json:"name"`
	Status    ParticipantStatus `json:"status"`
	UpdatedAt string            `json:"updatedAt"`
}

// App service holds application state, persistence path, and Wails v3 application/window references.
type App struct {
	ctx          context.Context
	wailsApp     *application.App
	mainWindow   *application.WebviewWindow
	mu           sync.RWMutex
	participants []Participant
	storagePath  string
}

// NewApp creates a new App service struct using the default OS config directory
// and restores any previously saved participants from disk.
func NewApp() *App {
	return NewAppWithStorage(defaultStoragePath())
}

// NewAppWithStorage creates an App instance backed by a specific JSON file path.
func NewAppWithStorage(storagePath string) *App {
	app := &App{
		participants: []Participant{},
		storagePath:  storagePath,
	}
	_ = app.loadFromDisk()
	return app
}

// setRuntime attaches the Wails v3 application and main window instances.
func (a *App) setRuntime(wailsApp *application.App, mainWindow *application.WebviewWindow) {
	a.wailsApp = wailsApp
	a.mainWindow = mainWindow
}

// ServiceStartup is invoked automatically by Wails v3 when the application starts.
func (a *App) ServiceStartup(ctx context.Context, _ application.ServiceOptions) error {
	a.ctx = ctx
	if a.wailsApp != nil && len(appIcon) > 0 {
		a.wailsApp.SetIcon(appIcon)
	}
	return nil
}

// GetStoragePath returns the local filesystem path where participants.json is persisted.
func (a *App) GetStoragePath() string {
	a.mu.RLock()
	defer a.mu.RUnlock()
	return a.storagePath
}

// GetParticipants returns a snapshot of all currently loaded participants.
// Bound automatically to frontend/bindings/devfest-raffle-app/app.ts.
func (a *App) GetParticipants() []Participant {
	a.mu.RLock()
	defer a.mu.RUnlock()

	result := make([]Participant, len(a.participants))
	copy(result, a.participants)
	return result
}

// UploadParticipantsFromFile opens a native OS file picker (CSV or TXT) and imports participants.
//
// Wails Talk Concept #4: Native OS Dialogs via Wails v3 Dialog Manager
// Unlike a browser app, Go can trigger native macOS/Windows/Linux file pickers
// and read files directly from the host filesystem.
func (a *App) UploadParticipantsFromFile(replace bool) ([]Participant, error) {
	if a.wailsApp == nil {
		return nil, errors.New("application runtime is not initialized")
	}

	dialog := a.wailsApp.Dialog.OpenFile().
		SetTitle("Select DevFest 2026 Participants List (.csv or .txt)").
		AddFilter("Participant Lists (*.csv, *.txt)", "*.csv;*.txt")
	if a.mainWindow != nil {
		dialog.AttachToWindow(a.mainWindow)
	}

	selectedFile, err := dialog.PromptForSingleSelection()
	if err != nil {
		return nil, fmt.Errorf("failed to open file dialog: %w", err)
	}

	// If the user cancelled the native file dialog, return the current list unchanged
	if selectedFile == "" {
		return a.GetParticipants(), nil
	}

	rawBytes, err := os.ReadFile(selectedFile)
	if err != nil {
		return nil, fmt.Errorf("failed to read file %s: %w", selectedFile, err)
	}

	return a.ImportParticipants(string(rawBytes), replace)
}

// ImportParticipants parses CSV or line-delimited TXT content, updates the in-memory list,
// and persists the updated state to disk automatically.
func (a *App) ImportParticipants(content string, replace bool) ([]Participant, error) {
	parsed, err := parseParticipantsContent(content)
	if err != nil {
		return nil, err
	}
	if len(parsed) == 0 {
		return nil, errors.New("no valid participants found in the uploaded content")
	}

	a.mu.Lock()
	if replace {
		a.participants = parsed
	} else {
		existingKeys := make(map[string]bool, len(a.participants))
		for _, p := range a.participants {
			existingKeys[participantDedupeKey(p.Name)] = true
		}
		for _, p := range parsed {
			key := participantDedupeKey(p.Name)
			if !existingKeys[key] {
				existingKeys[key] = true
				a.participants = append(a.participants, p)
			}
		}
	}

	if err := a.saveToDiskLocked(); err != nil {
		a.mu.Unlock()
		return nil, fmt.Errorf("failed to persist participants to disk: %w", err)
	}

	snapshot := make([]Participant, len(a.participants))
	copy(snapshot, a.participants)
	a.mu.Unlock()

	a.emitParticipantsUpdated(snapshot)
	return snapshot, nil
}

// DrawWinner selects a random participant among those with status "participant",
// updates their status to "winner", persists to disk, and returns the drawn winner.
// Neither "winner" nor "absent" participants are eligible for future rounds.
//
// Wails Talk Concept #5: Go Standard Library Power (crypto/rand) + Typed Struct Return
func (a *App) DrawWinner() (*Participant, error) {
	a.mu.Lock()

	eligibleIndices := make([]int, 0, len(a.participants))
	for i, p := range a.participants {
		if p.Status == StatusParticipant {
			eligibleIndices = append(eligibleIndices, i)
		}
	}

	if len(eligibleIndices) == 0 {
		a.mu.Unlock()
		return nil, errors.New("no eligible participants remaining in the pool")
	}

	randomPick, err := rand.Int(rand.Reader, big.NewInt(int64(len(eligibleIndices))))
	if err != nil {
		a.mu.Unlock()
		return nil, fmt.Errorf("failed to generate random draw: %w", err)
	}

	winnerIdx := eligibleIndices[randomPick.Int64()]
	a.participants[winnerIdx].Status = StatusWinner
	a.participants[winnerIdx].UpdatedAt = time.Now().Format(time.RFC3339)
	winner := a.participants[winnerIdx]

	if err := a.saveToDiskLocked(); err != nil {
		a.mu.Unlock()
		return nil, fmt.Errorf("failed to persist drawn winner: %w", err)
	}

	snapshot := make([]Participant, len(a.participants))
	copy(snapshot, a.participants)
	a.mu.Unlock()

	a.emitParticipantsUpdated(snapshot)
	return &winner, nil
}

// MarkAsAbsent marks the specified participant (such as the current round's winner)
// as "absent" so they cannot participate in future raffle rounds, and persists to disk.
func (a *App) MarkAsAbsent(id string) ([]Participant, error) {
	if strings.TrimSpace(id) == "" {
		return nil, errors.New("participant id is required")
	}
	return a.UpdateParticipantStatus(id, string(StatusAbsent))
}

// UpdateParticipantStatus manually changes an individual participant's status
// ("participant", "winner", or "absent") and persists the change to disk.
func (a *App) UpdateParticipantStatus(id string, status string) ([]Participant, error) {
	targetStatus := ParticipantStatus(strings.ToLower(strings.TrimSpace(status)))
	switch targetStatus {
	case StatusParticipant, StatusWinner, StatusAbsent:
	default:
		return nil, fmt.Errorf("invalid participant status %q", status)
	}

	a.mu.Lock()
	found := false
	now := time.Now().Format(time.RFC3339)
	for i := range a.participants {
		if a.participants[i].ID == id {
			a.participants[i].Status = targetStatus
			a.participants[i].UpdatedAt = now
			found = true
			break
		}
	}
	if !found {
		a.mu.Unlock()
		return nil, fmt.Errorf("participant with id %q not found", id)
	}

	if err := a.saveToDiskLocked(); err != nil {
		a.mu.Unlock()
		return nil, fmt.Errorf("failed to persist status change: %w", err)
	}

	snapshot := make([]Participant, len(a.participants))
	copy(snapshot, a.participants)
	a.mu.Unlock()

	a.emitParticipantsUpdated(snapshot)
	return snapshot, nil
}

// ResetStatuses resets all participants back to "participant" status after confirming
// via a native OS confirmation dialog (wailsApp.Dialog.Question).
func (a *App) ResetStatuses() ([]Participant, error) {
	if a.wailsApp != nil {
		confirmed, err := a.confirmAction(
			"Reset All Participant Statuses?",
			"This will reset all winners and absent attendees back to eligible 'participant' status.",
			"Reset Statuses",
		)
		if err != nil {
			return nil, err
		}
		if !confirmed {
			return a.GetParticipants(), nil
		}
	}

	a.mu.Lock()
	now := time.Now().Format(time.RFC3339)
	for i := range a.participants {
		a.participants[i].Status = StatusParticipant
		a.participants[i].UpdatedAt = now
	}

	if err := a.saveToDiskLocked(); err != nil {
		a.mu.Unlock()
		return nil, fmt.Errorf("failed to persist reset statuses: %w", err)
	}

	snapshot := make([]Participant, len(a.participants))
	copy(snapshot, a.participants)
	a.mu.Unlock()

	a.emitParticipantsUpdated(snapshot)
	return snapshot, nil
}

// ClearParticipants removes all participants after confirming via a native OS dialog.
func (a *App) ClearParticipants() ([]Participant, error) {
	if a.wailsApp != nil {
		confirmed, err := a.confirmAction(
			"Clear Entire Participant List?",
			"This will remove all participants from the raffle list. You can re-import a CSV or TXT file at any time.",
			"Clear List",
		)
		if err != nil {
			return nil, err
		}
		if !confirmed {
			return a.GetParticipants(), nil
		}
	}

	a.mu.Lock()
	a.participants = []Participant{}
	if err := a.saveToDiskLocked(); err != nil {
		a.mu.Unlock()
		return nil, fmt.Errorf("failed to persist cleared list: %w", err)
	}
	snapshot := []Participant{}
	a.mu.Unlock()

	a.emitParticipantsUpdated(snapshot)
	return snapshot, nil
}

// confirmAction displays a native OS Question dialog using Wails v3's Dialog manager.
func (a *App) confirmAction(title, message, confirmLabel string) (bool, error) {
	if a.wailsApp == nil {
		return true, nil
	}

	resultCh := make(chan bool, 1)
	var once sync.Once
	resolve := func(confirmed bool) {
		once.Do(func() {
			resultCh <- confirmed
		})
	}

	dialog := a.wailsApp.Dialog.Question().
		SetTitle(title).
		SetMessage(message).
		SetIcon(appIcon)
	if a.mainWindow != nil {
		dialog.AttachToWindow(a.mainWindow)
	}

	confirmBtn := dialog.AddButton(confirmLabel)
	confirmBtn.OnClick(func() {
		resolve(true)
	})

	cancelBtn := dialog.AddButton("Cancel")
	cancelBtn.OnClick(func() {
		resolve(false)
	})

	dialog.SetDefaultButton(confirmBtn)
	dialog.SetCancelButton(cancelBtn)
	dialog.Show()

	if a.ctx != nil {
		select {
		case confirmed := <-resultCh:
			return confirmed, nil
		case <-a.ctx.Done():
			return false, a.ctx.Err()
		}
	}
	return <-resultCh, nil
}

// Wails Talk Concept #8: Native OS Filesystem Persistence
// Uses os.UserConfigDir() so raffle progress survives app restarts without an external DB.
func defaultStoragePath() string {
	configDir, err := os.UserConfigDir()
	if err != nil || configDir == "" {
		return filepath.Join(".", "participants.json")
	}
	return filepath.Join(configDir, "devfest-raffle-app", "participants.json")
}

func (a *App) loadFromDisk() error {
	a.mu.Lock()
	defer a.mu.Unlock()

	if a.storagePath == "" {
		return nil
	}

	data, err := os.ReadFile(a.storagePath)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil
		}
		return err
	}

	var loaded []Participant
	if err := json.Unmarshal(data, &loaded); err != nil {
		return err
	}
	if loaded == nil {
		loaded = []Participant{}
	}
	a.participants = loaded
	return nil
}

func (a *App) saveToDiskLocked() error {
	if a.storagePath == "" {
		return nil
	}

	dir := filepath.Dir(a.storagePath)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}

	data, err := json.MarshalIndent(a.participants, "", "  ")
	if err != nil {
		return err
	}

	tmpPath := a.storagePath + ".tmp"
	if err := os.WriteFile(tmpPath, data, 0o644); err != nil {
		return err
	}
	return os.Rename(tmpPath, a.storagePath)
}

// emitParticipantsUpdated notifies the frontend via Wails v3's bidirectional event bus.
func (a *App) emitParticipantsUpdated(participants []Participant) {
	if a.wailsApp != nil {
		a.wailsApp.Event.Emit("raffle:updated", participants)
	}
}

// parseParticipantsContent parses CSV or plain TXT content using one participant name per row.
func parseParticipantsContent(content string) ([]Participant, error) {
	trimmed := strings.TrimSpace(strings.TrimPrefix(content, "\ufeff"))
	if trimmed == "" {
		return nil, errors.New("uploaded content is empty")
	}

	normalized := strings.ReplaceAll(trimmed, "\r\n", "\n")
	normalized = strings.ReplaceAll(normalized, "\r", "\n")

	reader := csv.NewReader(strings.NewReader(normalized))
	reader.FieldsPerRecord = -1
	reader.TrimLeadingSpace = true
	reader.LazyQuotes = true

	var results []Participant
	seen := make(map[string]bool)
	now := time.Now().Format(time.RFC3339)
	rowIndex := 0

	for {
		record, err := reader.Read()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return nil, fmt.Errorf("invalid CSV/TXT format on line %d: %w", rowIndex+1, err)
		}
		rowIndex++

		if len(record) == 0 {
			continue
		}

		name := strings.TrimSpace(record[0])
		if name == "" {
			continue
		}

		// Automatically skip header row if present on the first non-empty line
		if len(results) == 0 && isHeaderRow(name) {
			continue
		}

		key := participantDedupeKey(name)
		if seen[key] {
			continue
		}
		seen[key] = true

		results = append(results, Participant{
			ID:        generateParticipantID(),
			Name:      name,
			Status:    StatusParticipant,
			UpdatedAt: now,
		})
	}

	return results, nil
}

func isHeaderRow(firstCol string) bool {
	f := strings.ToLower(strings.TrimSpace(firstCol))

	headerFirstCols := map[string]bool{
		"name":             true,
		"full name":        true,
		"fullname":         true,
		"participant":      true,
		"participant name": true,
		"attendee":         true,
		"nome":             true,
	}
	return headerFirstCols[f]
}

func participantDedupeKey(name string) string {
	return strings.ToLower(strings.TrimSpace(name))
}

func generateParticipantID() string {
	b := make([]byte, 8)
	if _, err := rand.Read(b); err != nil {
		return fmt.Sprintf("p-%d", time.Now().UnixNano())
	}
	return hex.EncodeToString(b)
}
