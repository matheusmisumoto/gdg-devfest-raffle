package main

import (
	"embed"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
)

// Wails Talk Concept #1: Single-Binary Asset Embedding
// The //go:embed directive bundles the compiled Vite/React production build
// directly into the Go binary—no external web server or separate asset folder needed.
//
//go:embed all:frontend/dist
var assets embed.FS

func main() {
	// Create an instance of the app structure
	app := NewApp()

	// Wails Talk Concept #2: Declarative Native Window Configuration
	// options.App configures the native OS window, lifecycle hooks, and bound Go structs.
	err := wails.Run(&options.App{
		Title:     "DevFest 2026 — Raffle",
		Width:     1200,
		Height:    800,
		MinWidth:  900,
		MinHeight: 640,
		AssetServer: &assetserver.Options{
			Assets: assets,
		},
		// Matches the DevFest light canvas (#F8F9FA) to prevent any dark flash on startup
		BackgroundColour: &options.RGBA{R: 248, G: 249, B: 250, A: 1},
		// OnStartup passes the runtime context.Context so Go can invoke native OS APIs
		OnStartup: app.startup,
		Bind: []interface{}{
			app,
		},
	})

	if err != nil {
		println("Error:", err.Error())
	}
}
