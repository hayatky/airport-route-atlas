package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

func TestMove(t *testing.T) {
	d := t.TempDir()
	p := filepath.Join(d, "Community", "airport-rjtt")
	q := filepath.Join(d, "off", "airport-rjtt")
	os.MkdirAll(p, 0755)
	os.WriteFile(filepath.Join(p, "test"), []byte("ok"), 0644)
	if e := move([2]string{p, q}); e != nil {
		t.Fatal(e)
	}
	os.Mkdir(p, 0755)
	if move([2]string{q, p}) == nil {
		t.Fatal("overwrite")
	}
	os.Remove(p)
	if e := move([2]string{q, p}); e != nil {
		t.Fatal(e)
	}
	b, _ := os.ReadFile(filepath.Join(p, "test"))
	if string(b) != "ok" {
		t.Fatal()
	}
	if new(App).Toggle("../") == nil {
		t.Fatal()
	}
}
func TestScan(t *testing.T) {
	d := t.TempDir()
	os.WriteFile(filepath.Join(d, "Content.xml"), []byte(`<Packages><Package name="fs24-asobo-airport-egll" active="UserDisabled"/></Packages>`), 0644)
	for _, s := range []string{"Community/gatwick", "Community2024/airport-rjtt", "Official2024/Steam/asobo-airport-egll", "StreamedPackages/fs24-asobo-airport-egll", "Community/aircraft-rjtt"} {
		p := filepath.Join(d, s)
		os.MkdirAll(p, 0755)
		kind := "SCENERY"
		if strings.Contains(s, "aircraft") {
			kind = "AIRCRAFT"
		}
		os.WriteFile(filepath.Join(p, "manifest.json"), []byte(`{"content_type":"`+kind+`"}`), 0644)
	}
	a := new(App)
	r, e := a.scan(d, d, nil)
	if e != nil || len(r.Items) != 3 || len(a.allowed) != 2 {
		t.Fatal(r, e)
	}
	for _, i := range r.Items {
		if i.Geo == nil || i.Code == "EGLL" && i.Status != "無効" {
			t.Fatal(i)
		}
	}
}
func TestJunction(t *testing.T) {
	d := t.TempDir()
	root := filepath.Join(d, "Packages")
	real := filepath.Join(d, "Library")
	link := filepath.Join(root, "Community", "airport-rjtt")
	os.MkdirAll(filepath.Dir(link), 0755)
	os.MkdirAll(real, 0755)
	os.WriteFile(filepath.Join(real, "manifest.json"), []byte(`{"content_type":"SCENERY"}`), 0644)
	cmd := exec.Command("powershell.exe", "-NoProfile", "-NonInteractive", "-Command", "New-Item -ItemType Junction -Path $env:TESTLINK -Target $env:TESTREAL")
	cmd.Env = append(os.Environ(), "TESTLINK="+link, "TESTREAL="+real)
	if b, e := cmd.CombinedOutput(); e != nil {
		t.Fatal(string(b), e)
	}
	a := new(App)
	for j, state := range []string{"OFF", "ON", "OFF"} {
		r, e := a.scan(d, root, nil)
		if e != nil || len(r.Items) != 1 || r.Items[0].Toggle != state {
			t.Fatal(r, e)
		}
		if _, e = os.Stat(filepath.Join(real, "manifest.json")); e != nil {
			t.Fatal(e)
		}
		if state == "OFF" && r.Items[0].Status != "導入" {
			t.Fatal(r)
		}
		if state == "ON" && r.Items[0].Status != "退避" {
			t.Fatal(r)
		}
		if j == 2 {
			break
		}
		if e = move(a.allowed[r.Items[0].ID]); e != nil {
			t.Fatal(e)
		}
	}
}
