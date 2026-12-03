package main

import (
	"embed"
	"runtime"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/menu"
	"github.com/wailsapp/wails/v2/pkg/menu/keys"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/mac"
	wailsRuntime "github.com/wailsapp/wails/v2/pkg/runtime"
)

// Wails Talk Concept #1: Single-Binary Asset Embedding
// The //go:embed directive bundles the compiled Vite/React production build
// directly into the Go binary—no external web server or separate asset folder needed.
//
//go:embed all:frontend/dist
var assets embed.FS

//go:embed build/appicon.png
var appIcon []byte

func main() {
	// Create an instance of the app structure
	app := NewApp()

	// Build native cross-platform OS menu bar with keyboard accelerators
	appMenu := buildAppMenu(app)

	// Wails Talk Concept #2: Declarative Native Window Configuration
	// options.App configures the native OS window, menu bar, lifecycle hooks, and bound Go structs.
	err := wails.Run(&options.App{
		Title:     "DevFest 2026 — Raffle",
		Width:     1200,
		Height:    800,
		MinWidth:  900,
		MinHeight: 640,
		Menu:      appMenu,
		AssetServer: &assetserver.Options{
			Assets: assets,
		},
		// Matches the DevFest light canvas (#F8F9FA) to prevent any dark flash on startup
		BackgroundColour: &options.RGBA{R: 248, G: 249, B: 250, A: 1},
		// OnStartup passes the runtime context.Context so Go can invoke native OS APIs
		OnStartup: app.startup,
		Mac: &mac.Options{
			About: &mac.AboutInfo{
				Title:   "DevFest 2026 Raffle",
				Message: "Live stage raffle desktop application for DevFest 2026 • Google Developer Groups (GDG)\n\nCopyright © 2026 Matheus Misumoto",
				Icon:    appIcon,
			},
		},
		Bind: []interface{}{
			app,
		},
	})

	if err != nil {
		println("Error:", err.Error())
	}
}

// Wails Talk Concept #7: Native Application Menu & Keyboard Shortcuts
// Defines a native OS menu bar (macOS top bar / Windows & Linux window menu)
// that communicates with React using Wails' event bus (runtime.EventsEmit).
func buildAppMenu(app *App) *menu.Menu {
	appMenu := menu.NewMenu()

	if runtime.GOOS == "darwin" {
		appMenu.Append(menu.AppMenu())
	}

	raffleMenu := appMenu.AddSubmenu("Raffle")
	raffleMenu.AddText("Trigger Name Randomizer", keys.CmdOrCtrl("d"), func(_ *menu.CallbackData) {
		if app.ctx != nil {
			wailsRuntime.EventsEmit(app.ctx, "menu:draw-winner")
		}
	})
	raffleMenu.AddText("Import Participants (.csv / .txt)...", keys.CmdOrCtrl("o"), func(_ *menu.CallbackData) {
		if app.ctx != nil {
			wailsRuntime.EventsEmit(app.ctx, "menu:import-file")
		}
	})
	raffleMenu.AddSeparator()
	raffleMenu.AddText("Raffle Stage", keys.CmdOrCtrl("1"), func(_ *menu.CallbackData) {
		if app.ctx != nil {
			wailsRuntime.EventsEmit(app.ctx, "menu:navigate", "stage")
		}
	})
	raffleMenu.AddText("Settings & Participants", keys.CmdOrCtrl(","), func(_ *menu.CallbackData) {
		if app.ctx != nil {
			wailsRuntime.EventsEmit(app.ctx, "menu:navigate", "settings")
		}
	})
	raffleMenu.AddSeparator()
	raffleMenu.AddText("Reset All Statuses...", keys.CmdOrCtrl("r"), func(_ *menu.CallbackData) {
		if app.ctx != nil {
			wailsRuntime.EventsEmit(app.ctx, "menu:reset-statuses")
		}
	})
	raffleMenu.AddText("Toggle Stage Fullscreen", keys.CmdOrCtrl("f"), func(_ *menu.CallbackData) {
		if app.ctx != nil {
			wailsRuntime.EventsEmit(app.ctx, "menu:toggle-fullscreen")
		}
	})

	if runtime.GOOS == "darwin" {
		// Enables native Cmd+C / Cmd+V / Cmd+A shortcuts inside text inputs on macOS
		appMenu.Append(menu.EditMenu())
	}

	return appMenu
}
