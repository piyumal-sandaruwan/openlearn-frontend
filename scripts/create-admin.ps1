$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
  $email = Read-Host 'New administrator email'
  $secret = Read-Host 'New password (15 to 128 characters)' -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
  $previous = $OutputEncoding
  try {
    $OutputEncoding = [Text.UTF8Encoding]::new($false)
    [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) | node scripts/admin.mjs $email
    if ($LASTEXITCODE -ne 0) { throw 'Administrator setup failed. Check the email, password and data directory.' }
  } finally {
    $OutputEncoding = $previous
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    $secret.Dispose()
  }
} finally { Pop-Location }
