package main

import (
	"embed"
	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
)

//go:embed ui
var ui embed.FS

func main() {
	if err := wails.Run(&options.App{Title: "Airport Route Atlas   /   MSFS 2024", Width: 1440, Height: 910, MinWidth: 1050, MinHeight: 690, AssetServer: &assetserver.Options{Assets: ui}, Bind: []interface{}{&App{}}}); err != nil {
		panic(err)
	}
}

