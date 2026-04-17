
const ANON_KEY = "sb_publishable_PgQUTKWE3X4lE3tu72ZzCw_SpJsj6iy";
const URL = "https://hsuddombpfzeroaftbct.supabase.co/rest/v1/events";
const HEADERS = {
    "Authorization": `Bearer ${ANON_KEY}`,
    "apikey": ANON_KEY,
    "Content-Type": "application/json"
};

const events = [
    { date: "2025-04-17", name: "Goa Lounge", promoter: "Ladder Labs", city: "Ribeirão Preto", state: "SP", lineup: ["PRADIM"], genres: ["Tech House"], address: "Rua Comandante Marcondes Salgado, 1621, Boulevard, Ribeirão Preto - SP" },
    { date: "2025-04-18", name: "Humbuk Park", promoter: "Ladder Labs", city: "Florianópolis", state: "SC", lineup: ["RISAFFI"], genres: ["Tech House"], address: "R. Henrique Vera do Nascimento, 153 - Lagoa da Conceição, Florianópolis - SC" },
    { date: "2025-04-18", name: "Club Hype", promoter: "Ladder Labs", city: "Poços de Caldas", state: "MG", lineup: ["ELOAH", "BET'S"], genres: ["Tech House"], address: "Av. João Pinheiro, 1120, Poços de Caldas - MG" },
    { date: "2025-04-18", name: "Makuna - Clube dos Gráficos", promoter: "Ladder Labs", city: "Ribeirão Preto", state: "SP", lineup: ["IDEMAX", "CAMPELLO"], genres: ["FULLON"], address: "R. Helena Martinez Dos Santos, 2 - Res. Leo Gomes de Moraes, Ribeirão Preto - SP" },
    { date: "2025-04-19", name: "Bar do Ivo", promoter: "Ladder Labs", city: "Araraquara", state: "SP", lineup: ["EVVE"], genres: ["Indie Dance"], address: "R. Armando de Salles Oliveira, 1219 - Vila Yamada, Araraquara - SP" },
    { date: "2025-04-21", name: "MdOz - Aldeia Outro Mundo", promoter: "Ladder Labs", city: "Lagoinha", state: "SP", lineup: ["JUREMA"], genres: ["Chill Out"], address: "Lagoinha - SP" },
    { date: "2025-05-09", name: "Alternative Sessions", promoter: "Ladder Labs", city: "Ribeirão Preto", state: "SP", lineup: ["PAJÔ", "PRADIM", "RAFAEL LEONARDO"], genres: ["Indie Dance", "Tech House", "House", "Techno"], address: "Av. Pres. Vargas, 1117 - Alto da Boa Vista, Ribeirão Preto - SP" },
    { date: "2025-05-10", name: "Permita-se", promoter: "Ladder Labs", city: "Florianópolis", state: "SC", lineup: ["JUNNO"], genres: ["Tech House"], address: "Florianópolis - SC" },
    { date: "2025-05-10", name: "Monster House", promoter: "Ladder Labs", city: "Ribeirão Preto", state: "SP", lineup: ["NEXÜS"], genres: ["Trance"], address: "Ribeirão Preto - SP" },
    { date: "2025-05-16", name: "RaveLow", promoter: "Ladder Labs", city: "Araraquara", state: "SP", lineup: ["PAJÔ", "NRZ"], genres: ["Techno", "Trance"], address: "Clube Ascar - Araraquara - SP" },
    { date: "2025-05-23", name: "California Coup", promoter: "Ladder Labs", city: "Ribeirão Preto", state: "SP", lineup: ["JUREMA"], genres: ["Open Format"], address: "Ribeirão Preto - SP" },
    { date: "2025-05-30", name: "After Techniver", promoter: "Ladder Labs", city: "Ribeirão Preto", state: "SP", lineup: ["NEXÜS"], genres: ["Trance"], address: "Ribeirão Preto - SP" },
    { date: "2025-06-04", name: "Matão Trance", promoter: "Ladder Labs", city: "Matão", state: "SP", lineup: ["JUREMA"], genres: ["High BPM"], address: "Matão - SP" },
    { date: "2025-06-13", name: "Polaris", promoter: "Ladder Labs", city: "Ribeirão Preto", state: "SP", lineup: ["JUREMA"], genres: ["High BPM"], address: "Clube dos Gráficos - Ribeirão Preto - SP" },
    { date: "2025-06-20", name: "Florency", promoter: "Ladder Labs", city: "Franca", state: "SP", lineup: ["EVVE", "PRADIM"], genres: ["Indie Dance", "Tech House"], address: "Franca - SP" },
    { date: "2025-08-09", name: "Fusiondelic", promoter: "Ladder Labs", city: "Ribeirão Preto", state: "SP", lineup: ["JUREMA", "CAMPELLO"], genres: ["High BPM", "Full On"], address: "Ribeirão Preto - SP" },
    { date: "2025-09-19", name: "Anacã", promoter: "Ladder Labs", city: "Altinópolis", state: "SP", lineup: ["JUREMA"], genres: ["High BPM"], address: "Vale Das Grutas - Altinópolis - SP" }
];

const FALLBACKS = {
    "Ribeirão Preto": [-21.1767, -47.8208],
    "Araraquara": [-21.7944, -48.1751],
    "Poços de Caldas": [-21.7869, -46.5615],
    "Florianópolis": [-27.5954, -48.5480],
    "Lagoinha": [-23.0886, -45.1906],
    "Matão": [-21.6044, -48.3653],
    "Franca": [-20.5375, -47.4008],
    "Altinópolis": [-21.0258, -47.3744]
};

async function geocode(event) {
    const query = event.address || `${event.name}, ${event.city}, Brasil`;
    try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&countrycodes=br`, {
            headers: { "User-Agent": "LadderLabsFinalUpdater" }
        });
        const text = await res.text();
        if (text.startsWith("[")) {
            const data = JSON.parse(text);
            if (data.length > 0) return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
        }
    } catch (e) {}

    // Fallback to coordinates
    const cityCoords = FALLBACKS[event.city];
    if (cityCoords) return { lat: cityCoords[0], lng: cityCoords[1] };
    return null;
}

async function main() {
    console.log("Starting population v4...");
    for (const e of events) {
        process.stdout.write(`Geocoding ${e.name}... `);
        const coords = await geocode(e);
        if (coords) {
            console.log(`✅ (${coords.lat}, ${coords.lng})`);
            
            // CLEAN UP OBJECT - Remove 'address' because it doesn't exist in table
            const { address, ...dbEvent } = e;
            const finalEvent = { ...dbEvent, ...coords };
            
            const body = JSON.stringify(finalEvent);
            const res = await fetch(URL, {
                method: "POST",
                headers: HEADERS,
                body: body
            });
            if (res.ok) {
                console.log(`Successfully added ${e.name}`);
            } else {
                const err = await res.text();
                console.log(`Failed to add ${e.name}: ${res.status} ${err}`);
            }
        } else {
            console.log("❌ Failed");
        }
        await new Promise(r => setTimeout(r, 1000));
    }
}

main().catch(console.error);
