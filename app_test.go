package main

import (
	"os"
	"path/filepath"
	"testing"
)

func TestImportParticipants_CSVAndTXT(t *testing.T) {
	storageFile := filepath.Join(t.TempDir(), "participants.json")
	app := NewAppWithStorage(storageFile)

	csvContent := `Name,Track / Role
Ada Lovelace,AI & Machine Learning
Grace Hopper,Cloud & Infrastructure
Ada Lovelace,AI & Machine Learning
`

	list, err := app.ImportParticipants(csvContent, true)
	if err != nil {
		t.Fatalf("expected no error importing CSV, got: %v", err)
	}

	if len(list) != 2 {
		t.Fatalf("expected 2 deduplicated participants (header skipped), got %d", len(list))
	}

	if list[0].Name != "Ada Lovelace" || list[0].Detail != "AI & Machine Learning" || list[0].Status != StatusParticipant {
		t.Errorf("unexpected first participant: %+v", list[0])
	}

	// Test appending plain TXT (one name per line)
	txtContent := `
Alan Turing
Margaret Hamilton
Grace Hopper,Cloud & Infrastructure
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
