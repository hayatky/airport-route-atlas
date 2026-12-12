package main

import (
	"bytes"
	"encoding/binary"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"testing"
)

func TestRunway(t *testing.T) {
	b := make([]byte, 248)
	p := func(j int, v uint32) { binary.LittleEndian.PutUint32(b[j:], v) }
	p(0, 0x19920201)
	p(4, 56)
	p(20, 1)
	p(56, 3)
	p(64, 1)
	p(68, 76)
	p(72, 16)
	p(84, 92)
	p(88, 156)
	p(92, 0x113)
	p(94, 156)
	b[98] = 1
	p(104, 402653184)
	p(108, 268435456)
	p(184, 206)
	p(186, 64)
	b[192] = 18
	p(216, math.Float32bits(2500))
	p(220, math.Float32bits(45))
	r := readBGL(bytes.NewReader(b), 0, 0)
	if len(r) != 1 || r[0].Width != 45 || r[0].Length != 2500 {
		t.Fatal(r)
	}
	if len(readBGL(bytes.NewReader(b), 4, 0)) != 0 {
		t.Fatal("wrong coordinates")
	}
	for n := 0; n < len(b); n++ {
		if len(readBGL(bytes.NewReader(b[:n]), 0, 0)) != 0 {
			t.Fatal(n)
		}
	}
	p(186, 0xffffffff)
	if len(readBGL(bytes.NewReader(b), 0, 0)) != 0 {
		t.Fatal("bad record")
	}
}
func TestPortable(t *testing.T) {
	for _, dir := range []string{"Microsoft Flight Simulator 2024", "Packages/Microsoft.Limitless_8wekyb3d8bbwe/LocalCache"} {
		d := t.TempDir()
		p := filepath.Join(d, dir)
		root := filepath.Join(d, "別のフォルダ", "Packages")
		os.MkdirAll(p, 0755)
		pkg := filepath.Join(root, "Community", "airport-egll")
		os.MkdirAll(pkg, 0755)
		os.WriteFile(filepath.Join(pkg, "manifest.json"), []byte(`{"content_type":"SCENERY"}`), 0644)
		os.WriteFile(filepath.Join(p, "UserCfg.opt"), []byte(fmt.Sprintf("InstalledPackagesPath \"%s\"", root)), 0644)
		for _, k := range []string{"USERPROFILE", "APPDATA", "LOCALAPPDATA", "ProgramData"} {
			t.Setenv(k, d)
		}
		r, e := new(App).Scan()
		if e != nil || r.Root != root || len(r.Items) != 1 || len(r.Strips) != 0 {
			t.Fatal(e, r.Root, len(r.Items), len(r.Strips))
		}
	}
}
