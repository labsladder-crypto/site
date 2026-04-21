/**
 * Geocoding Utilities for Ladder Labs
 * Uses ViaCEP for Brazilian postal codes and Nominatim (OpenStreetMap) for addresses.
 */

export async function geocodeCEP(cep: string): Promise<{ lat: number; lng: number; city: string; state: string } | null> {
    try {
        const clean = cep.replace(/\D/g, "");
        if (clean.length !== 8) return null;
        const viaRes = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
        const viaData = await viaRes.json();
        if (viaData.erro) return null;
        
        const city = viaData.localidade || "";
        const state = viaData.uf || "SP";
        const query = encodeURIComponent(`${viaData.logradouro || ""}, ${city}, ${state}, Brasil`);
        
        const nomRes = await fetch(`https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1&countrycodes=br`, {
            headers: { "Accept-Language": "pt-BR" }
        });
        const nomData = await nomRes.json();
        
        if (nomData.length === 0) {
            const cityQuery = encodeURIComponent(`${city}, ${state}, Brasil`);
            const cityRes = await fetch(`https://nominatim.openstreetmap.org/search?q=${cityQuery}&format=json&limit=1&countrycodes=br`);
            const cityData = await cityRes.json();
            if (cityData.length === 0) return null;
            return { lat: parseFloat(cityData[0].lat), lng: parseFloat(cityData[0].lon), city, state };
        }
        
        return { lat: parseFloat(nomData[0].lat), lng: parseFloat(nomData[0].lon), city, state };
    } catch (error) {
        console.warn("CEP Geocoding Error:", error);
        return null;
    }
}

export async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
    try {
        const query = encodeURIComponent(`${address}, Brasil`);
        const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1&countrycodes=br`, {
            headers: { "Accept-Language": "pt-BR" }
        });
        const data = await res.json();
        if (data.length === 0) return null;
        return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
    } catch (error) {
        console.warn("Address Geocoding Error:", error);
        return null;
    }
}
