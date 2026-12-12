$ErrorActionPreference = "Stop"
Push-Location $PSScriptRoot
try {
    go run ./cmd/icon
    if ($LASTEXITCODE) { throw "Icon generation failed" }
    go build -trimpath -buildvcs=false -tags "desktop,production" -ldflags "-s -w -H windowsgui" -o AirportRouteAtlas.exe .
    if ($LASTEXITCODE) { throw "Build failed" }
} finally {
    Pop-Location
}
