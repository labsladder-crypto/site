/**
 * MapboxGlobe.tsx - RECOVERY VERSION
 * Hyper-stable implementation of the 3D Globe using Mapbox GL JS 3.x.
 * Utilizes Secret Token to ensure photorealistic tile access.
 */

import React, { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';

// Public Token provided by Ladder Labs
const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN;
mapboxgl.accessToken = MAPBOX_TOKEN;

interface MapboxGlobeProps {
    events: any[];
    selectedEvent: any | null;
    onPointClick: (event: any) => void;
    hqCoords: { lat: number; lng: number; name: string };
}

export const MapboxGlobe: React.FC<MapboxGlobeProps> = ({ events, selectedEvent, onPointClick, hqCoords }) => {
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<mapboxgl.Map | null>(null);
    const markers = useRef<{ [key: string]: mapboxgl.Marker }>({});
    const [mapError, setMapError] = useState<string | null>(null);

    // Initialization Effect
    useEffect(() => {
        if (!mapContainer.current) return;

        try {
            // Attempt to initialize the map
            map.current = new mapboxgl.Map({
                container: mapContainer.current,
                style: 'mapbox://styles/mapbox/standard', // Upgrade to Standard for Weather API
                projection: { name: 'globe' } as any, 
                center: [hqCoords.lng, hqCoords.lat],
                zoom: 1.5,
                pitch: 0,
                bearing: 0,
                antialias: true,
                performanceMetricsCollection: false
            });

            const m = map.current;

            m.on('style.load', () => {
                // Set Satellite Visual Preset in Standard Style
                (m as any).setConfigProperty('basemap', 'visualPreset', 'satellite');
                // SET DARK THEME (Night Preset)
                (m as any).setConfigProperty('basemap', 'lightPreset', 'night');
                // ENABLE SNOW (Optimized for visibility at night)
                (m as any).setConfigProperty('basemap', 'showSnow', true);
                
                m.setFog({
                    color: 'rgb(8, 8, 20)', // Much darker fog for night theme
                    'high-color': 'rgb(20, 40, 100)',
                    'horizon-blend': 0.01,
                    'space-color': 'rgb(4, 4, 12)',
                    'star-intensity': 1.0 
                });

                // Adjust light for subtle snow illumination in the dark
                m.setLight({
                    anchor: 'viewport',
                    color: '#99bbee',
                    intensity: 0.2
                });
            });

            m.on('error', (e) => {
                console.error("Mapbox Internal Error:", e);
                // We keep the HUD active but log the error
            });

            // HQ Marker
            const hqEl = document.createElement('div');
            hqEl.className = 'hq-marker';
            hqEl.innerHTML = `
                <div class="relative flex items-center justify-center">
                    <div class="absolute w-6 h-6 bg-white/30 rounded-full animate-ping"></div>
                    <div class="w-3 h-3 bg-white rounded-full shadow-[0_0_15px_white] border border-black/20"></div>
                </div>
            `;
            new mapboxgl.Marker(hqEl)
                .setLngLat([hqCoords.lng, hqCoords.lat])
                .addTo(m);

        } catch (err: any) {
            console.error("Critical Mapping Failure:", err);
            setMapError(err.message || "WebGL/Mapbox Failure");
        }

        return () => {
            if (map.current) {
                map.current.remove();
            }
        };
    }, []);

    // Sync Events and Markers
    useEffect(() => {
        if (!map.current) return;
        const m = map.current;

        // Clear existing markers
        Object.values(markers.current).forEach(marker => marker.remove());
        markers.current = {};

        // Add Event Markers
        events.forEach(event => {
            if (!event.lat || !event.lng) return;

            const isSelected = selectedEvent?.id === event.id;
            const color = event.lineup?.length > 3 ? '#FF2D7A' : '#00F2FF';

            const el = document.createElement('div');
            el.className = `event-marker group ${isSelected ? 'selected' : ''}`;
            el.style.cursor = 'pointer';
            el.innerHTML = `
                <div class="relative flex items-center justify-center transition-transform duration-500 ${isSelected ? 'scale-150' : 'hover:scale-125'}">
                    <div class="radar-pulse absolute w-8 h-8 rounded-full border border-[${color}]" style="animation: radar-pulse 2s infinite"></div>
                    <div class="w-2.5 h-2.5 rounded-full bg-[${color}] shadow-[0_0_15px_${color}] border border-white/40"></div>
                </div>
            `;

            el.onclick = (e) => {
                e.stopPropagation();
                onPointClick(event);
            };

            const marker = new mapboxgl.Marker({ element: el })
                .setLngLat([event.lng, event.lat])
                .addTo(m);
            
            markers.current[event.id] = marker;
        });

    }, [events, selectedEvent]);

    // Fly-to selective logic
    useEffect(() => {
        if (selectedEvent && map.current) {
            map.current.flyTo({
                center: [selectedEvent.lng, selectedEvent.lat],
                zoom: 14,
                pitch: 45,
                duration: 3500,
                essential: true
            });
        } else if (map.current && !selectedEvent) {
            map.current.flyTo({
                zoom: 1.5,
                pitch: 0,
                duration: 2000
            });
        }
    }, [selectedEvent]);

    return (
        <div className="relative w-full h-full group bg-[#050505] overflow-hidden">
            {/* Visual Guard: Only show error if critical failure occurs */}
            {mapError ? (
                <div className="absolute inset-0 flex items-center justify-center z-50 p-8 text-center bg-black/80">
                    <div className="space-y-4 max-w-sm">
                        <div className="text-red-500 font-mono text-xs uppercase tracking-[0.3em]">Scanner System Failure</div>
                        <div className="text-white/60 text-sm font-light leading-relaxed">
                            {mapError}. Please verify WebGL support or Token permissions.
                        </div>
                    </div>
                </div>
            ) : (
                <div ref={mapContainer} className="absolute inset-0 w-full h-full" id="mapbox-radar-container" />
            )}
            
            {/* HUD Overlay Decors (Static, always visible for stability) */}
            <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/90 to-transparent pointer-events-none" />
            <div className="absolute top-6 left-6 pointer-events-none flex flex-col gap-1 z-10">
                <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#00F2FF] animate-pulse" />
                    <span className="text-[10px] font-mono text-white/40 tracking-[0.4em] uppercase">Tactical.Uplink.Online</span>
                </div>
                <div className="text-white font-black text-2xl italic tracking-tighter uppercase opacity-80 drop-shadow-lg">
                    {selectedEvent ? selectedEvent.name : "Global Scan"}
                </div>
            </div>

            {/* In-app CSS for Markers */}
            <style jsx global>{`
                .mapboxgl-canvas { outline: none !important; width: 100% !important; height: 100% !important; }
                .mapboxgl-ctrl-bottom-right, .mapboxgl-ctrl-bottom-left { display: none !important; }
                
                @keyframes radar-pulse {
                    0% { transform: scale(1); opacity: 0.8; }
                    100% { transform: scale(3.5); opacity: 0; }
                }
            `}</style>
        </div>
    );
};
