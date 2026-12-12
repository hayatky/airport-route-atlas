<p align="center"><img src="docs/icon.png" width="88" alt="Airport Route Atlas icon"></p>

# Airport Route Atlas

Choose your next **Microsoft Flight Simulator 2024** flight from the airport scenery you already have. Explore an offline map, compare runway dimensions, and find a route that fits the time you have available.

**[Download for Windows x64](https://github.com/hayatky/airport-route-atlas/releases/latest)** · [日本語ガイド](#日本語ガイド) · [MIT license](LICENSE)

![Airport Route Atlas showing an offline world map and the medium runway filter in light mode](docs/world.png)

The screenshots use a fictional package library and illustrative runway data. The app reads your own files when you start it.

## New in 1.1

The desktop interface now uses Vue 3, TypeScript and shadcn-vue. Switch language without reloading the map, press **Ctrl+K** to search your library, or inspect the scan report without losing your current route. The Go scanner and parked packages remain compatible with 1.0. Check your language, theme and runway preferences after upgrading to Wails 3 as the WebView profile may change. To upgrade, close the old app and extract the new Windows ZIP. No Node.js installation is needed to run the executable.

## Start in three steps

1. Extract the Windows ZIP and run **AirportRouteAtlas.exe**. You need Windows x64, the Microsoft Edge WebView2 Runtime and a local installation of MSFS 2024. The build is unsigned.
2. Open **Airports**. Select **All** to include small fields and airports with missing dimensions. Search by ICAO code, name or scenery developer. **In map view** restricts the list to the visible area.
3. Click an airport and choose **Find flights from here**. Set your block time and aircraft preset. Alternatively, choose **Any departure** and a region to compare airport pairs.

The app starts in English and follows the Windows color scheme. The header lets you switch to Japanese or pin the appearance to Light or Dark. These preferences are saved locally.

## Explore your scenery

Use the map shortcuts to jump to a region. Multiple scenery packages at one airport share a pin. Open the airport to see the package names, versions, paths and runway sources.

| Japan in dark mode | Overlapping scenery at Haneda |
| --- | --- |
| ![Japan with ICAO labels and scenery markers](docs/japan.png) | ![Haneda package details with two sample sources](docs/packages.png) |

## Find a flight for the time you have

For a 90-minute break, try **Medium**, **A320 / B737**, and **90 min**. Pick a departure to compare destinations or leave it open to explore an entire region. The arrow between the airport names reverses the selected route.

![Routes from Tokyo Haneda ranked by difference from the requested block time](docs/routes.png)

![A European city pair selected without a fixed departure](docs/europe.png)

The app ranks up to 40 pairs by absolute difference from the requested block time. It multiplies great-circle distance by 1.08, divides by cruise speed, then adds a time allowance for taxi, climb and descent. You can adjust these inputs. Flights under 10 NM are excluded. Wind, airways, traffic and fuel range are outside the estimate.

## Runway filters

One runway must meet **both** limits, rounded to the nearest metre. Size filters apply at both ends of the route.

| Preset | Minimum length | Minimum width |
| --- | ---: | ---: |
| Small · regional jets | 1,500 m | 30 m |
| Medium · A320 / B737 | 2,000 m | 30 m |
| Large · wide-body jets | 2,600 m | 40 m |

Select **Edit filters** to change the limits. The scanner reads supported BGL airport records near the airport position. If no matching runways are found, it can fill gaps from locally installed Fenix or PMDG navigation databases. Choose **BGL only** to disable those results. The scan report lists airports with missing dimensions.

| Edit the limits | Inspect scan coverage |
| --- | --- |
| ![Runway thresholds and data source selector](docs/filters.png) | ![Scan report with package counts and runway sources](docs/report.png) |

**For flight simulation only.** These presets are search filters. They do not establish aircraft suitability. Surface, declared distances, obstacles, weight, weather, parking and operational restrictions are not evaluated. Multiple installed packages may contribute different runway records. The simulator may load a different version.

## What the scanner can see

- Steam and Microsoft Store layouts are detected from UserCfg.opt. The scanner checks Community, Community2024, Official2020, Official2024, StreamedPackages, Content.xml and SceneryIndexes. It also checks nearby MSFS Addons and MSFS2024 Addons scenery libraries.
- Installed means a readable local manifest with no explicit disable flag. The app separates cached, registered, historical, unlinked and disabled entries. Use **Scan report** to inspect unresolved locations.
- Source labels are estimates based on names and identifiers. Official updates include World Update packages. The scanner cannot verify purchase history, ownership, scenery priority or actual rendering. Encrypted archives, custom names and multi-airport packages can produce omissions.
- The map and airport coordinates are bundled. No account or online map service is required. No commercial scenery or navigation databases are distributed.

### Optional path overrides

Create a UTF-8 file named **AtlasPaths.txt** beside the executable. Config points to the directory containing UserCfg.opt. Each Vault line adds a scenery library. Omit unused lines.

~~~ini
Config=E:\Simulator\LocalCache
Vault=E:\Addons\Scenery
~~~

### Turning Community scenery off and on

Close MSFS and any add-on managers. In the airport details, check the path and choose **OFF** to move the entire eligible package into **AirfieldAtlas-Off** beside the Packages folder. This folder keeps its original name for compatibility. A junction moves as a link. To restore it, select **All** sizes, filter by **Parked**, and choose **ON**. Existing destinations are never overwritten. Keep the parked folder until you restore its contents. External managers may recreate links.

Use **My Library** in MSFS for official and Marketplace packages, then click **Rescan**.

## 日本語ガイド

配布ZIPを展開して **AirportRouteAtlas.exe** を起動し、右上の **English** から **日本語** を選びます。テーマは初期状態でWindowsの設定に連動します。

![日本語表示で日本の空港を探す画面](docs/japanese.png)

- **空港を探す** で機体サイズを選びます。滑走路寸法が不明な空港も表示するには「すべて」を選択します。
- **おすすめ経路** で出発空港と希望時間を指定します。出発空港を「指定なし」にすると、指定した地域内で候補を比較できます。
- **条件設定** で滑走路の長さ・幅や取得元を変更できます。サイズは検索の目安で、実際の離着陸可否を保証しません。
- **OFF** は対象パッケージを退避します。MSFSと外部管理ソフトを終了してから操作してください。戻す場合は「すべて」→「退避」→「ON」を選びます。公式・ストア版の切り替えにはゲーム内のマイライブラリを使います。

## Build on Windows

Use Go 1.27.4, Node.js 24 with npm, and PowerShell on Windows x64. Install dependencies and compile the frontend before running Go tests because Wails embeds frontend/dist.

~~~powershell
.\build.ps1
go test ./...
~~~

The script runs npm ci, the route and filter tests, vue-tsc and Vite. It generates the Windows icon resource from docs/icon.png and builds AirportRouteAtlas.exe with Wails v3.1.0. The vector artwork is in frontend/public/icon.svg.

The Vue components use Pinia for shared filters and route state, Vue I18n for English and Japanese, and Tailwind CSS with [shadcn-vue](https://www.shadcn-vue.com/) and Lucide for controls. Leaflet draws the bundled map. To run the UI tests alone, use npm test in frontend after npm ci. The live scanner requires the desktop host.

## Credits and licensing

Original code and icon © 2026 hayatky, released under the [MIT License](LICENSE). Third-party terms remain in effect. See [third-party notices](THIRD_PARTY.txt) and the [Leaflet license](ui/Leaflet-LICENSE.txt).

Airport coordinates come from [OurAirports](https://ourairports.com/data/), with supplemental locations listed in [data notes](DATA.md). Country outlines come from [Natural Earth](https://www.naturalearthdata.com/). The map uses [Leaflet](https://leafletjs.com/) and the desktop shell uses [Wails](https://wails.io/). This project is independent of Microsoft, Asobo and add-on publishers.

