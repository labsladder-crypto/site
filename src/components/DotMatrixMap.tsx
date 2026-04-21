import React, { useMemo } from 'react';
import { motion } from 'framer-motion';

interface DotMatrixMapProps {
    events: any[];
    selectedEvent: any | null;
    onPointClick: (event: any) => void;
    hqCoords: { lat: number; lng: number };
}

// Minimalist world points (simplified grid)
// This is a stylistic representation of the world as dots.
const WORLD_DOTS = [
    // North America
    { x: 15, y: 20 }, { x: 18, y: 18 }, { x: 20, y: 15 }, { x: 22, y: 12 }, { x: 25, y: 15 },
    { x: 12, y: 25 }, { x: 15, y: 28 }, { x: 18, y: 30 }, { x: 22, y: 28 }, { x: 25, y: 25 },
    { x: 10, y: 35 }, { x: 14, y: 38 }, { x: 18, y: 40 }, { x: 22, y: 38 }, { x: 26, y: 35 },
    // South America
    { x: 30, y: 55 }, { x: 32, y: 60 }, { x: 35, y: 65 }, { x: 38, y: 70 }, { x: 35, y: 75 },
    { x: 32, y: 80 }, { x: 34, y: 85 }, { x: 36, y: 90 },
    // Europe
    { x: 45, y: 15 }, { x: 48, y: 12 }, { x: 50, y: 15 }, { x: 52, y: 18 }, { x: 55, y: 15 },
    { x: 48, y: 22 }, { x: 50, y: 25 }, { x: 52, y: 28 }, { x: 55, y: 25 },
    // Africa
    { x: 45, y: 45 }, { x: 48, y: 42 }, { x: 50, y: 45 }, { x: 52, y: 48 }, { x: 55, y: 50 },
    { x: 45, y: 55 }, { x: 48, y: 58 }, { x: 50, y: 60 }, { x: 52, y: 62 }, { x: 55, y: 65 },
    { x: 50, y: 70 }, { x: 52, y: 75 }, { x: 54, y: 80 },
    // Asia
    { x: 65, y: 15 }, { x: 70, y: 12 }, { x: 75, y: 15 }, { x: 80, y: 18 }, { x: 85, y: 20 },
    { x: 65, y: 25 }, { x: 70, y: 28 }, { x: 75, y: 30 }, { x: 80, y: 32 }, { x: 85, y: 35 },
    { x: 65, y: 40 }, { x: 70, y: 42 }, { x: 75, y: 45 }, { x: 80, y: 48 }, { x: 85, y: 45 },
    { x: 70, y: 55 }, { x: 75, y: 58 }, { x: 80, y: 60 },
    // Oceania
    { x: 85, y: 75 }, { x: 88, y: 78 }, { x: 90, y: 82 }, { x: 92, y: 78 },
];

/**
 * DotMatrixMap: A high-end agency style world representation.
 * Completely custom SVG grid with interactive event markers and glowing arcs.
 */
export const DotMatrixMap: React.FC<DotMatrixMapProps> = ({ events, selectedEvent, onPointClick, hqCoords }) => {
    // Map Lat/Lng to SVG Coordinate Space (0-100)
    // Simplified projection for the dot matrix aesthetic
    const project = (lat: number, lng: number) => {
        const x = (lng + 180) * (100 / 360);
        const y = (90 - lat) * (100 / 180);
        return { x, y };
    };

    const hqPos = useMemo(() => project(hqCoords.lat, hqCoords.lng), [hqCoords]);

    return (
        <div className="w-full h-full relative bg-brand-dark/50 backdrop-blur-sm overflow-hidden flex items-center justify-center">
            <svg
                viewBox="0 0 100 100"
                className="w-full h-full max-h-[80vh] preserve-3d"
                xmlns="http://www.w3.org/2000/svg"
            >
                {/* Background Grid Dots (The Matrix) */}
                <g opacity="0.1">
                    {Array.from({ length: 40 }).map((_, i) => 
                        Array.from({ length: 40 }).map((_, j) => (
                            <circle
                                key={`${i}-${j}`}
                                cx={i * 2.5}
                                cy={j * 2.5}
                                r="0.15"
                                fill="currentColor"
                                className="text-white"
                            />
                        ))
                    )}
                </g>

                {/* Landmass Dots (Static representation) */}
                {/* In a real implementation, we'd use a GeoJSON point grid, 
                    but for this agency-wow factor, a stylized scattered grid works great. */}
                <g opacity="0.3">
                    {WORLD_DOTS.map((dot, i) => (
                        <motion.circle
                            key={`land-${i}`}
                            cx={dot.x}
                            cy={dot.y}
                            r="0.4"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: i * 0.005 }}
                            fill="currentColor"
                            className="text-brand-cyan/40"
                        />
                    ))}
                </g>

                {/* Connection Arcs (The Radial Energy) */}
                <g>
                    {events.map((event, i) => {
                        const pos = project(event.lat, event.lng);
                        return (
                            <motion.path
                                key={`arc-${event.id}`}
                                d={`M ${hqPos.x} ${hqPos.y} Q ${(hqPos.x + pos.x) / 2} ${(hqPos.y + pos.y) / 2 - 10} ${pos.x} ${pos.y}`}
                                fill="none"
                                stroke={selectedEvent?.id === event.id ? "#FF2D7A" : "#00F2FF"}
                                strokeWidth="0.2"
                                opacity="0.4"
                                initial={{ pathLength: 0 }}
                                animate={{ pathLength: 1 }}
                                transition={{ duration: 1.5, delay: i * 0.1 }}
                            />
                        );
                    })}
                </g>

                {/* Event Markers (Glowing Pulse) */}
                {events.map((event) => {
                    const pos = project(event.lat, event.lng);
                    const isSelected = selectedEvent?.id === event.id;
                    const color = event.lineup?.length > 3 ? "#FF2D7A" : "#00F2FF";

                    return (
                        <g key={`marker-${event.id}`} className="cursor-pointer" onClick={() => onPointClick(event)}>
                            {/* Pulse Rings */}
                            <motion.circle
                                cx={pos.x}
                                cy={pos.y}
                                r="1.5"
                                stroke={color}
                                strokeWidth="0.1"
                                fill="none"
                                animate={{ scale: [1, 2.5], opacity: [0.6, 0] }}
                                transition={{ repeat: Infinity, duration: 2 }}
                            />
                            {/* Core Point */}
                            <circle
                                cx={pos.x}
                                cy={pos.y}
                                r={isSelected ? "0.8" : "0.5"}
                                fill={color}
                                className="transition-all duration-300"
                                style={{ filter: `blur(${isSelected ? '0.5px' : '0px'})` }}
                            />
                            {/* Label (if selected) */}
                            {isSelected && (
                                <motion.text
                                    x={pos.x}
                                    y={pos.y - 3}
                                    textAnchor="middle"
                                    fontSize="1.5"
                                    fontWeight="bold"
                                    fill="white"
                                    initial={{ opacity: 0, y: pos.y - 1 }}
                                    animate={{ opacity: 1, y: pos.y - 3 }}
                                    className="pointer-events-none uppercase tracking-tighter"
                                >
                                    {event.name}
                                </motion.text>
                            )}
                        </g>
                    );
                })}

                {/* HQ Marker */}
                <g>
                    <circle cx={hqPos.x} cy={hqPos.y} r="0.6" fill="white" />
                    <circle cx={hqPos.x} cy={hqPos.y} r="1.2" stroke="white" strokeWidth="0.1" fill="none" />
                </g>
            </svg>

            {/* Viewport Info Overlay */}
            <div className="absolute top-6 left-6 flex items-center gap-3">
                <div className="w-2 h-2 rounded-full bg-brand-cyan animate-pulse" />
                <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40">Global Terminal Active</span>
            </div>
        </div>
    );
};
