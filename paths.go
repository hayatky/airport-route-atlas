package main

import (
	"errors"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

func discover() (string, string, []string, error) {
	h, _ := os.UserHomeDir()
	locals := []string{os.Getenv("LOCALAPPDATA"), filepath.Join(h, "AppData/Local")}
	dirs := []string{}
	for _, d := range []string{os.Getenv("APPDATA"), filepath.Join(h, "AppData/Roaming")} {
		if d != "" {
			dirs = append(dirs, filepath.Join(d, "Microsoft Flight Simulator 2024"))
		}
	}
	for _, d := range locals {
		if d != "" {
			dirs = append(dirs, filepath.Join(d, "Packages/Microsoft.Limitless_8wekyb3d8bbwe/LocalCache"))
		}
	}
	var vaults []string
	exe, _ := os.Executable()
	conf, _ := os.ReadFile(filepath.Join(filepath.Dir(exe), "AtlasPaths.txt"))
	for _, line := range strings.Split(strings.TrimPrefix(string(conf), "\ufeff"), "\n") {
		k, v, _ := strings.Cut(strings.TrimSpace(line), "=")
		v = strings.Trim(strings.TrimSpace(v), "\"")
		if !filepath.IsAbs(v) {
			continue
		}
		switch k {
		case "Config":
			dirs = []string{v}
		case "Vault":
			vaults = append(vaults, v)
		}
	}
	sort.SliceStable(dirs, func(i, j int) bool {
		a, _ := os.Stat(filepath.Join(dirs[i], "UserCfg.opt"))
		b, _ := os.Stat(filepath.Join(dirs[j], "UserCfg.opt"))
		return a != nil && (b == nil || a.ModTime().After(b.ModTime()))
	})
	for _, p := range dirs {
		b, _ := os.ReadFile(filepath.Join(p, "UserCfg.opt"))
		m := rootRE.FindSubmatch(b)
		if m == nil {
			continue
		}
		root := filepath.Clean(string(m[1]))
		if !filepath.IsAbs(root) {
			continue
		}
		if st, e := os.Stat(root); e != nil || !st.IsDir() {
			continue
		}
		if len(vaults) == 0 {
			parent := filepath.Dir(root)
			for _, base := range []string{parent, filepath.Dir(parent)} {
				for _, n := range []string{"MSFS2024 Addons", "MSFS Addons"} {
					vaults = append(vaults, filepath.Join(base, n, "Scenery"))
				}
			}
		}
		return p, root, vaults, nil
	}
	return "", "", nil, errors.New("MSFS 2024 の UserCfg.opt または Packages が見つかりません。EXE と同じ場所の AtlasPaths.txt に Config=設定フォルダの絶対パス を指定できます。")
}
