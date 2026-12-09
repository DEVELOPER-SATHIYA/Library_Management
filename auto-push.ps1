# Auto-push LibraryData.xlsx to GitHub so the public site updates.
# Commits and pushes ONLY public/LibraryData.xlsx, and only when it has changed.
# Run it by hand, or every 30 minutes with Windows Task Scheduler (see README-auto-push.txt).

$ErrorActionPreference = "Stop"
$repo    = "D:\Library_Management"
$file    = "public/LibraryData.xlsx"
$logFile = Join-Path $repo "auto-push.log"

function Log($msg) {
    $line = "{0}  {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $msg
    Add-Content -Path $logFile -Value $line
    Write-Output $line
}

try {
    Set-Location $repo

    # Nothing changed? Stop quietly.
    $changed = git status --porcelain -- $file
    if (-not $changed) { exit 0 }

    git add -- $file
    git commit -m ("Update library data " + (Get-Date -Format "yyyy-MM-dd HH:mm")) -- $file | Out-Null
    git push origin main 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "git push failed (exit $LASTEXITCODE)" }

    Log "Pushed updated LibraryData.xlsx"
}
catch {
    Log ("ERROR: " + $_.Exception.Message)
    exit 1
}
