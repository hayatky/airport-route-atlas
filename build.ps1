$ErrorActionPreference = "Stop"
Push-Location $PSScriptRoot
try {
    if (!$env:RAYON_NUM_THREADS) { $env:RAYON_NUM_THREADS = "4" }
    npm --prefix frontend ci
    if ($LASTEXITCODE) { throw "Frontend install failed" }
    npm --prefix frontend test
    if ($LASTEXITCODE) { throw "Frontend tests failed" }
    npm --prefix frontend run build
    if ($LASTEXITCODE) { throw "Frontend build failed" }
    go run ./cmd/icon
    if ($LASTEXITCODE) { throw "Icon generation failed" }
    go build -trimpath -buildvcs=false -tags "production" -ldflags "-s -w -H windowsgui" -o AirportRouteAtlas.exe .
    if ($LASTEXITCODE) { throw "Build failed" }
} finally {
    Pop-Location
}

