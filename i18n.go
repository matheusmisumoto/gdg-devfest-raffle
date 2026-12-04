package main

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
)

// Locale represents a supported UI and native OS language code.
type Locale string

const (
	LocaleEN   Locale = "en"
	LocalePTBR Locale = "pt-BR"
)

type persistedSettings struct {
	Locale Locale `json:"locale"`
}

type backendMessages struct {
	windowTitle string

	menuRaffle           string
	menuDrawWinner       string
	menuImportFile       string
	menuStage            string
	menuSettings         string
	menuResetStatuses    string
	menuToggleFullscreen string
	menuLanguage         string
	menuLangEN           string
	menuLangPTBR         string

	openFileTitle      string
	openFileFilter     string
	resetDialogTitle   string
	resetDialogMessage string
	resetDialogConfirm string
	clearDialogTitle   string
	clearDialogMessage string
	clearDialogConfirm string
	dialogCancel       string

	errRuntimeNotInit         string
	errOpenFileDialogFmt      string
	errReadFileFmt            string
	errNoValidParticipants    string
	errPersistParticipantsFmt string
	errNoEligibleParticipants string
	errRandomDrawFmt          string
	errPersistWinnerFmt       string
	errParticipantIDRequired  string
	errInvalidStatusFmt       string
	errParticipantNotFoundFmt string
	errPersistStatusFmt       string
	errPersistResetFmt        string
	errPersistClearFmt        string
	errEmptyContent           string
	errInvalidCSVLineFmt      string
}

var catalogEN = backendMessages{
	windowTitle: "DevFest 2026 — Raffle",

	menuRaffle:           "Raffle",
	menuDrawWinner:       "Trigger Name Randomizer",
	menuImportFile:       "Import Participants (.csv / .txt)...",
	menuStage:            "Raffle Stage",
	menuSettings:         "Settings & Participants",
	menuResetStatuses:    "Reset All Statuses...",
	menuToggleFullscreen: "Toggle Stage Fullscreen",
	menuLanguage:         "Language",
	menuLangEN:           "English",
	menuLangPTBR:         "Português (Brasil)",

	openFileTitle:      "Select DevFest 2026 Participants List (.csv or .txt)",
	openFileFilter:     "Participant Lists (*.csv, *.txt)",
	resetDialogTitle:   "Reset All Participant Statuses?",
	resetDialogMessage: "This will reset all winners and absent attendees back to eligible 'participant' status.",
	resetDialogConfirm: "Reset Statuses",
	clearDialogTitle:   "Clear Entire Participant List?",
	clearDialogMessage: "This will remove all participants from the raffle list. You can re-import a CSV or TXT file at any time.",
	clearDialogConfirm: "Clear List",
	dialogCancel:       "Cancel",

	errRuntimeNotInit:         "application runtime is not initialized",
	errOpenFileDialogFmt:      "failed to open file dialog: %w",
	errReadFileFmt:            "failed to read file %s: %w",
	errNoValidParticipants:    "no valid participants found in the uploaded content",
	errPersistParticipantsFmt: "failed to persist participants to disk: %w",
	errNoEligibleParticipants: "no eligible participants remaining in the pool",
	errRandomDrawFmt:          "failed to generate random draw: %w",
	errPersistWinnerFmt:       "failed to persist drawn winner: %w",
	errParticipantIDRequired:  "participant id is required",
	errInvalidStatusFmt:       "invalid participant status %q",
	errParticipantNotFoundFmt: "participant with id %q not found",
	errPersistStatusFmt:       "failed to persist status change: %w",
	errPersistResetFmt:        "failed to persist reset statuses: %w",
	errPersistClearFmt:        "failed to persist cleared list: %w",
	errEmptyContent:           "uploaded content is empty",
	errInvalidCSVLineFmt:      "invalid CSV/TXT format on line %d: %w",
}

var catalogPTBR = backendMessages{
	windowTitle: "DevFest 2026 — Sorteio",

	menuRaffle:           "Sorteio",
	menuDrawWinner:       "Sortear Participante",
	menuImportFile:       "Importar Participantes (.csv / .txt)...",
	menuStage:            "Palco do Sorteio",
	menuSettings:         "Configurações e Participantes",
	menuResetStatuses:    "Redefinir Todos os Status...",
	menuToggleFullscreen: "Alternar Modo Palco (Tela Cheia)",
	menuLanguage:         "Idioma",
	menuLangEN:           "English",
	menuLangPTBR:         "Português (Brasil)",

	openFileTitle:      "Selecionar Lista de Participantes do DevFest 2026 (.csv ou .txt)",
	openFileFilter:     "Listas de Participantes (*.csv, *.txt)",
	resetDialogTitle:   "Redefinir o Status de Todos os Participantes?",
	resetDialogMessage: "Isso redefinirá todos os sorteados e ausentes de volta para o status elegível de 'participante'.",
	resetDialogConfirm: "Redefinir Status",
	clearDialogTitle:   "Limpar Toda a Lista de Participantes?",
	clearDialogMessage: "Isso removerá todos os participantes da lista do sorteio. Você pode importar um arquivo CSV ou TXT novamente a qualquer momento.",
	clearDialogConfirm: "Limpar Lista",
	dialogCancel:       "Cancelar",

	errRuntimeNotInit:         "o runtime da aplicação não foi inicializado",
	errOpenFileDialogFmt:      "falha ao abrir o seletor de arquivos: %w",
	errReadFileFmt:            "falha ao ler o arquivo %s: %w",
	errNoValidParticipants:    "nenhum participante válido encontrado no conteúdo enviado",
	errPersistParticipantsFmt: "falha ao salvar participantes no disco: %w",
	errNoEligibleParticipants: "não há mais participantes elegíveis para o sorteio",
	errRandomDrawFmt:          "falha ao gerar sorteio aleatório: %w",
	errPersistWinnerFmt:       "falha ao salvar pessoa sorteada: %w",
	errParticipantIDRequired:  "o identificador do participante é obrigatório",
	errInvalidStatusFmt:       "status de participante inválido %q",
	errParticipantNotFoundFmt: "participante com id %q não encontrado",
	errPersistStatusFmt:       "falha ao salvar alteração de status: %w",
	errPersistResetFmt:        "falha ao salvar redefinição de status: %w",
	errPersistClearFmt:        "falha ao salvar limpeza da lista: %w",
	errEmptyContent:           "o conteúdo enviado está vazio",
	errInvalidCSVLineFmt:      "formato CSV/TXT inválido na linha %d: %w",
}

func messagesForLocale(locale Locale) backendMessages {
	if locale == LocalePTBR {
		return catalogPTBR
	}
	return catalogEN
}

func parseLocale(raw string) (Locale, bool) {
	cleaned := strings.ToLower(strings.TrimSpace(raw))
	if cleaned == "" {
		return "", false
	}
	if idx := strings.IndexAny(cleaned, ".@"); idx != -1 {
		cleaned = cleaned[:idx]
	}
	cleaned = strings.ReplaceAll(cleaned, "_", "-")

	switch {
	case cleaned == "pt" || strings.HasPrefix(cleaned, "pt-"):
		return LocalePTBR, true
	case cleaned == "en" || strings.HasPrefix(cleaned, "en-"):
		return LocaleEN, true
	default:
		return "", false
	}
}

func normalizeLocale(raw string) Locale {
	if loc, ok := parseLocale(raw); ok {
		return loc
	}
	return LocaleEN
}

func detectSystemLocale() Locale {
	for _, envKey := range []string{"LC_ALL", "LC_MESSAGES", "LANG"} {
		if val := os.Getenv(envKey); val != "" {
			if loc, ok := parseLocale(val); ok {
				return loc
			}
		}
	}
	return LocaleEN
}

func settingsStoragePath(participantsStoragePath string) string {
	if strings.TrimSpace(participantsStoragePath) == "" {
		return ""
	}
	return filepath.Join(filepath.Dir(participantsStoragePath), "settings.json")
}

func (a *App) messages() backendMessages {
	a.mu.RLock()
	loc := a.locale
	a.mu.RUnlock()
	return messagesForLocale(loc)
}

func (a *App) loadSettingsFromDisk() error {
	a.mu.Lock()
	defer a.mu.Unlock()

	if a.settingsPath == "" {
		return nil
	}

	data, err := os.ReadFile(a.settingsPath)
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil
		}
		return err
	}

	var loaded persistedSettings
	if err := json.Unmarshal(data, &loaded); err != nil {
		return err
	}

	if loc, ok := parseLocale(string(loaded.Locale)); ok {
		a.locale = loc
		a.localeConfigured = true
	}
	return nil
}

func (a *App) saveSettingsToDiskLocked() error {
	if a.settingsPath == "" {
		return nil
	}

	dir := filepath.Dir(a.settingsPath)
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}

	payload := persistedSettings{
		Locale: a.locale,
	}
	data, err := json.MarshalIndent(payload, "", "  ")
	if err != nil {
		return err
	}

	tmpPath := a.settingsPath + ".tmp"
	if err := os.WriteFile(tmpPath, data, 0o644); err != nil {
		return err
	}
	return os.Rename(tmpPath, a.settingsPath)
}

func (a *App) applyNativeLocale(locale Locale) {
	if a.wailsApp == nil {
		return
	}
	msg := messagesForLocale(locale)
	if a.mainWindow != nil {
		a.mainWindow.SetTitle(msg.windowTitle)
	}
	updatedMenu := buildAppMenu(a.wailsApp, a, locale)
	a.wailsApp.Menu.Set(updatedMenu)
	if a.mainWindow != nil {
		a.mainWindow.SetMenu(updatedMenu)
	}
}

func (a *App) emitLocaleChanged(locale Locale) {
	if a.wailsApp != nil {
		a.wailsApp.Event.Emit("locale:changed", string(locale))
	}
}
