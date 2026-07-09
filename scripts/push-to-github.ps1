# Push backend to GitHub
# Usage: .\push-to-github.ps1 -GitHubUsername "your-username"

param(
    [Parameter(Mandatory = $true)]
    [string]$GitHubUsername,

    [string]$RepoName = "consultation-chat-backend",
    [string]$ProjectPath = "$PSScriptRoot\.."
)

$ErrorActionPreference = "Stop"
$BackendPath = Join-Path $ProjectPath "backend"
$RemoteUrl = "https://github.com/$GitHubUsername/$RepoName.git"

# Refresh PATH so newly installed Git is available
$env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Error "Git 未安装。请先运行: winget install Git.Git"
}

Set-Location $BackendPath

if (-not (Test-Path ".git")) {
    git init
    git branch -M main
}

git add .
git status

$hasCommits = git rev-parse HEAD 2>$null
if (-not $hasCommits) {
    git commit -m "Initial commit: consultation chat backend with AI observer"
} else {
    git commit -m "Update backend: Express, Socket.io, Supabase Auth, AI observer" --allow-empty
    git add -A
    git diff --cached --quiet
    if ($LASTEXITCODE -ne 0) {
        git commit -m "Update backend: Express, Socket.io, Supabase Auth, AI observer"
    }
}

$existingRemote = git remote get-url origin 2>$null
if ($LASTEXITCODE -ne 0) {
    git remote add origin $RemoteUrl
} elseif ($existingRemote -ne $RemoteUrl) {
    git remote set-url origin $RemoteUrl
}

Write-Host ""
Write-Host "推送到: $RemoteUrl"
Write-Host "请先在 GitHub 创建空仓库: https://github.com/new?name=$RepoName"
Write-Host ""

git push -u origin main

Write-Host "完成! 仓库地址: https://github.com/$GitHubUsername/$RepoName"
