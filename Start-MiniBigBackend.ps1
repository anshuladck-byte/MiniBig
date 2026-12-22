param(
    [switch]$ConfigureGmail,
    [switch]$Reload
)

$ErrorActionPreference = 'Stop'
$backend = Join-Path $PSScriptRoot 'backend'
$python = Join-Path $backend '.venv\Scripts\python.exe'
$settingsPath = Join-Path $backend '.env.gmail'

if ($ConfigureGmail) {
    $Host.UI.RawUI.WindowTitle = 'MiniBig Gmail setup'
    $address = (Read-Host 'Enter the new Gmail address').Trim()
    if ($address -notmatch '^[a-z0-9.+]+@(gmail|googlemail)\.com$') {
        throw 'Enter the full Gmail address and try again.'
    }
    $password = Read-Host 'Paste the Google App Password and press Enter' -AsSecureString
    $credential = [PSCredential]::new($address, $password)
    $appPassword = $credential.GetNetworkCredential().Password -replace '\s', ''
    if ($appPassword -notmatch '^[a-zA-Z0-9]{16}$') {
        throw 'Use the 16-character App Password from Google.'
    }
    $credential = [PSCredential]::new($address, (ConvertTo-SecureString $appPassword -AsPlainText -Force))

    if (Test-Path -LiteralPath $settingsPath -PathType Leaf) {
        $secret = (Import-Clixml -LiteralPath $settingsPath).OtpSecret
    } else {
        $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
        try {
            $bytes = New-Object byte[] 32
            $generator.GetBytes($bytes)
        } finally {
            $generator.Dispose()
        }
        $secret = ConvertTo-SecureString ([Convert]::ToBase64String($bytes)) -AsPlainText -Force
    }
    [PSCustomObject]@{ Mail = $credential; OtpSecret = $secret } |
        Export-Clixml -LiteralPath $settingsPath
    Write-Host 'Gmail settings saved.'
    exit
}

if (Test-Path -LiteralPath $settingsPath -PathType Leaf) {
    $settings = Import-Clixml -LiteralPath $settingsPath
    $env:SMTP_HOST = 'smtp.gmail.com'
    $env:SMTP_PORT = '587'
    $env:SMTP_FROM = $settings.Mail.UserName
    $env:SMTP_USERNAME = $settings.Mail.UserName
    $env:SMTP_PASSWORD = $settings.Mail.GetNetworkCredential().Password
    $env:EMAIL_OTP_SECRET = [PSCredential]::new('OTP', $settings.OtpSecret).GetNetworkCredential().Password
}

Set-Location -LiteralPath $backend
$serverArgs = @('-m', 'uvicorn', 'main:app', '--host', '127.0.0.1', '--port', '8000')
if ($Reload) {
    $serverArgs += '--reload'
}
& $python @serverArgs
exit $LASTEXITCODE
