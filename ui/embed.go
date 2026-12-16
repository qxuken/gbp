package ui

import (
	"embed"
	"io/fs"
	"os"

	"ganigeorgiev.com/pocketbase/pocketbase/core"
)

var (
	//go:embed all:dist
	assets embed.FS
)

func GetAssetsFileSystem(app core.App) fs.FS {
	l := app.Logger().WithGroup("ui")
	if app.IsDev() {
		l.Debug("ui: using live mode")
		return os.DirFS("ui/dist")
	}
	l.Debug("ui: using embed mode")
	fsys, err := fs.Sub(assets, "dist")
	if err != nil {
		panic(err)
	}
	return fsys
}
