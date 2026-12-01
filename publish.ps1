# Build the site and push whatever changed to the live domain.
# Usage:  .\publish.ps1 "optional commit message" [-Yes]
# Shows every file that would go out and asks first; -Yes skips the question.

param([string]$Message = "Update site content", [switch]$Yes)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "Building site..." -ForegroundColor Cyan
python build.py
if ($LASTEXITCODE -ne 0) {
    Write-Host "Build failed. Not publishing." -ForegroundColor Red
    exit 1
}

if (-not (git status --porcelain)) {
    Write-Host "Nothing changed. Nothing to publish." -ForegroundColor Yellow
    exit 0
}

Write-Host "Going out:" -ForegroundColor Cyan
git status --short
if (-not $Yes -and (Read-Host "Publish these files? (y/N)") -ne "y") {
    Write-Host "Not published." -ForegroundColor Yellow
    exit 1
}

git add -A
git commit -m $Message
if ($LASTEXITCODE -ne 0) {
    Write-Host "Commit failed." -ForegroundColor Red
    exit 1
}

git push
if ($LASTEXITCODE -ne 0) {
    Write-Host "Push failed. Your commit is saved locally; fix the issue and run 'git push' by hand." -ForegroundColor Red
    exit 1
}

Write-Host "Published. Live at https://shauryasharma.tech within a minute or two." -ForegroundColor Green
