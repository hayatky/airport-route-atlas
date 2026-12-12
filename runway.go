package main

import (
	"encoding/binary"
	"io"
	"math"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"unsafe"
)

type Strip struct {
	Length, Width int
	Source, File  string
}

var u32 = binary.LittleEndian.Uint32
var u16 = binary.LittleEndian.Uint16

func nearby(x, y, lat, lon float64) bool {
	return math.Hypot((x-lon)*math.Cos(lat*math.Pi/180), y-lat) < 0.085
}
func airportRecords(b []byte, lat, lon float64) (res []Strip) {
	for len(b) >= 6 {
		size := int(u32(b[2:]))
		header := 0
		switch u16(b) {
		case 0x56:
			header = 68
		case 0x113:
			header = 92
		default:
			return
		}
		if size < header || size > len(b) {
			return
		}
		rec := b[:size]
		b = b[size:]
		if rec[6] == 0 || !nearby(float64(u32(rec[12:]))*360/805306368-180, 90-float64(u32(rec[16:]))*180/536870912, lat, lon) {
			continue
		}
		var rows []Strip
		for s := rec[header:]; len(s) >= 6; {
			n := int(u32(s[2:]))
			if n < 6 || n > len(s) {
				break
			}
			if u16(s) == 206 && n >= 48 {
				length := float64(math.Float32frombits(u32(s[32:])))
				width := float64(math.Float32frombits(u32(s[36:])))
				if length >= 30 && length <= 9000 && width >= 2 && width <= 300 && s[8] >= 1 && s[8] <= 36 {
					rows = append(rows, Strip{Length: int(math.Round(length)), Width: int(math.Round(width)), Source: "BGL"})
				}
			}
			s = s[n:]
		}
		if len(rows) == int(rec[6]) {
			res = append(res, rows...)
		}
	}
	return
}
func readBGL(f io.ReaderAt, lat, lon float64) (out []Strip) {
	read := func(off, n int) []byte {
		b := make([]byte, n)
		if _, e := f.ReadAt(b, int64(off)); e != nil {
			return nil
		}
		return b
	}
	h := read(0, 56)
	if h == nil || u32(h) != 0x19920201 || u32(h[4:]) != 56 || u32(h[20:]) > 512 {
		return
	}
	table := read(56, 20*int(u32(h[20:])))
	budget := 32 << 20
	for len(table) >= 20 {
		s := table[:20]
		table = table[20:]
		if u32(s) != 3 || u32(s[8:]) > 2048 || u32(s[16:]) != 16*u32(s[8:]) {
			continue
		}
		sub := read(int(u32(s[12:])), int(u32(s[16:])))
		for len(sub) >= 16 {
			n := int(u32(sub[12:]))
			budget -= n
			if budget < 0 {
				return
			}
			out = append(out, airportRecords(read(int(u32(sub[8:])), n), lat, lon)...)
			sub = sub[16:]
		}
	}
	return
}
func scanBGL(i Item) []Strip {
	lat, _ := strconv.ParseFloat(i.Geo[1], 64)
	lon, _ := strconv.ParseFloat(i.Geo[2], 64)
	var result []Strip
	base := filepath.Join(i.Path, "scenery")
	filepath.WalkDir(base, func(path string, d os.DirEntry, e error) error {
		if e != nil || d.IsDir() || !strings.EqualFold(filepath.Ext(path), ".bgl") {
			return nil
		}
		f, err := os.Open(path)
		if err != nil {
			return nil
		}
		defer f.Close()
		for _, r := range readBGL(f, lat, lon) {
			r.File = path
			result = append(result, r)
		}
		return nil
	})
	return result
}

// Windows built-in SQLite. Only use the read-only open flag and fixed SELECTs.
func readNav(file, table, source string, wanted map[string][]string) (rows map[string][]Strip) {
	rows = map[string][]Strip{}
	if _, e := os.Stat(file); e != nil {
		return
	}
	dll := syscall.NewLazyDLL(filepath.Join(os.Getenv("SystemRoot"), "System32", "winsqlite3.dll"))
	if dll.Load() != nil {
		return
	}
	open, closeDB, prepare, step, finish, col := dll.NewProc("sqlite3_open_v2"), dll.NewProc("sqlite3_close"), dll.NewProc("sqlite3_prepare_v2"), dll.NewProc("sqlite3_step"), dll.NewProc("sqlite3_finalize"), dll.NewProc("sqlite3_column_int")
	for _, p := range []*syscall.LazyProc{open, closeDB, prepare, step, finish, col} {
		if p.Find() != nil {
			return
		}
	}
	var handle, stmt uintptr
	path, e := syscall.BytePtrFromString(file)
	if e != nil {
		return
	}
	rc, _, _ := open.Call(uintptr(unsafe.Pointer(path)), uintptr(unsafe.Pointer(&handle)), 1, 0)
	if handle != 0 {
		defer closeDB.Call(handle)
	}
	if rc != 0 {
		return
	}
	// Request integer values only, including a packed ASCII identifier.
	q := "SELECT unicode(substr(airport_identifier,1,1))*16777216+unicode(substr(airport_identifier,2,1))*65536+unicode(substr(airport_identifier,3,1))*256+unicode(substr(airport_identifier,4,1)),round(runway_length*0.3048),round(runway_width*0.3048),round(runway_latitude*100000),round(runway_longitude*100000) FROM " + table + " WHERE length(airport_identifier)=4"
	sql, _ := syscall.BytePtrFromString(q)
	rc, _, _ = prepare.Call(handle, uintptr(unsafe.Pointer(sql)), uintptr(len(q)), uintptr(unsafe.Pointer(&stmt)), 0)
	if rc != 0 || stmt == 0 {
		return
	}
	defer finish.Call(stmt)
	num := func(i uintptr) int { v, _, _ := col.Call(stmt, i); return int(int32(v)) }
	for {
		rc, _, _ = step.Call(stmt)
		if rc == 101 {
			break
		}
		if rc != 100 {
			return nil
		}
		k := num(0)
		c := string([]byte{byte(k >> 24), byte(k >> 16), byte(k >> 8), byte(k)})
		g := wanted[c]
		if len(g) < 3 {
			continue
		}
		lat, _ := strconv.ParseFloat(g[1], 64)
		lon, _ := strconv.ParseFloat(g[2], 64)
		l, w := num(1), num(2)
		if l > 30 && l <= 9000 && w >= 2 && w <= 300 && nearby(float64(num(4))/1e5, float64(num(3))/1e5, lat, lon) {
			rows[c] = append(rows[c], Strip{l, w, source, file})
		}
	}
	return
}
func collectRunways(r *Report) {
	r.Strips = map[string][]Strip{}
	wanted := map[string][]string{}
	for _, i := range r.Items {
		if i.Status != "導入" || i.Group == "部分改修" || len(i.Geo) < 3 {
			continue
		}
		wanted[i.Code] = i.Geo
		for _, v := range scanBGL(i) {
			r.Strips[i.Code] = append(r.Strips[i.Code], v)
		}
	}
	for k := range r.Strips {
		delete(wanted, k)
	}
	supplement := func(f, t, s string) {
		if len(wanted) == 0 {
			return
		}
		for c, v := range readNav(f, t, s, wanted) {
			r.Strips[c] = v
			delete(wanted, c)
		}
	}
	if d := os.Getenv("ProgramData"); d != "" {
		supplement(filepath.Join(d, "Fenix/NavdataDFD/navdata-active.db3"), "tbl_pg_runways", "Fenix")
	}
	for _, src := range []string{"Community", "Community2024"} {
		pattern := filepath.Join(r.Root, src, "pmdg-aircraft-*", "Config*", "NavData", "Navdata_PMDG.s3db")
		files, _ := filepath.Glob(pattern)
		for _, f := range files {
			supplement(f, "tbl_runways", "PMDG")
		}
	}
}
