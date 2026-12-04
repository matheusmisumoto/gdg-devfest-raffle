package main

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

// App service holds application state, persistence path, and Wails v3 runtime references.
type App struct {
	ctx              context.Context
	wailsApp         *application.App
	mainWindow       *application.WebviewWindow
	mu               sync.RWMutex
	participants     []Participant
	storagePath      string
	settingsPath     string
	locale           Locale
	localeConfigured bool
}

// NewApp creates a new App service using the OS config directory and loads saved data.
func NewApp() *App {
	return NewAppWithStorage(defaultStoragePath())
}

// NewAppWithStorage creates an App service backed by a specific JSON file path.
func NewAppWithStorage(storagePath string) *App {
	app := &App{
		participants: []Participant{},
		storagePath:  storagePath,
		settingsPath: settingsStoragePath(storagePath),
		locale:       detectSystemLocale(),
	}
	_ = app.loadFromDisk()
	_ = app.loadSettingsFromDisk()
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

// GetLocale returns the currently active UI/native locale ("en" or "pt-BR").
func (a *App) GetLocale() string {
	a.mu.RLock()
	defer a.mu.RUnlock()
	if a.locale == "" {
		return string(LocaleEN)
	}
	return string(a.locale)
}

// InitLocale resolves the initial application locale on startup. If the user has not
// explicitly saved a locale in settings.json yet, preferredLocale (e.g. WebView navigator.language)
// is adopted and synchronized with the native window title and menu bar.
func (a *App) InitLocale(preferredLocale string) string {
	a.mu.Lock()
	current := a.locale
	if current == "" {
		current = LocaleEN
		a.locale = current
	}
	changed := false
	if !a.localeConfigured {
		if detected, ok := parseLocale(preferredLocale); ok && detected != current {
			a.locale = detected
			current = detected
			changed = true
		}
	}
	a.mu.Unlock()

	if changed {
		a.applyNativeLocale(current)
	}
	return string(current)
}

// SetLocale updates the active locale ("en" or "pt-BR"), persists it to settings.json,
// refreshes native OS menus and window title, and broadcasts "locale:changed".
func (a *App) SetLocale(locale string) (string, error) {
	next := normalizeLocale(locale)

	a.mu.Lock()
	a.locale = next
	a.localeConfigured = true
	err := a.saveSettingsToDiskLocked()
	a.mu.Unlock()
	if err != nil {
		return string(next), fmt.Errorf("failed to persist locale setting: %w", err)
	}

	a.applyNativeLocale(next)
	a.emitLocaleChanged(next)
	return string(next), nil
}

// GetParticipants returns a snapshot of all currently loaded participants.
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
	if selectedFile == "" {
		return a.GetParticipants(), nil
	}

	rawBytes, err := os.ReadFile(selectedFile)
	if err != nil {
		return nil, fmt.Errorf(msg.errReadFileFmt, selectedFile, err)
	}

	return a.ImportParticipants(string(rawBytes), replace)
}

// ImportParticipants parses CSV/TXT content, updates the participant list, and saves to disk.
func (a *App) ImportParticipants(content string, replace bool) ([]Participant, error) {
	msg := a.messages()
	parsed, err := parseParticipantsContent(content, msg)
	if err != nil {
		return nil, err
	}
	if len(parsed) == 0 {
		return nil, errors.New(msg.errNoValidParticipants)
	}

	a.mu.Lock()
	if replace {
		a.participants = parsed
	} else {
		a.participants = mergeParticipants(a.participants, parsed)
	}
	snapshot, err := a.saveAndSnapshotLocked()
	a.mu.Unlock()
	if err != nil {
		return nil, fmt.Errorf(msg.errPersistParticipantsFmt, err)
	}

	a.emitParticipantsUpdated(snapshot)
	return snapshot, nil
}

// DrawWinner selects a random eligible participant ("participant" status),
// marks them as "winner", saves to disk, and returns the winner.
//
// Wails Talk Concept #5: Go Standard Library Power (crypto/rand) + Typed Struct Return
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

// MarkAsAbsent marks a participant (such as the current round's winner) as "absent"
// so they cannot participate in future raffle rounds.
func (a *App) MarkAsAbsent(id string) ([]Participant, error) {
	if strings.TrimSpace(id) == "" {
		return nil, errors.New(a.messages().errParticipantIDRequired)
	}
	return a.UpdateParticipantStatus(id, string(StatusAbsent))
}

// UpdateParticipantStatus manually sets a participant's status ("participant", "winner", or "absent").
func (a *App) UpdateParticipantStatus(id string, status string) ([]Participant, error) {
	msg := a.messages()
	targetStatus := ParticipantStatus(strings.ToLower(strings.TrimSpace(status)))
	switch targetStatus {
	case StatusParticipant, StatusWinner, StatusAbsent:
	default:
		return nil, fmt.Errorf(msg.errInvalidStatusFmt, status)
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
		return nil, fmt.Errorf(msg.errParticipantNotFoundFmt, id)
	}

	snapshot, err := a.saveAndSnapshotLocked()
	a.mu.Unlock()
	if err != nil {
		return nil, fmt.Errorf(msg.errPersistStatusFmt, err)
	}

	a.emitParticipantsUpdated(snapshot)
	return snapshot, nil
}

// ResetStatuses resets everyone back to "participant" after native OS confirmation.
func (a *App) ResetStatuses() ([]Participant, error) {
	msg := a.messages()
	confirmed, err := a.confirmAction(
		msg.resetDialogTitle,
		msg.resetDialogMessage,
		msg.resetDialogConfirm,
	)
	if err != nil || !confirmed {
		return a.GetParticipants(), err
	}

	a.mu.Lock()
	now := time.Now().Format(time.RFC3339)
	for i := range a.participants {
		a.participants[i].Status = StatusParticipant
		a.participants[i].UpdatedAt = now
	}
	snapshot, err := a.saveAndSnapshotLocked()
	a.mu.Unlock()
	if err != nil {
		return nil, fmt.Errorf(msg.errPersistResetFmt, err)
	}

	a.emitParticipantsUpdated(snapshot)
	return snapshot, nil
}

// ClearParticipants removes all participants after native OS confirmation.
func (a *App) ClearParticipants() ([]Participant, error) {
	msg := a.messages()
	confirmed, err := a.confirmAction(
		msg.clearDialogTitle,
		msg.clearDialogMessage,
		msg.clearDialogConfirm,
	)
	if err != nil || !confirmed {
		return a.GetParticipants(), err
	}

	a.mu.Lock()
	a.participants = []Participant{}
	snapshot, err := a.saveAndSnapshotLocked()
	a.mu.Unlock()
	if err != nil {
		return nil, fmt.Errorf(msg.errPersistClearFmt, err)
	}

	a.emitParticipantsUpdated(snapshot)
	return snapshot, nil
}
