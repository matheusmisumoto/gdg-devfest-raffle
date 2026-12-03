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

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

// ParticipantStatus represents a participant's eligibility in the raffle.
type ParticipantStatus string

const (
	StatusParticipant ParticipantStatus = "participant" // Eligible for future raffle rounds
	StatusWinner      ParticipantStatus = "winner"      // Won a round (excluded from future rounds)
	StatusAbsent      ParticipantStatus = "absent"      // Marked absent (excluded from future rounds)
)

// Wails Talk Concept #3: Automatic Go-to-TypeScript Model Generation
// Because Participant is exported and returned by bound App methods, Wails
// automatically generates a matching TypeScript class in frontend/wailsjs/go/models.ts.
type Participant struct {
	ID        string            `json:"id"`
	Name      string            `json:"name"`
	Detail    string            `json:"detail,omitempty"` // Optional track/role/email from CSV column 2
	Status    ParticipantStatus `json:"status"`
	UpdatedAt string            `json:"updatedAt"`
}

// App struct holds application state, persistence path, and the Wails runtime context.
type App struct {
	ctx          context.Context
	mu           sync.RWMutex
	participants []Participant
	storagePath  string
}

// NewApp creates a new App application struct using the default OS config directory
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

// startup is called when the app starts. The context is saved
// so we can call Wails runtime methods (native dialogs, events, window controls).
func (a *App) startup(ctx context.Context) {
	a.ctx = ctx
}

// GetStoragePath returns the local filesystem path where participants.json is persisted.
func (a *App) GetStoragePath() string {
	a.mu.RLock()
	defer a.mu.RUnlock()
	return a.storagePath
}

// GetParticipants returns a snapshot of all currently loaded participants.
// Bound automatically to frontend/wailsjs/go/main/App.
func (a *App) GetParticipants() []Participant {
	a.mu.RLock()
	defer a.mu.RUnlock()

	result := make([]Participant, len(a.participants))
	copy(result, a.participants)
	return result
}

// UploadParticipantsFromFile opens a native OS file picker (CSV or TXT) and imports participants.
//
// Wails Talk Concept #4: Native OS Dialogs via Wails Runtime
// Unlike a browser app, Go can trigger native macOS/Windows/Linux file pickers
// and read files directly from the host filesystem.
func (a *App) UploadParticipantsFromFile(replace bool) ([]Participant, error) {
	if a.ctx == nil {
		return nil, errors.New("application runtime context is not initialized")
	}

	selectedFile, err := runtime.OpenFileDialog(a.ctx, runtime.OpenDialogOptions{
		Title: "Select DevFest 2026 Participants List (.csv or .txt)",
		Filters: []runtime.FileFilter{
			{
				DisplayName: "Participant Lists (*.csv, *.txt)",
				Pattern:     "*.csv;*.txt",
			},
		},
	})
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
			existingKeys[participantDedupeKey(p.Name, p.Detail)] = true
		}
		for _, p := range parsed {
			key := participantDedupeKey(p.Name, p.Detail)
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
// via a native OS confirmation dialog (runtime.MessageDialog).
func (a *App) ResetStatuses() ([]Participant, error) {
	if a.ctx != nil {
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
	if a.ctx != nil {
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

// confirmAction displays a native OS QuestionDialog using the Wails runtime.
func (a *App) confirmAction(title, message, confirmLabel string) (bool, error) {
	resp, err := runtime.MessageDialog(a.ctx, runtime.MessageDialogOptions{
		Type:          runtime.QuestionDialog,
		Title:         title,
		Message:       message,
		Buttons:       []string{confirmLabel, "Cancel"},
		DefaultButton: confirmLabel,
		CancelButton:  "Cancel",
	})
	if err != nil {
		return false, fmt.Errorf("failed to open confirmation dialog: %w", err)
	}
	// On macOS, custom Buttons returns the clicked button label; on Windows/Linux QuestionDialog returns "Yes"/"No"
	return resp == confirmLabel || resp == "Yes" || resp == "Ok", nil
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

// emitParticipantsUpdated notifies the frontend via the Wails bidirectional event bus.
func (a *App) emitParticipantsUpdated(participants []Participant) {
	if a.ctx != nil {
		runtime.EventsEmit(a.ctx, "raffle:updated", participants)
	}
}

// parseParticipantsContent parses either CSV ("Name,Detail") or plain TXT ("Name" per line).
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

		detail := ""
		if len(record) > 1 {
			detail = strings.TrimSpace(record[1])
		}

		// Automatically skip header row if present on the first non-empty line
		if len(results) == 0 && isHeaderRow(name, detail) {
			continue
		}

		key := participantDedupeKey(name, detail)
		if seen[key] {
			continue
		}
		seen[key] = true

		results = append(results, Participant{
			ID:        generateParticipantID(),
			Name:      name,
			Detail:    detail,
			Status:    StatusParticipant,
			UpdatedAt: now,
		})
	}

	return results, nil
}

func isHeaderRow(firstCol, secondCol string) bool {
	f := strings.ToLower(strings.TrimSpace(firstCol))
	s := strings.ToLower(strings.TrimSpace(secondCol))

	headerFirstCols := map[string]bool{
		"name":             true,
		"full name":        true,
		"fullname":         true,
		"participant":      true,
		"participant name": true,
		"attendee":         true,
		"nome":             true,
	}
	if headerFirstCols[f] {
		return true
	}
	if f == "id" && (s == "name" || s == "participant") {
		return true
	}
	return false
}

func participantDedupeKey(name, detail string) string {
	return strings.ToLower(strings.TrimSpace(name)) + "|" + strings.ToLower(strings.TrimSpace(detail))
}

func generateParticipantID() string {
	b := make([]byte, 8)
	if _, err := rand.Read(b); err != nil {
		return fmt.Sprintf("p-%d", time.Now().UnixNano())
	}
	return hex.EncodeToString(b)
}
