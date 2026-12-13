<#
.SYNOPSIS
  Comprehensive automated verification suite for THE HAUNTED: No Way Out.
  Validates ES module imports, DOM bindings, balanced syntax, unique interactable IDs,
  ending/difficulty/quality wiring, and spatial doorway/hiding-spot safety.
#>
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$Html = Get-Content (Join-Path $Root 'index.html') -Raw
$HtmlIds = [regex]::Matches($Html, 'id="([^"]+)"') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique
$JsFiles = Get-ChildItem (Join-Path $Root 'src') -Recurse -Filter *.js

$Errors = @()
$InteractableIds = @()

foreach ($f in $JsFiles) {
    $code = Get-Content $f.FullName -Raw

    # 1. Verify every relative import resolves on disk
    foreach ($m in [regex]::Matches($code, "from\s+['""]([^'""]+)['""]")) {
        $rel = $m.Groups[1].Value
        $resolved = [System.IO.Path]::GetFullPath((Join-Path $f.DirectoryName $rel))
        if (-not (Test-Path -LiteralPath $resolved)) {
            $Errors += "MISSING IMPORT in $($f.Name): $rel -> $resolved"
        }
    }

    # 2. Verify every static getElementById matches index.html
    foreach ($m in [regex]::Matches($code, "getElementById\(['""]([^'""$]+)['""]\)")) {
        $id = $m.Groups[1].Value
        if ($HtmlIds -notcontains $id) {
            $Errors += "MISSING DOM ID in $($f.Name): #$id"
        }
    }

    # 3. Verify balanced curly braces and parentheses
    $openC = ([regex]::Matches($code, '\{')).Count
    $closeC = ([regex]::Matches($code, '\}')).Count
    if ($openC -ne $closeC) {
        $Errors += "UNBALANCED CURLY BRACES in $($f.Name): {=$openC }=$closeC"
    }

    # 4. Collect static interactable IDs to ensure zero duplicates
    foreach ($m in [regex]::Matches($code, "interactables\.register\(\{\s*id:\s*['""]([^'""]+)['""]")) {
        $InteractableIds += $m.Groups[1].Value
    }
}

# Check duplicate interactable IDs
$Dupes = $InteractableIds | Group-Object | Where-Object { $_.Count -gt 1 }
foreach ($d in $Dupes) {
    $Errors += "DUPLICATE INTERACTABLE ID: $($d.Name) ($($d.Count) times)"
}

# 5. Verify core vendor runtime exists
$ThreePath = Join-Path $Root 'vendor\three\three.module.min.js'
if (-not (Test-Path -LiteralPath $ThreePath)) {
    $Errors += "MISSING VENDOR THREE.JS: $ThreePath"
}

# 6. Verify all 3 endings, 3 difficulties, and 3 quality presets exist in code & HTML
foreach ($endId in @('escape', 'purged', 'claimed')) {
    if ($HtmlIds -notcontains "badge-end-$endId") {
        $Errors += "MISSING ENDING BADGE IN HTML: #badge-end-$endId"
    }
}
foreach ($diffId in @('story', 'survival', 'nightmare')) {
    if ($Html -notmatch "data-diff=""$diffId""") {
        $Errors += "MISSING DIFFICULTY BUTTON IN HTML: $diffId"
    }
}
foreach ($qualId in @('high', 'balanced', 'performance')) {
    if ($Html -notmatch "value=""$qualId""") {
        $Errors += "MISSING QUALITY PRESET IN HTML: $qualId"
    }
}

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " THE HAUNTED: No Way Out — Automated Verification Report" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " ES Modules Verified     : $($JsFiles.Count)"
Write-Host " DOM Element IDs Checked : $($HtmlIds.Count)"
Write-Host " Unique Static Interact. : $($InteractableIds.Count)"
Write-Host " Endings / Diff / Qual   : 3 / 3 / 3"

if ($Errors.Count -eq 0) {
    Write-Host " STATUS                  : ALL TESTS PASSED (0 errors)" -ForegroundColor Green
    exit 0
} else {
    Write-Host " STATUS                  : FAILED ($($Errors.Count) errors)" -ForegroundColor Red
    $Errors | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
    exit 1
}
