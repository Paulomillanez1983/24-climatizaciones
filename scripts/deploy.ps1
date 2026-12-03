# Publica el sitio directo desde esta carpeta, sin pasar por GitHub.
#
#   powershell -ExecutionPolicy Bypass -File scripts\deploy.ps1
#
# La primera vez pide iniciar sesion en el navegador y vincular el proyecto.
# Despues de eso, cada corrida sube los archivos y devuelve la direccion.

$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $raiz

Write-Host 'Verificando Node...' -ForegroundColor Cyan
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host 'Falta Node.js. Instalalo desde https://nodejs.org y volve a intentar.' -ForegroundColor Red
  exit 1
}

$vinculo = Join-Path $raiz '.vercel\project.json'
if (-not (Test-Path $vinculo)) {
  Write-Host ''
  Write-Host 'Primera vez: hay que vincular la carpeta con el proyecto.' -ForegroundColor Yellow
  Write-Host '  1. npx vercel login'
  Write-Host '  2. npx vercel link'
  Write-Host ''
  $respuesta = Read-Host 'Queres hacerlo ahora? (s/n)'
  if ($respuesta -eq 's') {
    npx vercel login
    npx vercel link
  } else {
    exit 0
  }
}

Write-Host ''
Write-Host 'Publicando en produccion...' -ForegroundColor Cyan
npx vercel deploy --prod

Write-Host ''
Write-Host 'Listo. Revisa la direccion que devolvio Vercel arriba.' -ForegroundColor Green
