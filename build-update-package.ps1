$ErrorActionPreference = "Stop"

$ProjectPath = Split-Path -Parent $MyInvocation.MyCommand.Path
$TempPath = Join-Path $ProjectPath "_deploy_temp"
$Timestamp = Get-Date -Format "yyyyMMdd-HHmm"
$ZipName = "lingxi-update-$Timestamp.zip"
$ZipPath = Join-Path $ProjectPath $ZipName

$ExcludedDirectories = @(
    "node_modules", ".next", ".git", ".playwright-mcp", "storage",
    "coverage", "out", "dist", "build", "_deploy_temp", "_deploy_package",
    ".vscode", ".idea", ".turbo", ".cache", "uploads", "logs", "tmp", "temp"
)
$ExcludedFiles = @(
    ".env", ".env.local", ".env.production", ".env.production.local",
    ".env.development", ".env.development.local", ".env.test", ".env.test.local",
    "tsconfig.tsbuildinfo", "*.zip", "*.rar", "*.7z", "*.log", "*.tmp", "*.temp",
    "*.bak", "*.old", "*.swp", "*.swo", "npm-debug.log*", "yarn-debug.log*",
    "yarn-error.log*", "pnpm-debug.log*"
)

function Assert-CommandSuccess([string]$Name) {
    if ($LASTEXITCODE -ne 0) {
        throw "$Name failed with exit code $LASTEXITCODE. ZIP was not generated."
    }
}

function Invoke-Check([string]$Name, [string]$Command) {
    Write-Host "正在执行 $Name"
    Invoke-Expression $Command
    Assert-CommandSuccess $Name
    Write-Host "$Name 通过"
}

function Test-ForbiddenPath([string]$RelativePath) {
    $normalized = $RelativePath.Replace("\", "/")
    if ($normalized -match '(^|/)(node_modules|\.next|\.git|\.playwright-mcp|coverage|out|dist|build|_deploy_temp|_deploy_package|\.vscode|\.idea|\.turbo|\.cache)(/|$)') { return $true }
    if ($normalized -match '^(storage|uploads|logs|tmp|temp)(/|$)') { return $true }
    if ($normalized -match '(^|/)(\.env|\.env\.local|\.env\.production|\.env\.production\.local|\.env\.development|\.env\.development\.local|\.env\.test|\.env\.test\.local|tsconfig\.tsbuildinfo)$') { return $true }
    if ($normalized -match '\.(zip|rar|7z|log|tmp|temp|bak|old|swp|swo)$') { return $true }
    return $false
}

try {
    if (-not (Test-Path (Join-Path $ProjectPath "DEPLOY_NOTES.md"))) {
        throw "DEPLOY_NOTES.md is required before packaging. ZIP was not generated."
    }
    if (-not (Test-Path (Join-Path $ProjectPath "DEPLOY_RULES.md"))) {
        throw "DEPLOY_RULES.md is required before packaging. ZIP was not generated."
    }

    Set-Location $ProjectPath
    Invoke-Check "lint" "npm run lint"
    Invoke-Check "typecheck" "npm run typecheck"
    Invoke-Check "test" "npm run test"
    Invoke-Check "build" "npm run build"

    if (Test-Path $TempPath) { Remove-Item -LiteralPath $TempPath -Recurse -Force }
    New-Item -ItemType Directory -Path $TempPath | Out-Null

    $xd = $ExcludedDirectories | ForEach-Object { Join-Path $ProjectPath $_ }
    $robocopyArgs = @($ProjectPath, $TempPath, "/E", "/R:1", "/W:1", "/NFL", "/NDL", "/NP", "/NJH", "/NJS", "/XJ", "/XF") + $ExcludedFiles + @("/XD") + $xd
    & robocopy @robocopyArgs
    if ($LASTEXITCODE -gt 7) { throw "Robocopy failed with exit code $LASTEXITCODE. ZIP was not generated." }

    # Root-level development screenshots are excluded; formal assets under public/src remain eligible.
    Get-ChildItem -LiteralPath $TempPath -File -Force | Where-Object {
        $_.Name -match '^(lingxi-stage.*|screenshot.*|.*-current)\.(png|jpg|jpeg|webp)$'
    } | Remove-Item -Force

    $required = @("src", "prisma", "package.json", "package-lock.json", "DEPLOY_NOTES.md", "DEPLOY_RULES.md", "build-update-package.ps1")
    foreach ($item in $required) {
        if (-not (Test-Path (Join-Path $TempPath $item))) { throw "Required package item missing: $item. ZIP was not generated." }
    }

    $localOptional = @("tests", "docs", "public", "vitest.config.ts", "next-env.d.ts", ".env.example", ".env.test.example", "README.md")
    foreach ($item in $localOptional) {
        if ((Test-Path (Join-Path $ProjectPath $item)) -and -not (Test-Path (Join-Path $TempPath $item))) {
            throw "Existing package item was not copied: $item. ZIP was not generated."
        }
    }

    if (Test-Path $ZipPath) { throw "Package already exists: $ZipName. ZIP was not overwritten." }
    Compress-Archive -Path (Join-Path $TempPath "*") -DestinationPath $ZipPath -CompressionLevel Optimal

    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = [System.IO.Compression.ZipFile]::OpenRead($ZipPath)
    try {
        $entries = @($archive.Entries | ForEach-Object { $_.FullName.Replace("\", "/") })
        $forbidden = @($entries | Where-Object { Test-ForbiddenPath $_ })
        if ($forbidden.Count -gt 0) { throw "Forbidden ZIP entries found: $($forbidden -join ', ')" }
        foreach ($item in $required) {
            $prefix = ($item.Replace("\", "/")).TrimEnd("/")
            if (-not ($entries | Where-Object { $_ -eq $prefix -or $_.StartsWith("$prefix/") })) { throw "ZIP verification failed: missing $item" }
        }
        $hasTests = Test-Path (Join-Path $ProjectPath "tests") -PathType Container
        $hasDocs = Test-Path (Join-Path $ProjectPath "docs") -PathType Container
        if ($hasTests -and -not ($entries | Where-Object { $_ -eq "tests" -or $_.StartsWith("tests/") })) { throw "ZIP verification failed: missing tests" }
        if ($hasDocs -and -not ($entries | Where-Object { $_ -eq "docs" -or $_.StartsWith("docs/") })) { throw "ZIP verification failed: missing docs" }
    } finally { $archive.Dispose() }

    $size = (Get-Item -LiteralPath $ZipPath).Length
    Write-Host "ZIP 生成成功: $ZipPath ($size bytes)"
} catch {
    if (Test-Path $ZipPath) { Remove-Item -LiteralPath $ZipPath -Force }
    Write-Error $_
    throw
} finally {
    if (Test-Path $TempPath) { Remove-Item -LiteralPath $TempPath -Recurse -Force }
}
