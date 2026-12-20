<#
单文件脚本模板。复制成 scripts/<你的工具>.ps1，然后在 manifest.json 里登记。

约定：
  - 默认 -WhatIf 预演，只有显式 -Apply 才真正改文件
  - 只处理显式传入的路径，不扫描全盘
  - 输出用 Write-Host 分色，失败用 throw
#>
[CmdletBinding(SupportsShouldProcess)]
param(
    [Parameter(Mandatory = $false)]
    [string]$Target = '',
    [switch]$Apply
)

if (-not $Target) {
    Write-Host '用法：_template.ps1 -Target <路径> [-Apply]' -ForegroundColor Yellow
    return
}

if (-not (Test-Path -LiteralPath $Target)) {
    throw "路径不存在：$Target"
}

if (-not $Apply) {
    Write-Host "[预演] 将对 $Target 执行操作（加 -Apply 生效）" -ForegroundColor DarkGray
    return
}

if ($PSCmdlet.ShouldProcess($Target, '执行操作')) {
    Write-Host "已处理：$Target" -ForegroundColor Green
}
