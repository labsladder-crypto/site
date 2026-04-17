
$ANON_KEY = "sb_publishable_PgQUTKWE3X4lE3tu72ZzCw_SpJsj6iy"
$URL = "https://hsuddombpfzeroaftbct.supabase.co/rest/v1/events"
$HEADERS = @{
    "Authorization" = "Bearer $ANON_KEY"
    "apikey"        = $ANON_KEY
    "Content-Type"  = "application/json"
}

# 1. Clear old events (Attempt)
Invoke-RestMethod -Uri "$URL?id=gt.0" -Method Delete -Headers $HEADERS -ErrorAction SilentlyContinue

# 2. Read JSON
$jsonPath = Join-Path $PSScriptRoot "events.json"
$events = Get-Content $jsonPath -Raw | ConvertFrom-Json

function Get-Coords($address) {
    try {
        $q = [uri]::EscapeDataString($address)
        $res = Invoke-RestMethod -Uri "https://nominatim.openstreetmap.org/search?format=json&q=$q&countrycodes=br" -Headers @{ "User-Agent"="LadderLabsFinalUpdater" } -ErrorAction SilentlyContinue
        if ($res.Count -gt 0) {
            return @{ lat=[double]$res[0].lat; lng=[double]$res[0].lon }
        }
    } catch {}
    return $null
}

foreach ($e in $events) {
    Write-Host "Geocoding $($e.name)... " -NoNewline
    $coords = Get-Coords ($e.address)
    if (-not $coords) {
        $coords = Get-Coords ($e.city + ", " + $e.state + ", Brasil")
    }
    
    if ($coords) {
        Write-Host "✅ ($($coords.lat), $($coords.lng))"
        $e | Add-Member -MemberType NoteProperty -Name "lat" -Value $coords.lat
        $e | Add-Member -MemberType NoteProperty -Name "lng" -Value $coords.lng
        $body = $e | ConvertTo-Json -Depth 5
        try {
            Invoke-RestMethod -Uri $URL -Method Post -Headers $HEADERS -Body $body
            Write-Host "Added $($e.name) successfully."
        } catch {
            Write-Host "Failed to add $($e.name): $_"
        }
    } else {
        Write-Host "❌ Geocoding Failed"
    }
    Start-Sleep -Seconds 1
}
