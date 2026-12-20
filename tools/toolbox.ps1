<#
工具包入口（第 2/3 层）。只改当前会话，不写注册表、不需要管理员权限。

  .\toolbox.ps1 -List                 # 列出脚本与二进制及存在状态
  .\toolbox.ps1 -Path                 # 把已存在的 bin 目录注入当前会话 PATH
  .\toolbox.ps1 -Run template -ArgList greeting=hi
#>
[CmdletBinding()]
param(
    [switch]$List,
    [switch]$Path,
    [string]$Run,
    [string[]]$ArgList = @()
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$manifestPath = Join-Path $root 'manifest.json'
if (-not (Test-Path -LiteralPath $manifestPath)) {
    throw "缺少 manifest.json：$manifestPath"
}
$manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json

function Get-ScriptEntry {
    foreach ($item in $manifest.scripts) {
        $full = Join-Path $root $item.path
        [pscustomobject]@{
            Name    = $item.name
            Path    = $full
            Desc    = $item.desc
            Tags    = ($item.tags -join ', ')
            Present = Test-Path -LiteralPath $full
        }
    }
}

function Get-BinaryEntry {
    foreach ($item in $manifest.binaries) {
        $full = Join-Path $root $item.dest
        $registered = [bool]($item.url -and $item.sha256)
        [pscustomobject]@{
            Name       = $item.name
            Path       = $full
            Desc       = $item.desc
            Registered = $registered
            Present    = Test-Path -LiteralPath $full
        }
    }
}

if ($Path) {
    $dirs = Get-BinaryEntry | Where-Object Present | ForEach-Object { Split-Path -Parent $_.Path } | Select-Object -Unique
    if (-not $dirs) {
        Write-Host '没有已下载的二进制；先按 manifest 的 url + sha256 放好文件。' -ForegroundColor Yellow
        return
    }
    foreach ($dir in $dirs) {
        if ($env:PATH -notlike "*$dir*") { $env:PATH = "$dir;$env:PATH" }
    }
    Write-Host "已注入当前会话 PATH：$($dirs -join '; ')" -ForegroundColor Green
    return
}

if ($Run) {
    $entry = Get-ScriptEntry | Where-Object Name -eq $Run | Select-Object -First 1
    if (-not $entry) { throw "manifest 里没有名为 $Run 的脚本" }
    if (-not $entry.Present) { throw "脚本不存在：$($entry.Path)" }
    & $entry.Path @ArgList
    return
}

# 默认 -List
Write-Host "脚本（第 2 层）" -ForegroundColor Cyan
Get-ScriptEntry | Format-Table Name, Present, Tags, Desc -AutoSize | Out-String | Write-Host
Write-Host "二进制（第 3 层）" -ForegroundColor Cyan
Get-BinaryEntry | Format-Table Name, Present, Registered, Desc -AutoSize | Out-String | Write-Host
Write-Host '提示：-Path 注入 PATH；-Run <name> 运行脚本；下载二进制前先补 url 与 sha256。' -ForegroundColor DarkGray
