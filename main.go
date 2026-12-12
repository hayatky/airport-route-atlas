package main

import (
	"embed"
	"github.com/wailsapp/wails/v3/pkg/application"
	"log"
)

//go:embed all:frontend/dist
var ui embed.FS

func main() {
	app := application.New(application.Options{
		Name:        "Airport Route Atlas",
		Description: "Offline airport scenery explorer for MSFS 2024",
		Services:    []application.Service{application.NewService(&App{})},
		Assets:      application.AssetOptions{Handler: application.AssetFileServerFS(ui)},
	})
	app.Window.NewWithOptions(application.WebviewWindowOptions{
		Title: "Airport Route Atlas", Width: 1440, Height: 910, MinWidth: 1050, MinHeight: 690, URL: "/",
	})
	if err := app.Run(); err != nil {
		log.Fatal(err)
	}
}
