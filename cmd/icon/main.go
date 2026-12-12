package main

import (
	"github.com/tc-hib/winres"
	"image/png"
	"os"
)

func check(e error) {
	if e != nil {
		panic(e)
	}
}
func main() {
	src, e := os.Open("docs/icon.png")
	check(e)
	defer src.Close()
	img, e := png.Decode(src)
	check(e)
	icon, e := winres.NewIconFromResizedImage(img, []int{256, 128, 64, 48, 40, 32, 24, 20, 16})
	check(e)
	var rs winres.ResourceSet
	check(rs.SetIcon(winres.ID(3), icon))
	f, e := os.Create("atlas_windows_amd64.syso")
	check(e)
	check(rs.WriteObject(f, winres.ArchAMD64))
	check(f.Close())
}

