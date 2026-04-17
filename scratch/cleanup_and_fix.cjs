const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  'https://hsuddombpfzeroaftbct.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhzdWRkb21icGZ6ZXJvYWZ0YmN0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzYzNjQ0NzIsImV4cCI6MjA5MTk0MDQ3Mn0.rR4u_Z2g24vVue4WYs4bpcObsYu3NG1XOC_S9LIi80I'
);

const agenda = [
  {
    name: "Goa Lounge",
    city: "Ribeirão Preto",
    state: "SP",
    lat: -21.1767,
    lng: -47.8208,
    date: "2025-04-17",
    lineup: ["PRADIM"],
    genres: ["Tech House"],
    promoter: "Goa Lounge"
  },
  {
    name: "Humbuk Park",
    city: "Florianópolis",
    state: "SC",
    lat: -27.6046,
    lng: -48.4571,
    date: "2025-04-18",
    lineup: ["RISAFFI"],
    genres: ["Tech House"],
    promoter: "Humbuk Park"
  },
  {
    name: "Club Hype",
    city: "Poços de Caldas",
    state: "MG",
    lat: -21.7885,
    lng: -46.5615,
    date: "2025-04-18",
    lineup: ["ELOAH", "BET'S"],
    genres: ["House"],
    promoter: "Verified Location"
  },
  {
    name: "Bar do Ivo",
    city: "Araraquara",
    state: "SP",
    lat: -21.7844,
    lng: -48.1758,
    date: "2025-04-19",
    lineup: ["EVVE"],
    genres: ["Indie Dance"],
    promoter: "Verified Location"
  },
  {
    name: "MdOz - Aldeia Outro Mundo",
    city: "Lagoinha",
    state: "SP",
    lat: -23.0906,
    lng: -45.1917,
    date: "2025-04-21",
    lineup: ["JUREMA"],
    genres: ["Chill Out"],
    promoter: "Verified"
  },
  {
    name: "Alternative Sessions",
    city: "Ribeirão Preto",
    state: "SP",
    lat: -21.1921,
    lng: -47.8175,
    date: "2025-05-09",
    lineup: ["PAJÔ", "PRADIM", "RAFAEL LEONARDO"],
    genres: ["Indie Dance", "House", "Tech House"],
    promoter: "Ladder Labs"
  },
  {
    name: "IDEMAX",
    city: "Ribeirão Preto",
    state: "SP",
    lat: -21.1704,
    lng: -47.8103,
    date: "2025-05-10",
    lineup: ["IDEMAX", "CAMP3LLO", "PRADIM"],
    genres: ["Electronic"],
    promoter: "Ladder Labs"
  },
  {
    name: "Makuna",
    city: "Ribeirão Preto",
    state: "SP",
    lat: -21.1767,
    lng: -47.8208,
    date: "2025-05-17",
    lineup: ["CAMP3LLO", "IDEMAX"],
    genres: ["Electronic"],
    promoter: "Ladder Labs"
  }
];

async function cleanup() {
  console.log("Starting cleanup...");
  
  // 1. Delete all existing events to ensure no duplicates or tests remain
  const { error: deleteError } = await supabase.from('events').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  if (deleteError) {
    console.error("Error deleting events:", deleteError);
    return;
  }
  console.log("Cleared all existing events.");

  // 2. Insert master agenda
  const { error: insertError } = await supabase.from('events').insert(agenda);
  if (insertError) {
    console.error("Error inserting agenda:", insertError);
    return;
  }
  console.log(`Successfully imported ${agenda.length} agenda events.`);
}

cleanup();
