# Pakuje projekt do oddania (pkt 14 specyfikacji): build + zrodla + dane + dokumentacja -> release/<Nazwa>.zip
# Plik celowo bez polskich znakow: Windows PowerShell 5.1 czyta .ps1 bez BOM jako cp1250.
#
#   powershell -ExecutionPolicy Bypass -File scripts/pack.ps1 -Nazwa kowalski_nowak_projekt_zaliczeniowy
#
# Po spakowaniu: rozpakuj ZIP do nowego folderu i otworz <Nazwa>/dist/business-explorer/browser w Live Server.

param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[a-z0-9_]+_projekt_zaliczeniowy$')]
    [string]$Nazwa
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Write-Host 'Build produkcyjny...'
npm run build
if ($LASTEXITCODE -ne 0) { throw 'Build nie powiodl sie' }

$release = Join-Path $root 'release'
$target = Join-Path $release $Nazwa
$zip = Join-Path $release "$Nazwa.zip"
if (Test-Path $target) { Remove-Item -Recurse -Force $target }
if (Test-Path $zip) { Remove-Item -Force $zip }
New-Item -ItemType Directory -Force $target | Out-Null

# Bez node_modules, .angular (cache), .git i release - odtwarzalne przez `npm ci`.
$items = @(
    'src', 'public', 'scripts', 'tests', 'data_raw', 'docs', 'dist', '.vscode',
    'README.md', 'package.json', 'package-lock.json', 'angular.json',
    'tsconfig.json', 'tsconfig.app.json', 'tsconfig.spec.json',
    '.nvmrc', '.editorconfig', '.prettierrc', '.gitignore', '.gitattributes'
)
foreach ($item in $items) {
    Copy-Item -Recurse -Path (Join-Path $root $item) -Destination $target
}

Compress-Archive -Path $target -DestinationPath $zip
$sizeMb = [math]::Round((Get-Item $zip).Length / 1MB, 2)
Write-Host "Gotowe: $zip ($sizeMb MB)"
