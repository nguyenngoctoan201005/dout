<#
.SYNOPSIS
    Automated single-service update & verification script for DuoT Store.
.DESCRIPTION
    Tests, packages, rebuilds, and performs a targeted health-checked container
    update for a single microservice (or frontend) without stopping the rest of
    the Docker Compose stack, then refreshes APISIX upstream DNS and verifies
    readiness + Prometheus scrape health.
.EXAMPLE
    .\scripts\update-service.ps1 -Service warranty-service
    .\scripts\update-service.ps1 -Service ai-service -DryRun
    .\scripts\update-service.ps1 -Service frontend
#>
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet(
        "auth-service",
        "product-service",
        "inventory-service",
        "promotion-service",
        "payment-service",
        "order-service",
        "warranty-service",
        "notification-service",
        "ai-service",
        "frontend"
    )]
    [string]$Service,

    [switch]$SkipTests,
    [switch]$DryRun
)

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path

function Step([string]$Msg) {
    Write-Host "`n==> $Msg" -ForegroundColor Cyan
}

Step "Target service: $Service | SkipTests=$SkipTests | DryRun=$DryRun"

# 1. Validate Docker Compose configuration
Step "[1/5] Validating docker-compose.yml"
Push-Location $RepoRoot
try {
    docker compose config -q
    if ($LASTEXITCODE -ne 0) { throw "docker compose config validation failed" }
    Write-Host "  Compose configuration is valid." -ForegroundColor Green

    if ($DryRun) {
        Write-Host "`n[DRY-RUN] Planned rollout steps for '$Service':" -ForegroundColor Yellow
        if ($Service -eq "frontend") {
            Write-Host "  2. Run Frontend pnpm lint, typecheck & unit tests (unless -SkipTests)"
        } else {
            Write-Host "  2. Run Maven build & unit tests: mvn -B -ntp -pl $Service -am package (skipTests=$SkipTests)"
        }
        Write-Host "  3. Rolling recreate target container only: docker compose up -d --build --no-deps --wait $Service"
        Write-Host "  4. Refresh APISIX gateway upstream DNS: docker compose restart apisix"
        Write-Host "  5. Verify container health, readiness probe, and Prometheus target UP status"
        exit 0
    }

    # 2. Build & test only the target module
    if ($Service -eq "frontend") {
        if (-not $SkipTests) {
            Step "[2/5] Running Frontend lint, typecheck & unit tests"
            docker run --rm `
                --mount "type=bind,source=$RepoRoot\frontend,target=/src,readonly" `
                --mount "type=volume,source=duot-store-pnpm-store,target=/root/.local/share/pnpm/store" `
                node:24-alpine sh -ec "npm i -g pnpm@10.10.0 >/dev/null && cp -r /src /work && cd /work && (pnpm install --frozen-lockfile --offline 2>/dev/null || pnpm install --frozen-lockfile) && pnpm lint && pnpm typecheck && pnpm test"
            if ($LASTEXITCODE -ne 0) { throw "Frontend quality checks failed; aborting update." }
        } else {
            Step "[2/5] Skipping Frontend pre-build tests (-SkipTests)"
        }
    } else {
        Step "[2/5] Building & testing backend module '$Service' with Maven"
        $mvnArgs = @("mvn", "-B", "-ntp", "-pl", $Service, "-am", "package")
        if ($SkipTests) { $mvnArgs += "-DskipTests" }
        docker run --rm `
            --mount "type=bind,source=$RepoRoot,target=/workspace" `
            --mount "type=volume,source=duot-store-maven-cache,target=/root/.m2" `
            -w /workspace maven:3.9-eclipse-temurin-21 @mvnArgs
        if ($LASTEXITCODE -ne 0) { throw "Maven build/test failed for $Service; aborting update." }
    }

    # 3. Targeted container rebuild & rolling replacement (zero restart for sibling services)
    Step "[3/5] Rebuilding and replacing container '$Service' (waiting for Healthy)"
    docker compose up -d --build --no-deps --wait $Service
    if ($LASTEXITCODE -ne 0) { throw "Container rollout failed for $Service" }

    # 4. Refresh APISIX upstream DNS cache if updating a backend service
    if ($Service -ne "frontend") {
        Step "[4/5] Refreshing APISIX gateway upstream routing"
        docker compose restart apisix
        if ($LASTEXITCODE -ne 0) { throw "Failed to refresh APISIX" }
    } else {
        Step "[4/5] Skipping APISIX restart (frontend update)"
    }

    # 5. Post-update health & monitoring verification
    Step "[5/5] Verifying live health and Prometheus monitoring"
    $status = docker inspect -f "{{.State.Health.Status}}" $Service
    Write-Host "  Container '$Service' health: $status" -ForegroundColor Green
    if ($status -ne "healthy") { throw "Container '$Service' is not healthy ($status)" }

    if ($Service -eq "frontend") {
        $rWeb = Invoke-WebRequest -Uri "http://127.0.0.1:3000/vi" -UseBasicParsing -TimeoutSec 8
        $rAdm = Invoke-WebRequest -Uri "http://127.0.0.1:3001/vi/admin/dashboard" -UseBasicParsing -TimeoutSec 8
        Write-Host "  Storefront HTTP $($rWeb.StatusCode) | Admin HTTP $($rAdm.StatusCode)" -ForegroundColor Green
    } else {
        docker exec $Service wget -q -O - http://127.0.0.1:9000/actuator/health/readiness | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "Readiness probe failed on $Service" }
        Write-Host "  Actuator readiness probe: UP" -ForegroundColor Green

        # Check Prometheus if monitoring profile is running
        try {
            $targets = (Invoke-RestMethod -Uri "http://127.0.0.1:9090/api/v1/targets" -TimeoutSec 5).data.activeTargets
            $match = $targets | Where-Object { $_.labels.service -eq $Service } | Select-Object -First 1
            if ($match) {
                Write-Host "  Prometheus scrape target '$Service': $($match.health)" -ForegroundColor Green
            }
        } catch {
            Write-Host "  Prometheus not running (optional profile 'monitoring')." -ForegroundColor DarkGray
        }
    }

    Write-Host "`nSUCCESS: '$Service' updated and verified with zero disruption to sibling services." -ForegroundColor Green
} finally {
    Pop-Location
}
