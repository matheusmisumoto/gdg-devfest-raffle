package main

import (
	"crypto/rand"
	"encoding/csv"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

// saveAndSnapshotLocked persists the current participant slice to disk and returns
// a defensive copy while holding a.mu.Lock().
func (a *App) saveAndSnapshotLocked() ([]Participant, error) {
	if err := a.saveToDiskLocked(); err != nil {
		return nil, err
	}
	snapshot := make([]Participant, len(a.participants))
	copy(snapshot, a.participants)
	return snapshot, nil
}

// emitParticipantsUpdated notifies the frontend via Wails v3's bidirectional event bus.
func (a *App) emitParticipantsUpdated(participants []Participant) {
	if a.wailsApp != nil {
		a.wailsApp.Event.Emit("raffle:updated", participants)
	}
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

	cancelBtn := dialog.AddButton(a.messages().dialogCancel)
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

// defaultStoragePath resolves the OS-standard application data directory
// so raffle progress survives app restarts without an external database.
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

// mergeParticipants combines existing and newly parsed participants, skipping duplicates.
func mergeParticipants(existing, incoming []Participant) []Participant {
	existingKeys := make(map[string]bool, len(existing))
	merged := make([]Participant, len(existing))
	copy(merged, existing)

	for _, p := range existing {
		existingKeys[participantDedupeKey(p.Name)] = true
	}
	for _, p := range incoming {
		key := participantDedupeKey(p.Name)
		if !existingKeys[key] {
			existingKeys[key] = true
			merged = append(merged, p)
		}
	}
	return merged
}

// parseParticipantsContent parses CSV or plain TXT content using one participant name per row.
func parseParticipantsContent(content string, msg backendMessages) ([]Participant, error) {
	trimmed := strings.TrimSpace(strings.TrimPrefix(content, "\ufeff"))
	if trimmed == "" {
		return nil, errors.New(msg.errEmptyContent)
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
			return nil, fmt.Errorf(msg.errInvalidCSVLineFmt, rowIndex+1, err)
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
		"name":                 true,
		"full name":            true,
		"fullname":             true,
		"participant":          true,
		"participant name":     true,
		"attendee":             true,
		"nome":                 true,
		"nome completo":        true,
		"nomecompleto":         true,
		"participante":         true,
		"nome do participante": true,
		"pessoa participante":  true,
		"inscrito":             true,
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
