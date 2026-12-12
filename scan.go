package main

import (
	"bufio"
	"bytes"
	"compress/gzip"
	_ "embed"
	"encoding/json"
	"encoding/xml"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"syscall"
)

//go:embed db.gz
var data []byte
var db = map[string][]string{}

func init() {
	z, _ := gzip.NewReader(bytes.NewReader(data))
	defer z.Close()
	s := bufio.NewScanner(z)
	for s.Scan() {
		v := strings.Split(s.Text(), "\t")
		if len(v) == 10 {
			db[v[0]] = v[1:]
		}
	}
	for k, v := range map[string]string{"EG78": "GB-OUK", "RJX8": "JP-0461", "WX53": "ID-0038", "AYLK": "AYKO", "JP0052": "JP-0052", "LJZA": "SI-0024", "NZQE": "NZ-0018", "RJX7": "JP-3600", "VHHX": "HK-0099", "EGZM": "GB-0009"} {
		db[k] = db[v]
	}
	for k, v := range map[string]string{"FXME": "Matekane|-29.929|27.84845|LS||| |0|AF", "AT07": "Davis Plateau Skiway|-68.47|78.791|AQ||||0|AN", "KCGX": "Meigs Field|41.86|-87.6086|US||closed|Chicago|0|NA", "T004": "Quintin Lodge|-44.7912|167.7526|NZ||||0|OC", "PTMO": "Mokil|6.6791|159.7608|FM||||0|OC", "PTPI": "Pingelap|6.2113|160.7045|FM||||0|OC", "PTNG": "Sapwuahfik|5.7837|157.1671|FM||||0|OC"} {
		db[k] = strings.Split(v, "|")
	}
}

type App struct {
	mu      sync.Mutex
	allowed map[string][2]string
}
type Item struct {
	ID, Name, Title, Author, Version, Path, Source, Status, Code, Reason, Group, XML, Toggle string
	Geo                                                                                      []string
}
type Report struct {
	Strips   map[string][]Strip
	Root     string
	Items    []Item
	Warnings []string
	Total    int
}
type manifest struct {
	Title, Creator string
	Kind           string `json:"content_type"`
	Version        string `json:"package_version"`
}

var tokens = regexp.MustCompile("[A-Z0-9]+")
var airport = regexp.MustCompile("(?:^|-)airport-([a-z0-9]+)")
var skip = regexp.MustCompile("^(?:fs-base-|asobo-|microsoft-|workingtitle-|climax-)|aircraft|livery|simattachment|aerocaches|navigraph|_cvt_|-modellib-|airrace|lasvegas-city|airport-graphics|^inchinnan|^renfrew-|^neofly-|assetpack|airportobjects")
var fixes = regexp.MustCompile("jetways|fleslandfix|lighting|parking|interior-optional|extras|ortho|haneda-fix|noplanes")
var known = map[string]string{"aerosoft-paderborn": "EDLP", "microsoft-eddk-cologne-bonn": "EDDK", "drzewieckidesign-rjaatokyonarita": "RJAA", "flytampa-lasvegas-airport": "KLAS", "lvfr-barcelona": "LEBL", "flytampa-copenhagen": "EKCH", "flytampa-amsterdam": "EHAM", "gatwick": "EGKK", "bologna-marconi": "LIPE", "ezro-innsbruck": "LOWI", "h044_naha": "ROAH", "h133_hirosima_hongo": "RJOA", "h177_matumoto": "RJAF", "h255_matuyama": "RJOM", "h281_toyama": "RJNT", "kado_takamatu": "RJOT", "nagoya chubu centrair 2.1 - franzlhuber": "RJGG", "lgskv1": "LGSK", "cmdesign-epgdortho": "EPGD"}

func identify(n string, m manifest, path string) (string, string) {
	if m.Kind == "AIRCRAFT" || m.Kind == "MISC" || strings.Contains(n, "soundset") {
		return "", "対象外"
	}
	if c := known[n]; c != "" {
		return c, "名称対応表"
	}
	if strings.Contains(n, "-modellib-") {
		return "", "対象外"
	}
	if a := airport.FindStringSubmatch(n); a != nil && len(a[1]) >= 3 && len(a[1]) <= 6 && a[1] != "nogsx" {
		return strings.ToUpper(a[1]), "airport 識別子"
	}
	if skip.MatchString(n) {
		return "", "対象外"
	}
	for i, x := range []string{n, m.Title} {
		for _, c := range tokens.FindAllString(strings.ToUpper(x), -1) {
			if len(c) == 4 && db[c] != nil && !strings.Contains(" KADO SIMO KAZE FSSA FLYT ORBX GAYA BASE TEST CITY ", " "+c+" ") {
				return c, []string{"フォルダ名", "タイトル"}[i]
			}
		}
	}
	if (m.Kind == "SCENERY" && path != "") || m.Kind == "AIRPORT" || strings.Contains(n, "airport") {
		b, _ := os.ReadFile(filepath.Join(path, "layout.json"))
		var l struct{ Content []struct{ Path string } }
		json.Unmarshal(b, &l)
		codes := map[string]bool{}
		for _, f := range l.Content {
			if strings.HasSuffix(strings.ToLower(f.Path), ".bgl") {
				for _, c := range tokens.FindAllString(strings.ToUpper(f.Path), -1) {
					if len(c) == 4 && db[c] != nil {
						codes[c] = true
					}
				}
			}
		}
		if len(codes) == 1 {
			for c := range codes {
				return c, "BGL 名・要確認"
			}
		}
		return "", "空港コード未確定"
	}
	return "", "対象外"
}
func group(n, c, src string) string {
	if fixes.MatchString(n) {
		return "部分改修"
	}
	if strings.HasPrefix(src, "Community") || src == "保管庫" {
		return "外部"
	}
	if strings.HasPrefix(n, "asobo-") || strings.HasPrefix(n, "microsoft-") {
		if strings.Contains(" EHAM HECA FACT KORD LEMD ", " "+c+" ") {
			return "Deluxe"
		}
		if strings.Contains(" EDDF EGLL KDEN KSFO OMDB ", " "+c+" ") {
			return "Premium Deluxe"
		}
		if strings.HasPrefix(n, "microsoft-") {
			return "公式追加"
		}
		return "公式標準等"
	}
	return "ストア等"
}

var rootRE = regexp.MustCompile(`(?m)^\s*InstalledPackagesPath\s+"([^"]+)"`)

func (a *App) Scan() (Report, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	p, root, vaults, e := discover()
	if e != nil {
		return Report{}, e
	}
	r, e := a.scan(p, root, vaults)
	if e == nil {
		collectRunways(&r)
	}
	return r, e
}
func (a *App) scan(p, root string, vaults []string) (Report, error) {
	r := Report{Root: root, Items: []Item{}, Warnings: []string{}}
	warn := func(s string) { r.Warnings = append(r.Warnings, s) }
	if _, err := os.ReadDir(root); err != nil {
		return r, err
	}
	a.allowed = map[string][2]string{}
	states := map[string]string{}
	seen := map[string]bool{}
	used := map[string]bool{}
	var doc struct {
		Pkg []struct {
			Name   string `xml:"name,attr"`
			Active string `xml:"active,attr"`
		} `xml:"Package"`
	}
	b, _ := os.ReadFile(filepath.Join(p, "Content.xml"))
	if xml.Unmarshal(b, &doc) != nil {
		warn("Content.xml を読めません。無効状態の判定は不完全です")
	}
	for _, x := range doc.Pkg {
		states[strings.ToLower(x.Name)] = x.Active
	}
	add := func(name, path, src, key, status string) {
		n := strings.ToLower(name)
		if strings.Contains(n, "-modellib-") {
			return
		}
		if used[key] {
			return
		}
		used[key] = true
		r.Total++
		var m manifest
		valid := false
		if path != "" && src != "配信" {
			b, e := os.ReadFile(filepath.Join(path, "manifest.json"))
			valid = e == nil && json.Unmarshal(bytes.TrimPrefix(b, []byte{239, 187, 191}), &m) == nil
			if !valid && !strings.HasSuffix(n, "_cvt_") {
				status = "要確認"
				warn("manifest 読取不可  " + path)
			}
		}
		c, why := identify(n, m, path)
		state := states[key]
		if strings.HasPrefix(src, "Community") {
			state = states[n]
		}
		if strings.Contains(state, "Disabled") {
			status = "無効"
		}
		if why == "対象外" && status != "要確認" {
			return
		}
		if db[c] == nil || strings.Contains(why, "要確認") {
			if status == "導入" {
				status = "要確認"
			}
		}
		if src != "履歴" && status != "要確認" {
			seen[n] = true
		}
		it := Item{ID: key, Name: name, Title: m.Title, Author: m.Creator, Version: m.Version, Source: src, Path: path, XML: state, Code: c, Reason: why, Group: group(n, c, src), Status: status, Geo: db[c]}
		if strings.HasPrefix(src, "Community") && valid && c != "" && m.Kind != "AIRCRAFT" && !strings.Contains(state, "Disabled") {
			on := filepath.Join(root, src, name)
			off := filepath.Join(filepath.Dir(root), "AirfieldAtlas-Off", src, name)
			if status == "退避" {
				on, off = off, on
				it.Toggle = "ON"
			} else {
				it.Toggle = "OFF"
			}
			a.allowed[key] = [2]string{on, off}
		}
		r.Items = append(r.Items, it)
	}
	dirs := func(dir string) []os.DirEntry {
		f, e := os.ReadDir(dir)
		if e != nil && !os.IsNotExist(e) {
			warn(e.Error())
		}
		return f
	}
	for _, src := range []string{"Community", "Community2024"} {
		for i, dir := range []string{filepath.Join(root, src), filepath.Join(filepath.Dir(root), "AirfieldAtlas-Off", src)} {
			for _, f := range dirs(dir) {
				if f.IsDir() || f.Type()&(os.ModeSymlink|os.ModeIrregular) != 0 {
					add(f.Name(), filepath.Join(dir, f.Name()), src, fmt.Sprint(src, i, "/", f.Name()), []string{"導入", "退避"}[i])
				}
			}
		}
	}
	for _, v := range []string{"2024", "2020"} {
		dir := filepath.Join(root, "Official"+v)
		for _, sub := range append([]string{""}, "Steam", "OneStore") {
			base := filepath.Join(dir, sub)
			for _, f := range dirs(base) {
				if strings.HasPrefix(f.Name(), ".") || !f.IsDir() || f.Name() == "Steam" || f.Name() == "OneStore" {
					continue
				}
				add(f.Name(), filepath.Join(base, f.Name()), "Official"+v, "fs"+v[2:]+"-"+strings.ToLower(f.Name()), "導入")
			}
		}
	}
	strip := func(k string) string { return strings.TrimPrefix(strings.TrimPrefix(k, "fs24-"), "fs20-") }
	for _, f := range dirs(filepath.Join(root, "StreamedPackages")) {
		if f.IsDir() {
			k := strings.ToLower(f.Name())
			add(strip(k), filepath.Join(root, "StreamedPackages", f.Name()), "配信", k, "配信候補")
		}
	}
	for k := range states {
		add(strip(k), "", "Content.xml", k, "登録のみ")
	}
	for _, dir := range vaults {
		if _, e := os.Stat(dir); os.IsNotExist(e) {
			continue
		}
		filepath.WalkDir(dir, func(path string, f os.DirEntry, e error) error {
			if e != nil {
				warn(e.Error())
				return nil
			}
			if !f.IsDir() {
				return nil
			}
			if _, e := os.Stat(filepath.Join(path, "manifest.json")); e == nil {
				n := strings.ToLower(f.Name())
				if !seen[n] {
					add(f.Name(), path, "保管庫", path, "未接続")
				}
				return filepath.SkipDir
			}
			return nil
		})
	}
	for _, f := range dirs(filepath.Join(p, "SceneryIndexes")) {
		n := strings.ToLower(strings.TrimSuffix(f.Name(), ".dat"))
		if !seen[n] && !used["fs24-"+n] && !used["fs20-"+n] && strings.HasSuffix(f.Name(), ".dat") {
			add(n, "", "履歴", "index/"+n, "履歴のみ")
		}
	}
	sort.Slice(r.Items, func(i, j int) bool { return r.Items[i].ID < r.Items[j].ID })
	return r, nil
}
func move(pair [2]string) error {
	if _, e := os.Lstat(pair[1]); !os.IsNotExist(e) {
		return errors.New("移動先が存在するか確認できません。上書きはしません")
	}
	if e := os.MkdirAll(filepath.Dir(pair[1]), 0755); e != nil {
		return e
	}
	from, e := syscall.UTF16PtrFromString(pair[0])
	if e != nil {
		return e
	}
	to, e := syscall.UTF16PtrFromString(pair[1])
	if e != nil {
		return e
	}
	return syscall.MoveFile(from, to)
}
func (a *App) Toggle(id string) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	pair, ok := a.allowed[id]
	if !ok {
		return errors.New("再スキャンしてください")
	}
	cmd := exec.Command(filepath.Join(os.Getenv("SystemRoot"), "System32/tasklist.exe"), "/FO", "CSV", "/NH")
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	out, e := cmd.Output()
	if e != nil || len(out) == 0 || strings.Contains(strings.ToLower(string(out)), "flightsimulator") {
		return errors.New("MSFS が終了していることを確認できません")
	}
	if e := move(pair); e != nil {
		return e
	}
	delete(a.allowed, id)
	return nil
}
