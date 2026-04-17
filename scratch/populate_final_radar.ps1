
$ANON_KEY = "sb_publishable_PgQUTKWE3X4lE3tu72ZzCw_SpJsj6iy"
$URL = "https://hsuddombpfzeroaftbct.supabase.co/rest/v1/events"
$HEADERS = @{
    "Authorization" = "Bearer $ANON_KEY"
    "apikey"        = $ANON_KEY
    "Content-Type"  = "application/json"
}

# Use plain names without special chars in the SCRIPT to avoid PS encoding hell if possible, 
# but IDEMAX/CAMPELLO are fine. PAJÔ needs care.
# Wait, I'll use the names exactly as they are in the roster.

$events = @(
    @{ date="2025-04-17"; name="Goa Lounge"; promoter="Ladder Labs"; city="Ribeirão Preto"; state="SP"; lineup=@("PRADIM"); genres=@("Tech House"); address="Rua Comandante Marcondes Salgado, 1621, Boulevard, Ribeirão Preto - SP" },
    @{ date="2025-04-18"; name="Humbuk Park"; promoter="Ladder Labs"; city="Florianópolis"; state="SC"; lineup=@("RISAFFI"); genres=@("Tech House"); address="R. Henrique Vera do Nascimento, 153 - Lagoa da Conceição, Florianópolis - SC" },
    @{ date="2025-04-18"; name="Club Hype"; promoter="Ladder Labs"; city="Poços de Caldas"; state="MG"; lineup=@("ELOAH", "BET'S"); genres=@("Tech House"); address="Av. João Pinheiro, 1120, Poços de Caldas - MG" },
    @{ date="2025-04-18"; name="Makuna - Clube dos Gráficos"; promoter="Ladder Labs"; city="Ribeirão Preto"; state="SP"; lineup=@("IDEMAX", "CAMPELLO"); genres=@("Trance"); address="Helena Martinez Dos Santos, 2 - Res. Leo Gomes de Moraes, Ribeirão Preto - SP" },
    @{ date="2025-04-19"; name="Bar do Ivo"; promoter="Ladder Labs"; city="Araraquara"; state="SP"; lineup=@("EVVE"); genres=@("Indie Dance"); address="R. Armando de Salles Oliveira, 1219 - Vila Yamada, Araraquara - SP" },
    @{ date="2025-04-21"; name="MdOz - Aldeia Outro Mundo"; promoter="Ladder Labs"; city="Lagoinha"; state="SP"; lineup=@("JUREMA"); genres=@("Chill Out"); address="Lagoinha - SP" },
    @{ date="2025-05-09"; name="Alternative Sessions"; promoter="Ladder Labs"; city="Ribeirão Preto"; state="SP"; lineup=@("PAJÔ", "PRADIM", "RAFAEL LEONARDO"); genres=@("Indie Dance", "Tech House", "House", "Techno"); address="Av. Pres. Vargas, 1117 - Alto da Boa Vista, Ribeirão Preto - SP" },
    @{ date="2025-05-10"; name="Permita-se"; promoter="Ladder Labs"; city="Florianópolis"; state="SC"; lineup=@("JUNNO"); genres=@("Tech House"); address="Florianópolis - SC" },
    @{ date="2025-05-10"; name="Monster House"; promoter="Ladder Labs"; city="Ribeirão Preto"; state="SP"; lineup=@("NEXÜS"); genres=@("Trance"); address="Ribeirão Preto - SP" },
    @{ date="2025-05-16"; name="RaveLow"; promoter="Ladder Labs"; city="Araraquara"; state="SP"; lineup=@("PAJÔ", "NRZ"); genres=@("Techno", "Trance"); address="Clube Ascar - Araraquara - SP" },
    @{ date="2025-05-23"; name="California Coup"; promoter="Ladder Labs"; city="Ribeirão Preto"; state="SP"; lineup=@("JUREMA"); genres=@("Open Format"); address="Ribeirão Preto - SP" },
    @{ date="2025-05-30"; name="After Techniver"; promoter="Ladder Labs"; city="Ribeirão Preto"; state="SP"; lineup=@("NEXÜS"); genres=@("Trance"); address="Ribeirão Preto - SP" },
    @{ date="2025-06-04"; name="Matão Trance"; promoter="Ladder Labs"; city="Matão"; state="SP"; lineup=@("JUREMA"); genres=@("High BPM"); address="Matão - SP" },
    @{ date="2025-06-13"; name="Polaris"; promoter="Ladder Labs"; city="Ribeirão Preto"; state="SP"; lineup=@("JUREMA"); genres=@("High BPM"); address="Clube dos Gráficos - Ribeirão Preto - SP" },
    @{ date="2025-06-20"; name="Florency"; promoter="Ladder Labs"; city="Franca"; state="SP"; lineup=@("EVVE", "PRADIM"); genres=@("Indie Dance", "Tech House"); address="Franca - SP" },
    @{ date="2025-08-09"; name="Fusiondelic"; promoter="Ladder Labs"; city="Ribeirão Preto"; state="SP"; lineup=@("JUREMA", "CAMPELLO"); genres=@("High BPM", "Full On"); address="Ribeirão Preto - SP" },
    @{ date="2025-09-19"; name="Anacã"; promoter="Ladder Labs"; city="Altinópolis"; state="SP"; lineup=@("JUREMA"); genres=@("High BPM"); address="Vale Das Grutas - Altinópolis - SP" }
)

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
        $e.lat = $coords.lat
        $e.lng = $coords.lng
        $body = $e | ConvertTo-Json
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
