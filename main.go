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
	// application.New configures app metadata, About box info, embedded assets, and Go services.
	wailsApp := application.New(application.Options{
		Name:        "DevFest 2026 Raffle",
		Description: "Live stage raffle desktop application for DevFest 2026 • Google Developer Groups (GDG)\n\nCopyright © 2026 Matheus Misumoto",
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

	// Build and attach native cross-platform OS menu bar with keyboard accelerators
	appMenu := buildAppMenu(wailsApp)
	wailsApp.Menu.Set(appMenu)

	// Explicitly instantiate the main native window (Wails v3 multi-window architecture)
	mainWindow := wailsApp.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:     "DevFest 2026 — Raffle",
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
// Defines a native OS menu bar (macOS top bar / Windows & Linux window menu)
// that communicates with React using Wails v3's event manager (wailsApp.Event.Emit).
func buildAppMenu(wailsApp *application.App) *application.Menu {
	appMenu := wailsApp.NewMenu()

	if runtime.GOOS == "darwin" {
		appMenu.AddRole(application.AppMenu)
	}

	raffleMenu := appMenu.AddSubmenu("Raffle")
	raffleMenu.Add("Trigger Name Randomizer").
		SetAccelerator("CmdOrCtrl+D").
		OnClick(func(_ *application.Context) {
			wailsApp.Event.Emit("menu:draw-winner")
		})
	raffleMenu.Add("Import Participants (.csv / .txt)...").
		SetAccelerator("CmdOrCtrl+O").
		OnClick(func(_ *application.Context) {
			wailsApp.Event.Emit("menu:import-file")
		})
	raffleMenu.AddSeparator()
	raffleMenu.Add("Raffle Stage").
		SetAccelerator("CmdOrCtrl+1").
		OnClick(func(_ *application.Context) {
			wailsApp.Event.Emit("menu:navigate", "stage")
		})
	raffleMenu.Add("Settings & Participants").
		SetAccelerator("CmdOrCtrl+,").
		OnClick(func(_ *application.Context) {
			wailsApp.Event.Emit("menu:navigate", "settings")
		})
	raffleMenu.AddSeparator()
	raffleMenu.Add("Reset All Statuses...").
		SetAccelerator("CmdOrCtrl+R").
		OnClick(func(_ *application.Context) {
			wailsApp.Event.Emit("menu:reset-statuses")
		})
	raffleMenu.Add("Toggle Stage Fullscreen").
		SetAccelerator("CmdOrCtrl+F").
		OnClick(func(_ *application.Context) {
			wailsApp.Event.Emit("menu:toggle-fullscreen")
		})

	if runtime.GOOS == "darwin" {
		// Enables native Cmd+C / Cmd+V / Cmd+A shortcuts inside text inputs on macOS
		appMenu.AddRole(application.EditMenu)
	}

	return appMenu
}
