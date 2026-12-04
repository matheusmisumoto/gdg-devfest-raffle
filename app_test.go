package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestImportParticipants_CSVAndTXT(t *testing.T) {
	storageFile := filepath.Join(t.TempDir(), "participants.json")
	app := NewAppWithStorage(storageFile)

	csvContent := `Name
Ada Lovelace
Grace Hopper
Ada Lovelace
`

	list, err := app.ImportParticipants(csvContent, true)
	if err != nil {
		t.Fatalf("expected no error importing CSV, got: %v", err)
	}

	if len(list) != 2 {
		t.Fatalf("expected 2 deduplicated participants (header skipped), got %d", len(list))
	}

	if list[0].Name != "Ada Lovelace" || list[0].Status != StatusParticipant {
		t.Errorf("unexpected first participant: %+v", list[0])
	}

	// Test appending plain TXT (one name per line)
	txtContent := `
Alan Turing
Margaret Hamilton
Grace Hopper
`
	listAfterAppend, err := app.ImportParticipants(txtContent, false)
	if err != nil {
		t.Fatalf("expected no error appending TXT, got: %v", err)
	}

	if len(listAfterAppend) != 4 {
		t.Fatalf("expected 4 total participants after append, got %d", len(listAfterAppend))
	}

	// Test replacing the existing list
	replaceContent := "Linus Torvalds\nKen Thompson"
	listAfterReplace, err := app.ImportParticipants(replaceContent, true)
	if err != nil {
		t.Fatalf("expected no error replacing participants, got: %v", err)
	}

	if len(listAfterReplace) != 2 {
		t.Fatalf("expected 2 participants after replace, got %d", len(listAfterReplace))
	}
}

func TestPersistence_SaveAndReload(t *testing.T) {
	storageFile := filepath.Join(t.TempDir(), "nested", "participants.json")
	app1 := NewAppWithStorage(storageFile)

	_, err := app1.ImportParticipants("Ada Lovelace,AI\nGrace Hopper,Cloud", true)
	if err != nil {
		t.Fatalf("unexpected error importing participants: %v", err)
	}

	if _, err := os.Stat(storageFile); err != nil {
		t.Fatalf("expected storage file %s to exist on disk, got err: %v", storageFile, err)
	}

	// Simulate app restart by creating a new App instance pointing to the same storage file
	app2 := NewAppWithStorage(storageFile)
	restored := app2.GetParticipants()

	if len(restored) != 2 {
		t.Fatalf("expected 2 restored participants after restart, got %d", len(restored))
	}
	if restored[0].Name != "Ada Lovelace" || restored[1].Name != "Grace Hopper" {
		t.Errorf("unexpected restored participants: %+v", restored)
	}
	if app2.GetStoragePath() != storageFile {
		t.Errorf("expected storage path %q, got %q", storageFile, app2.GetStoragePath())
	}
}

func TestUpdateResetAndClearParticipants(t *testing.T) {
	storageFile := filepath.Join(t.TempDir(), "participants.json")
	app := NewAppWithStorage(storageFile)

	list, err := app.ImportParticipants("Ada Lovelace,AI\nGrace Hopper,Cloud\nAlan Turing,Security", true)
	if err != nil {
		t.Fatalf("unexpected error importing participants: %v", err)
	}

	// Update first to winner and second to absent
	updated, err := app.UpdateParticipantStatus(list[0].ID, "winner")
	if err != nil {
		t.Fatalf("unexpected error updating status to winner: %v", err)
	}
	if updated[0].Status != StatusWinner {
		t.Errorf("expected status %q, got %q", StatusWinner, updated[0].Status)
	}

	updated, err = app.UpdateParticipantStatus(list[1].ID, "absent")
	if err != nil {
		t.Fatalf("unexpected error updating status to absent: %v", err)
	}
	if updated[1].Status != StatusAbsent {
		t.Errorf("expected status %q, got %q", StatusAbsent, updated[1].Status)
	}

	// Verify invalid status is rejected
	if _, err := app.UpdateParticipantStatus(list[0].ID, "invalid-status"); err == nil {
		t.Errorf("expected error for invalid status, got nil")
	}

	// Reset all statuses back to participant
	afterReset, err := app.ResetStatuses()
	if err != nil {
		t.Fatalf("unexpected error resetting statuses: %v", err)
	}
	for _, p := range afterReset {
		if p.Status != StatusParticipant {
			t.Errorf("expected participant %s to have status %q after reset, got %q", p.Name, StatusParticipant, p.Status)
		}
	}

	// Clear all participants
	afterClear, err := app.ClearParticipants()
	if err != nil {
		t.Fatalf("unexpected error clearing participants: %v", err)
	}
	if len(afterClear) != 0 {
		t.Errorf("expected 0 participants after clear, got %d", len(afterClear))
	}
}

func TestDrawWinner_ExcludesWinnersAndAbsent(t *testing.T) {
	storageFile := filepath.Join(t.TempDir(), "participants.json")
	app := NewAppWithStorage(storageFile)

	list, err := app.ImportParticipants("Ada Lovelace,AI\nGrace Hopper,Cloud\nAlan Turing,Security", true)
	if err != nil {
		t.Fatalf("unexpected error importing participants: %v", err)
	}

	// Mark Grace Hopper as absent beforehand so only Ada and Alan are eligible
	if _, err := app.UpdateParticipantStatus(list[1].ID, "absent"); err != nil {
		t.Fatalf("unexpected error marking participant absent: %v", err)
	}

	drawnIDs := make(map[string]bool)

	// Round 1 draw
	w1, err := app.DrawWinner()
	if err != nil {
		t.Fatalf("expected winner on round 1, got error: %v", err)
	}
	if w1.Status != StatusWinner {
		t.Errorf("expected drawn participant status %q, got %q", StatusWinner, w1.Status)
	}
	if w1.ID == list[1].ID {
		t.Fatalf("absent participant Grace Hopper should never be drawn")
	}
	drawnIDs[w1.ID] = true

	// Round 2 draw
	w2, err := app.DrawWinner()
	if err != nil {
		t.Fatalf("expected winner on round 2, got error: %v", err)
	}
	if w2.ID == list[1].ID {
		t.Fatalf("absent participant Grace Hopper should never be drawn")
	}
	if drawnIDs[w2.ID] {
		t.Fatalf("previous winner %s should not be drawn again", w2.Name)
	}

	// Round 3 draw: pool is now exhausted (2 winners + 1 absent)
	if _, err := app.DrawWinner(); err == nil {
		t.Fatalf("expected error when no eligible participants remain, got nil")
	}
}

func TestMarkAsAbsent_TransitionsWinnerAndExcludesFromFutureDraws(t *testing.T) {
	storageFile := filepath.Join(t.TempDir(), "participants.json")
	app := NewAppWithStorage(storageFile)

	_, err := app.ImportParticipants("Ada Lovelace,AI\nGrace Hopper,Cloud", true)
	if err != nil {
		t.Fatalf("unexpected error importing participants: %v", err)
	}

	// Draw first winner
	firstWinner, err := app.DrawWinner()
	if err != nil {
		t.Fatalf("expected first winner, got error: %v", err)
	}

	// Mark the round winner as absent
	updatedList, err := app.MarkAsAbsent(firstWinner.ID)
	if err != nil {
		t.Fatalf("expected no error marking winner absent, got: %v", err)
	}

	for _, p := range updatedList {
		if p.ID == firstWinner.ID && p.Status != StatusAbsent {
			t.Fatalf("expected %s status to become %q, got %q", p.Name, StatusAbsent, p.Status)
		}
	}

	// Draw replacement winner: must pick the only remaining eligible participant
	replacementWinner, err := app.DrawWinner()
	if err != nil {
		t.Fatalf("expected replacement winner, got error: %v", err)
	}
	if replacementWinner.ID == firstWinner.ID {
		t.Fatalf("participant marked absent (%s) must not be drawn in future rounds", firstWinner.Name)
	}

	// Pool should now be empty (1 absent + 1 winner)
	if _, err := app.DrawWinner(); err == nil {
		t.Fatalf("expected no eligible participants left, got nil error")
	}
}

func TestLocale_InitNormalizationAndPersistence(t *testing.T) {
	dir := t.TempDir()
	storageFile := filepath.Join(dir, "participants.json")
	settingsFile := filepath.Join(dir, "settings.json")

	app1 := NewAppWithStorage(storageFile)

	// Before settings.json exists, InitLocale adopts a valid browser/OS hint
	if got := app1.InitLocale("pt-BR"); got != "pt-BR" {
		t.Fatalf("expected InitLocale to adopt pt-BR when unconfigured, got %q", got)
	}

	// Explicit SetLocale normalizes variants and persists settings.json
	saved, err := app1.SetLocale("pt_BR.UTF-8")
	if err != nil {
		t.Fatalf("expected no error saving locale, got: %v", err)
	}
	if saved != "pt-BR" {
		t.Fatalf("expected normalized locale %q, got %q", "pt-BR", saved)
	}
	if _, err := os.Stat(settingsFile); err != nil {
		t.Fatalf("expected settings.json to exist at %s, got err: %v", settingsFile, err)
	}

	// Restarting the app restores saved locale and does not let browser hint override it
	app2 := NewAppWithStorage(storageFile)
	if got := app2.GetLocale(); got != "pt-BR" {
		t.Fatalf("expected restored locale %q after restart, got %q", "pt-BR", got)
	}
	if got := app2.InitLocale("en-US"); got != "pt-BR" {
		t.Fatalf("expected explicit saved locale %q to take precedence over browser hint, got %q", "pt-BR", got)
	}

	// Unsupported locales safely fall back to English
	fallback, err := app2.SetLocale("fr-FR")
	if err != nil {
		t.Fatalf("unexpected error setting fallback locale: %v", err)
	}
	if fallback != "en" {
		t.Fatalf("expected unsupported locale to fall back to %q, got %q", "en", fallback)
	}
}

func TestLocale_PTBRErrorsAndCSVHeaders(t *testing.T) {
	storageFile := filepath.Join(t.TempDir(), "participants.json")
	app := NewAppWithStorage(storageFile)

	if _, err := app.SetLocale("pt-BR"); err != nil {
		t.Fatalf("unexpected error setting pt-BR locale: %v", err)
	}

	if _, err := app.ImportParticipants("   ", true); err == nil || !strings.Contains(err.Error(), "vazio") {
		t.Fatalf("expected localized PT-BR empty content error, got: %v", err)
	}

	if _, err := app.DrawWinner(); err == nil || !strings.Contains(err.Error(), "elegíveis") {
		t.Fatalf("expected localized PT-BR empty pool error, got: %v", err)
	}

	// Verify PT-BR CSV headers ("Nome Completo", "Participante", "Inscrito") are skipped
	for _, header := range []string{"Nome Completo", "Participante", "Inscrito"} {
		csvData := header + "\nMaria Silva\nJoão Souza\n"
		list, err := app.ImportParticipants(csvData, true)
		if err != nil {
			t.Fatalf("unexpected error importing CSV with header %q: %v", header, err)
		}
		if len(list) != 2 {
			t.Fatalf("expected 2 participants with header %q skipped, got %d", header, len(list))
		}
	}
}
