package main

import (
	"embed"
	"log"
	"runtime"

	"github.com/wailsapp/wails/v3/pkg/application"
)

// Wails Talk Concept #1: Single-Binary Asset Embedding
// The //go:embed directive bundles the compiled Vite/React production build
// directly into the Go binary—no external web server or separate asset folder needed.
//
//go:embed all:frontend/dist
var assets embed.FS

//go:embed build/appicon.png
var appIcon []byte

func init() {
	// Register strongly typed custom events for Wails v3 binding generation.
	application.RegisterEvent[[]Participant]("raffle:updated")
	application.RegisterEvent[string]("locale:changed")
	application.RegisterEvent[application.Void]("menu:draw-winner")
	application.RegisterEvent[application.Void]("menu:import-file")
	application.RegisterEvent[string]("menu:navigate")
	application.RegisterEvent[application.Void]("menu:reset-statuses")
	application.RegisterEvent[application.Void]("menu:toggle-fullscreen")
}

func main() {
	// Create an instance of our Raffle service struct
	raffleService := NewApp()

	// Wails Talk Concept #2: Declarative Native Application & Service Configuration (Wails v3)
	wailsApp := application.New(application.Options{
		Name:        "DevFest Raffle",
		Description: "Live stage raffle desktop application for DevFest • Google Developer Groups (GDG)\n\nMatheus Misumoto - https://matheusmisumoto.dev",
		Icon:        appIcon,
		Services: []application.Service{
			application.NewService(raffleService),
		},
		Assets: application.AssetOptions{
			Handler: application.AssetFileServerFS(assets),
		},
		Mac: application.MacOptions{
			ApplicationShouldTerminateAfterLastWindowClosed: true,
		},
	})

	initialLocale := Locale(raffleService.GetLocale())

	// Build and attach native cross-platform OS menu bar
	appMenu := buildAppMenu(wailsApp, raffleService, initialLocale)
	wailsApp.Menu.Set(appMenu)

	// Explicitly instantiate the main native window (Wails v3 multi-window architecture)
	mainWindow := wailsApp.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:     messagesForLocale(initialLocale).windowTitle,
		Width:     1200,
		Height:    800,
		MinWidth:  900,
		MinHeight: 640,
		// Matches the DevFest light canvas (#F8F9FA) to prevent any dark flash on startup
		BackgroundColour:   application.NewRGB(248, 249, 250),
		URL:                "/",
		UseApplicationMenu: true,
	})

	raffleService.setRuntime(wailsApp, mainWindow)

	if err := wailsApp.Run(); err != nil {
		log.Fatal(err)
	}
}

// Wails Talk Concept #7: Native Application Menu & Keyboard Shortcuts
func buildAppMenu(wailsApp *application.App, raffleService *App, locale Locale) *application.Menu {
	msg := messagesForLocale(locale)
	appMenu := wailsApp.NewMenu()

	if runtime.GOOS == "darwin" {
		appMenu.AddRole(application.AppMenu)
	}

	raffleMenu := appMenu.AddSubmenu(msg.menuRaffle)
	// TODO (Checkpoint 4.1): Add menu items with keyboard shortcuts (CmdOrCtrl+D, etc.)
	_ = raffleMenu

	langMenu := appMenu.AddSubmenu(msg.menuLanguage)
	langMenu.AddRadio(msg.menuLangEN, locale == LocaleEN).
		OnClick(func(_ *application.Context) {
			if raffleService != nil {
				_, _ = raffleService.SetLocale(string(LocaleEN))
			}
		})
	langMenu.AddRadio(msg.menuLangPTBR, locale == LocalePTBR).
		OnClick(func(_ *application.Context) {
			if raffleService != nil {
				_, _ = raffleService.SetLocale(string(LocalePTBR))
			}
		})

	if runtime.GOOS == "darwin" {
		// Enables native Cmd+C / Cmd+V / Cmd+A shortcuts inside text inputs on macOS
		appMenu.AddRole(application.EditMenu)
	}

	return appMenu
}
