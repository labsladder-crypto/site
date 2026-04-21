/**
 * CinematicRadar.tsx
 * A high-end 2.5D interactive map with 3D tilt, photorealistic satellite imagery,
 * and intelligent de-cluttered labeling.
 */

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';

interface CinematicRadarProps {
    events: any[];
    selectedEvent: any | null;
    onPointClick: (event: any) => void;
    hqCoords: { lat: number; lng: number; name: string };
}

export const CinematicRadar: React.FC<CinematicRadarProps> = ({ events, selectedEvent, onPointClick, hqCoords }) => {
    const [isHovered, setIsHovered] = useState<string | null>(null);

    // Coordinate Projection (Equirectangular) - Normalized to percentage
    const project = (lat: number, lng: number) => {
        // Simple equirectangular projection for a flat world map image
        const x = ((lng + 180) / 360) * 100;
        const y = ((90 - lat) / 180) * 100;
        return { x, y };
    };

    const hqPos = useMemo(() => project(hqCoords.lat, hqCoords.lng), [hqCoords]);

    return (
        <div className="relative w-full h-full overflow-hidden bg-[#0A0C10] flex items-center justify-center p-8" style={{ perspective: "1500px" }}>
            
            {/* Cinematic Tilt Surface */}
            <motion.div 
                className="relative w-[180%] h-[180%] flex-shrink-0"
                initial={{ rotateX: 35, rotateZ: -5, scale: 0.8 }}
                animate={{ 
                    rotateX: 35, 
                    rotateZ: selectedEvent ? -2 : -5,
                    scale: selectedEvent ? 1.05 : 0.95
                }}
                transition={{ duration: 1.5, ease: "easeOut" }}
                style={{ transformStyle: "preserve-3d" }}
            >
                {/* Satellite Imagery Base */}
                <div 
                    className="absolute inset-0 rounded-2xl border border-white/10 shadow-2xl overflow-hidden"
                    style={{
                        backgroundImage: 'url(https://raw.githubusercontent.com/vasturiano/three-globe/master/example/img/earth-day.jpg)',
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        boxShadow: 'inset 0 0 100px rgba(0,0,0,0.8)'
                    }}
                >
                    {/* Atmospheric/Sun Overlay */}
                    <div className="absolute inset-0 bg-gradient-to-tr from-black/60 via-transparent to-white/10" />
                    
                    {/* HQ Marker */}
                    <div 
                        className="absolute pointer-events-none"
                        style={{ 
                            left: `${hqPos.x}%`, 
                            top: `${hqPos.y}%`,
                            transform: "translate(-50%, -50%)"
                        }}
                    >
                        <div className="w-4 h-4 rounded-full border-2 border-white bg-black animate-pulse shadow-[0_0_10px_white]" />
                        <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 whitespace-nowrap text-[8px] font-bold text-white uppercase tracking-widest opacity-60">
                            {hqCoords.name}
                        </div>
                    </div>

                    {/* Event Markers Cluster Control */}
                    {events.map((event) => {
                        const pos = project(event.lat, event.lng);
                        const isSelected = selectedEvent?.id === event.id;
                        const isPointHovered = isHovered === event.id;

                        return (
                            <div
                                key={event.id}
                                className="absolute cursor-pointer group"
                                style={{ 
                                    left: `${pos.x}%`, 
                                    top: `${pos.y}%`,
                                    zIndex: isSelected ? 50 : 10
                                }}
                                onMouseEnter={() => setIsHovered(event.id)}
                                onMouseLeave={() => setIsHovered(null)}
                                onClick={() => onPointClick(event)}
                            >
                                {/* The "Billboard" Container (Counter-rotates to stand upright) */}
                                <motion.div 
                                    className="relative flex flex-col items-center"
                                    animate={{ 
                                        rotateX: -35, // Corrects the 35deg tilt
                                        rotateZ: 5,   // Corrects the -5deg tilt
                                        y: isSelected ? -20 : 0,
                                        scale: isSelected ? 1.4 : 1
                                    }}
                                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                                >
                                    {/* Leading Line (Anti-Clutter Secret) */}
                                    <AnimatePresence>
                                        {(isSelected || isPointHovered) && (
                                            <motion.div 
                                                initial={{ height: 0, opacity: 0 }}
                                                animate={{ height: isSelected ? 80 : 50, opacity: 1 }}
                                                exit={{ height: 0, opacity: 0 }}
                                                className="w-px bg-gradient-to-t from-transparent via-[#00F2FF] to-[#00F2FF] mb-2"
                                            />
                                        )}
                                    </AnimatePresence>

                                    {/* Marker Dot */}
                                    <div className={`
                                        w-3.5 h-3.5 rounded-full border-2 transition-all duration-300
                                        ${isSelected 
                                            ? 'bg-[#00F2FF] border-white scale-125 shadow-[0_0_20px_#00F2FF]' 
                                            : 'bg-white/40 border-white/60 group-hover:border-white group-hover:bg-[#00F2FF]/80 group-hover:shadow-[0_0_10px_#00F2FF]'}
                                    `} />

                                    {/* HUD Card (Glassmorphism) */}
                                    <AnimatePresence>
                                        {(isSelected || isPointHovered) && (
                                            <motion.div
                                                initial={{ opacity: 0, scale: 0.9, y: 10 }}
                                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                                exit={{ opacity: 0, scale: 0.9, y: 5 }}
                                                className="absolute bottom-full mb-4 px-4 py-3 rounded-xl bg-black/80 backdrop-blur-2xl border border-white/20 shadow-2xl min-w-[180px]"
                                            >
                                                <div className="text-[9px] font-bold text-[#00F2FF] uppercase tracking-[0.2em] mb-2 flex items-center gap-2">
                                                    <div className="w-1.5 h-1.5 rounded-full bg-[#00F2FF] animate-pulse" />
                                                    Event Intel
                                                </div>
                                                <div className="text-white text-base font-bold truncate tracking-tight mb-0.5">
                                                    {event.name}
                                                </div>
                                                <div className="text-white/40 text-[10px] uppercase font-medium">
                                                    {event.city}, {event.state}
                                                </div>
                                                
                                                {/* Meta Info Decor */}
                                                <div className="mt-3 pt-3 border-t border-white/5 flex items-center justify-between text-[8px] text-white/20 font-mono">
                                                    <span>COORDS: {event.lat.toFixed(2)}, {event.lng.toFixed(2)}</span>
                                                    <ArrowUpRight className="w-2.5 h-2.5 opacity-50" />
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </motion.div>
                            </div>
                        );
                    })}
                </div>
            </motion.div>

            {/* Cinematic Overlay Frame */}
            <div className="absolute inset-0 pointer-events-none ring-[64px] ring-black/20" />
            
            {/* Mission Info HUD */}
            <div className="absolute top-12 left-12 flex flex-col gap-1.5 pointer-events-none">
                <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-[#00F2FF] animate-pulse" />
                    <span className="text-[11px] font-mono text-white/50 tracking-[0.4em] uppercase">Tactical.View.Alpha</span>
                </div>
                <div className="text-white font-black text-2xl tracking-tighter uppercase italic drop-shadow-2xl">
                    {selectedEvent ? selectedEvent.name : "Satellite Uplink Active"}
                </div>
            </div>

            {/* Scale/Compass UI */}
            <div className="absolute bottom-12 right-12 text-right pointer-events-none">
                <div className="text-[10px] font-mono text-white/30 uppercase mb-4 tracking-widest">Target Selection: {selectedEvent ? "Locked" : "Standby"}</div>
                <div className="w-48 h-px bg-gradient-to-l from-white/20 via-white/5 to-transparent" />
            </div>

            {/* Corner Bracket Decors */}
            <div className="absolute top-8 left-8 w-4 h-4 border-t-2 border-l-2 border-[#00F2FF]/40 pointer-events-none" />
            <div className="absolute top-8 right-8 w-4 h-4 border-t-2 border-r-2 border-[#00F2FF]/40 pointer-events-none" />
            <div className="absolute bottom-8 left-8 w-4 h-4 border-b-2 border-l-2 border-[#00F2FF]/40 pointer-events-none" />
            <div className="absolute bottom-8 right-8 w-4 h-4 border-b-2 border-r-2 border-[#00F2FF]/40 pointer-events-none" />
        </div>
    );
};
