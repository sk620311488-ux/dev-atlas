# Read-only verification of an installer and SHA256SUMS.txt downloaded from
# the same official DevAtlas release. Never installs or executes the binary.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$InstallerPath,
    [Parameter(Mandatory)][string]$ChecksumPath,
    [switch]$RequireSignature
)
$ErrorActionPreference = 'Stop'
$installer = Get-Item -LiteralPath $InstallerPath
if ($installer.PSIsContainer -or $installer.Name -notmatch '^DevAtlas\.Setup\.\d+\.\d+\.\d+\.exe$') {
    throw "Expected a versioned DevAtlas Windows installer."
}
$manifest = Get-Item -LiteralPath $ChecksumPath
if ($manifest.PSIsContainer -or $manifest.Length -gt 65536) {
    throw "Invalid checksum manifest."
}
$pattern = '^(?<hash>[A-Fa-f0-9]{64})  ' + [regex]::Escape($installer.Name) + '$'
$matchesForInstaller = @(Get-Content -LiteralPath $manifest.FullName | Where-Object { $_ -match $pattern })
if ($matchesForInstaller.Count -ne 1) {
    throw "Expected exactly one SHA-256 entry for $($installer.Name)."
}
$entry = [regex]::Match($matchesForInstaller[0], $pattern)
$expected = $entry.Groups['hash'].Value.ToLowerInvariant()
$actual = (Get-FileHash -LiteralPath $installer.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
if ($actual -ne $expected) { throw 'Installer checksum mismatch. Do not run this file.' }

$signature = Get-AuthenticodeSignature -LiteralPath $installer.FullName
$status = [string]$signature.Status
if ($status -eq 'Valid') {
    if (-not $signature.SignerCertificate) { throw 'Signature has no signer certificate.' }
    $publisher = $signature.SignerCertificate.Subject
    $timestamped = $null -ne $signature.TimeStamperCertificate
    if (-not $timestamped) { throw 'The signature has no trusted timestamp certificate.' }
} elseif ($status -eq 'NotSigned' -and -not $RequireSignature) {
    $publisher = $null
    $timestamped = $false
    Write-Warning 'This released installer is unsigned. A matching hash is not publisher authentication.'
} else {
    throw "Authenticode verification did not succeed: $status"
}
[pscustomobject]@{
    installer = $installer.Name
    bytes = $installer.Length
    sha256 = $actual
    checksumMatches = $true
    signatureStatus = $status
    publisher = $publisher
    timestamped = $timestamped
} | ConvertTo-Json
