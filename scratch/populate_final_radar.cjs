const https = require("https");

const ANON_KEY = "sb_publishable_PgQUTKWE3X4lE3tu72ZzCw_SpJsj6iy";
// Using the service role key provided in environment for hard reset
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || ANON_KEY; 
const PROJECT_REF = "hsuddombpfzeroaftbct";

const events = [
  { date: "2025-04-17", name: "Goa Lounge", promoter: "Ladder Labs", city: "Ribeirão Preto", state: "SP", lineup: ["PRADIM"], genres: ["Tech House"], address: "Rua Comandante Marcondes Salgado, 1621, Boulevard, Ribeirão Preto - SP" },
  { date: "2025-04-18", name: "Humbuk Park", promoter: "Ladder Labs", city: "Florianópolis", state: "SC", lineup: ["RISAFFI"], genres: ["Tech House"], address: "R. Henrique Vera do Nascimento, 153 - Lagoa da Conceição, Florianópolis - SC" },
  { date: "2025-04-18", name: "Club Hype", promoter: "Ladder Labs", city: "Poços de Caldas", state: "MG", lineup: ["ELOAH", "BET'S"], genres: ["Tech House"], address: "Av. João Pinheiro, 1120, Poços de Caldas - MG" },
  { date: "2025-04-18", name: "Makuna - Clube dos Gráficos", promoter: "Ladder Labs", city: "Ribeirão Preto", state: "SP", lineup: ["IDEMAX", "CAMPELLO"], genres: ["FULLON"], address: "R: Helena Martinez Dos Santos, 2 - Res. Leo Gomes de Moraes, Ribeirão Preto - SP" },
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
  { date: "2025-09-19", name: "Anacã", promoter: "Ladder Labs", city: "Altinópolis", state: "SP", lineup: ["JUREMA"], genres: ["High BPM"], address: "Vale Das Grutas - Altinópolis - SP" },
];

async function geocode(event) {
  const query = `${event.address || (event.name + ", " + event.city)}`;
  return new Promise((resolve) => {
    https.get(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&countrycodes=br`, {
      headers: { "User-Agent": "LadderLabsFinalUpdater" }
    }, (res) => {
      let data = "";
      res.on("data", chunk => data += chunk);
      res.on("end", () => {
        try {
          const results = JSON.parse(data);
          if (results.length > 0) resolve({ lat: parseFloat(results[0].lat), lng: parseFloat(results[0].lon) });
          else {
            // Fallback to city
            const cityQuery = `${event.city}, ${event.state}, Brasil`;
            https.get(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(cityQuery)}`, {
              headers: { "User-Agent": "LadderLabsFinalUpdater" }
            }, (res2) => {
              let data2 = "";
              res2.on("data", c => data2 += c);
              res2.on("end", () => {
                try {
                  const r2 = JSON.parse(data2);
                  if (r2.length > 0) resolve({ lat: parseFloat(r2[0].lat), lng: parseFloat(r2[0].lon) });
                  else resolve(null);
                } catch { resolve(null); }
              });
            });
          }
        } catch { resolve(null); }
      });
    });
  });
}

async function clearDB() {
  console.log("Cleaning database...");
  return new Promise((resolve) => {
    const options = {
      hostname: `${PROJECT_REF}.supabase.co`,
      path: "/rest/v1/events?id=gt.0",
      method: "DELETE",
      headers: {
        "Authorization": `Bearer ${SERVICE_KEY}`,
        "apikey": SERVICE_KEY,
        "Content-Type": "application/json"
      }
    };
    const req = https.request(options, (res) => {
      res.on("data", () => {});
      res.on("end", () => {
        if (res.statusCode === 204 || res.statusCode === 200) {
          console.log("Database cleared.");
          resolve(true);
        } else {
          console.log(`Failed to clear DB: ${res.statusCode}`);
          resolve(false);
        }
      });
    });
    req.end();
  });
}

async function insertEvent(event) {
  const coords = await geocode(event);
  if (!coords) {
    console.log(`⚠️ Skip ${event.name}: Location fail.`);
    return false;
  }
  const dbEvent = { ...event, lat: coords.lat, lng: coords.lng };
  return new Promise((resolve) => {
    const body = JSON.stringify(dbEvent);
    const options = {
      hostname: `${PROJECT_REF}.supabase.co`,
      path: "/rest/v1/events",
      method: "POST",
      headers: {
        "Authorization": `Bearer ${ANON_KEY}`,
        "apikey": ANON_KEY,
        "Content-Type": "application/json",
        "Prefer": "return=minimal"
      }
    };
    const req = https.request(options, (res) => {
      res.on("data", () => {});
      res.on("end", () => resolve(res.statusCode === 201));
    });
    req.write(body);
    req.end();
  });
}

async function main() {
  const cleared = await clearDB();
  if (!cleared) {
    console.log("Warning: Could not clear database. Pushing updates anyway...");
  }
  for (const event of events) {
    process.stdout.write(`Adding ${event.name} (${event.date})... `);
    const ok = await insertEvent(event);
    console.log(ok ? "✅" : "❌");
    await new Promise(r => setTimeout(r, 1000));
  }
}

main().catch(console.error);
