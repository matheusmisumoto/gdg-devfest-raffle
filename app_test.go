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
