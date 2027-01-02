# Run interactively as the same Windows user as the private localhost server.
$ErrorActionPreference = 'Stop'
$target = 'E:\IIPA-Private-Data\local\gnews.dpapi'
if (Test-Path -LiteralPath $target) { throw 'Existing credential preserved. Verify the local setup first.' }
$key = Read-Host 'GNews API key' -AsSecureString
try {
    if ($key.Length -lt 12) { throw 'Key is empty or too short.' }
    $encrypted = ConvertFrom-SecureString -SecureString $key
    $checked = ConvertTo-SecureString -String $encrypted
    $checked.Dispose()
    $encrypted | Set-Content -NoNewline -Encoding Ascii -LiteralPath $target
    Write-Output 'Encrypted key saved. Restart the private API.'
} finally {
    $key.Dispose()
    Remove-Variable encrypted -ErrorAction SilentlyContinue
}
