/**
 * Ladder Labs Event Radar — Supabase Real-time + Precise Geocoding
 * Optimized for Mobile (App-like experience) and Desktop (Premium Interface).
 */

import { MapboxGlobe } from "./MapboxGlobe";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { MapPin, Calendar, Instagram, Plus, Trash2, Edit3, Save, X, List, ExternalLink, ArrowRight, Search, Loader, Lock, Map as MapIcon, ChevronUp, ChevronDown, User, Filter, Users, Globe as GlobeIcon, Sparkles, Bot } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { allArtists } from "../App";
import { supabase } from "../lib/supabase";
import StudioBackground from "./StudioBackground";
import { AIChatInterface } from "./AIAssistant";
import { geocodeCEP, geocodeAddress } from "../lib/geocoding";

// ─── Types ──────────────────────────────────────────────────────────────────
export interface ManualEvent {
    id: string;
    name: string;
    promoter: string;
    city: string;
    state: string;
    lat: number;
    lng: number;
    date: string;
    instagram: string;
    genres: string[];
    lineup: string[];
    notes: string;
    time?: string;
    performance_time?: string;
    address?: string;
    description?: string;
}

// Brazil focus for initial load
const BRAZIL_CENTER = { lat: -14.235, lng: -51.925, altitude: 2.0 };
const LADDER_HQ = { lat: -21.1767, lng: -47.8208, name: "Ladder HQ" };

const pulsingStyle = `
  @keyframes radarPulse {
    0% { transform: scale(1); opacity: 0.8; }
    70% { transform: scale(3.5); opacity: 0; }
    100% { transform: scale(1); opacity: 0; }
  }
    width: 4px;
    height: 4px;
    background-color: #00F2FF;
    border-radius: 50%;
    position: relative;
    box-shadow: 0 0 12px #00F2FF, 0 0 20px #00F2FF66;
  }
  .radar-ring {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 100%;
    height: 100%;
    border: 0.5px solid #00F2FF;
    border-radius: 50%;
    animation: radarPulse 2.5s infinite ease-out;
    pointer-events: none;
  }
  .radar-ring-2 {
    animation-delay: 0.6s !important;
  }
  .radar-ring-3 {
    animation-delay: 1.2s !important;
  }
`;

const EMPTY_FORM = {
    name: "",
    promoter: "",
    city: "",
    state: "SP",
    date: "",
    instagram: "",
    genres: [] as string[],
    lineup: [] as string[],
    notes: "",
};

// Helper for robust date formatting (DD/MM/YYYY)
const formatDatePT = (dateStr: string) => {
    if (!dateStr) return "";
    const [year, month, day] = dateStr.split("-");
    return `${day}/${month}/${year}`;
};

// ─── Main Component ──────────────────────────────────────────────────────────
export default function EventRadar({
    t,
    isAuthorized = false,
    onGateRequest,
}: {
    t: any;
    isAuthorized?: boolean;
    onGateRequest?: () => void;
}) {
    const [events, setEvents] = useState<ManualEvent[]>([]);
    const [isLoaded, setIsLoaded] = useState(false);
    const [addMode, setAddMode] = useState(false);
    const [entryMethod, setEntryMethod] = useState<"manual" | "ai">("manual");
    const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null); // To handle 2-step deletion
    const [pending, setPending] = useState<{ lat: number; lng: number } | null>(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [view, setView] = useState<"list" | "form" | null>(null);
    const [selectedEvent, setSelectedEvent] = useState<ManualEvent | null>(null);
    const [artistFilter, setArtistFilter] = useState<string | null>(null);
    const [showArtistSearch, setShowArtistSearch] = useState(false);
    const [geocoding, setGeocoding] = useState(false);
    const [geocodeError, setGeocodeError] = useState<string | null>(null);
    const [flyTo, setFlyTo] = useState<{ lat: number | null; lng: number | null; zoom?: number }>({ lat: null, lng: null });
    const [currentView, setCurrentView] = useState<"map" | "artists">("map");
    const [isMobile, setIsMobile] = useState(false);
    const [authModalId, setAuthModalId] = useState<string | null>(null);
    const [authAction, setAuthAction] = useState<"delete" | "edit" | null>(null);
    const [authPassword, setAuthPassword] = useState("");
    const [authError, setAuthError] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const globeRef = useRef<any>();

    // States for Globe interaction
    const BRAZIL_STATES = [
        "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT",
        "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
    ];

    // Filtered events for the map
    const filteredEvents = useMemo(() => {
        if (!artistFilter) return events;
        const search = artistFilter.toUpperCase();
        return events.filter(e => e.lineup?.some(l => l.toUpperCase() === search));
    }, [events, artistFilter]);

    // Responsive detection
    useEffect(() => {
        const check = () => setIsMobile(window.innerWidth < 1024);
        check();
        window.addEventListener("resize", check);
        return () => window.removeEventListener("resize", check);
    }, []);

    // Supabase real-time
    useEffect(() => {
        setIsLoaded(true);
        supabase
            .from("events")
            .select("*")
            .order("date", { ascending: true })
            .then(({ data, error }) => {
                if (!error && data) setEvents(data as ManualEvent[]);
            });

        const channel = supabase
            .channel("events-realtime")
            .on("postgres_changes", { event: "INSERT", schema: "public", table: "events" }, (payload) => {
                setEvents((prev) => {
                    if (prev.find((e) => e.id === payload.new.id)) return prev;
                    return [...prev, payload.new as ManualEvent].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
                });
            })
            .on("postgres_changes", { event: "UPDATE", schema: "public", table: "events" }, (payload) => {
                setEvents((prev) => prev.map((e) => e.id === payload.new.id ? payload.new as ManualEvent : e)
                    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()));
            })
            .on("postgres_changes", { event: "DELETE", schema: "public", table: "events" }, (payload) => {
                setEvents((prev) => prev.filter((e) => e.id !== payload.old.id));
            })
            .subscribe();

        return () => { supabase.removeChannel(channel); };
    }, []);

    const handleMapClick = useCallback((lat: number, lng: number) => {
        setPending({ lat, lng });
        setForm(EMPTY_FORM);
        setView("form");
        setAddMode(false);
        setGeocodeError(null);
    }, []);

    const handleGeocode = async () => {
        const addr = form.address.trim();
        if (!addr) return;
        setGeocoding(true);
        setGeocodeError(null);

        let result: { lat: number; lng: number; city?: string; state?: string } | null = null;
        if (/^\d{5}-?\d{3}$/.test(addr)) {
            result = await geocodeCEP(addr);
        } else {
            result = await geocodeAddress(addr);
        }

        setGeocoding(false);
        if (!result) {
            setGeocodeError("Local não encontrado. Tente um endereço completo ou CEP.");
            return;
        }

        setPending({ lat: result.lat, lng: result.lng });
        setFlyTo({ lat: result.lat, lng: result.lng, zoom: 12 });

        const updates: Partial<typeof form> = {};
        if (result.city && !form.city) updates.city = result.city;
        if (result.state && !form.state) updates.state = result.state as string;

        if (Object.keys(updates).length > 0) setForm(f => ({ ...f, ...updates }));
        setView("form");
    };

    const handleSave = async () => {
        if (!pending || !form.name.trim() || !form.city.trim()) return;
        
        // Consolidate extra info into notes if not already there
        let finalNotes = form.notes || "";
        if (form.address && !finalNotes.includes(form.address)) {
            finalNotes = (finalNotes ? finalNotes + " | " : "") + `Local: ${form.address}`;
        }
        if (form.performance_time && !finalNotes.includes(form.performance_time)) {
            finalNotes = (finalNotes ? finalNotes + " | " : "") + `Time: ${form.performance_time}`;
        }

        const payload = {
            name: form.name,
            promoter: form.promoter || "Ladder Labs",
            city: form.city,
            state: form.state,
            lat: pending.lat,
            lng: pending.lng,
            date: form.date,
            lineup: form.lineup,
            genres: form.genres,
            instagram: form.instagram,
            notes: finalNotes,
        };

        if (editingId) {
            // console.log("Strategic Update (Delete + Re-insert) for event:", editingId);
            
            // Step 1: Delete the old version (permitted by RLS)
            const { error: delError } = await supabase
                .from("events")
                .delete()
                .eq("id", editingId);
            
            if (delError) {
                console.error("Update Step 1 (Delete) Error:", delError.message);
                alert(`Erro ao atualizar (fase 1): ${delError.message}`);
                return;
            }

            // Step 2: Insert the new version (permitted by RLS)
            const { data, error: insError } = await supabase
                .from("events")
                .insert([payload])
                .select();
            
            if (insError) {
                console.error("Update Step 2 (Insert) Error:", insError.message);
                alert(`Erro ao atualizar (fase 2): ${insError.message}`);
                // Note: The old record is gone, but we failed to insert the new one
                return;
            }

            if (data && data[0]) {
                const updatedEvent = data[0] as ManualEvent;
                // Remove old event and add new one to local state
                setEvents(prev => [...prev.filter(e => e.id !== editingId), updatedEvent].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()));
            }
        } else {
            // console.log("Inserting new event");
            const { data, error } = await supabase
                .from("events")
                .insert([payload])
                .select();
            
            if (error) {
                console.error("Insert Error:", error.message);
                alert(`Erro ao criar evento: ${error.message}`);
                return;
            }

            if (data && data[0]) {
                const newEvent = data[0] as ManualEvent;
                setEvents(prev => [...prev, newEvent].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()));
            }
        }

        setPending(null);
        setForm(EMPTY_FORM);
        setEditingId(null);
        setFlyTo({ lat: null, lng: null });
        setView("list");
        setGeocodeError(null);
    };

    const handleStartEdit = (event: ManualEvent) => {
        // If not authorized, ask for password first
        if (!isAuthorized) {
            setAuthModalId(event.id);
            setAuthAction("edit");
            setAuthPassword("");
            setAuthError(false);
            return;
        }

        setForm({
            name: event.name || "",
            promoter: event.promoter || "",
            city: event.city || "",
            state: event.state || "SP",
            date: event.date || "",
            instagram: event.instagram || "",
            genres: event.genres || [],
            lineup: event.lineup || [],
            notes: event.notes || "",
            address: event.address || "",
            performance_time: event.performance_time || "",
            time: event.time || "",
            description: event.description || "",
        } as any);

        setPending({ lat: event.lat, lng: event.lng });
        setEditingId(event.id);
        setView("form");
        setAddMode(false);
    };

    const handleDelete = async (id: string) => {
        // If authorized (admin mode or already entered password), proceed with the standard 2-step confirm
        if (isAuthorized) {
            if (deleteConfirm !== id) {
                setDeleteConfirm(id);
                setTimeout(() => setDeleteConfirm(prev => prev === id ? null : prev), 3000);
                return;
            }
            // If already confirmed (clicked second time), execute deletion
            await executeDeletion(id);
            return;
        }
        
        // If NOT authorized, always open the custom auth modal
        setAuthModalId(id);
        setAuthAction("delete");
        setAuthPassword("");
        setAuthError(false);
    };

    const executeDeletion = async (id: string) => {
        try {
            console.log("Executing deletion for event ID:", id);
            const { error } = await supabase
                .from("events")
                .delete()
                .eq("id", id);
            
            if (error) throw error;
            
            setEvents(prev => prev.filter(e => e.id !== id));
            setSelectedEvent(null);
            setDeleteConfirm(null);
            setAuthModalId(null); // Just in case it was called from modal
            console.log("Event deleted successfully");
        } catch (error) {
            console.error("Delete Error:", error);
            alert("Erro ao remover evento. Verifique a conexão.");
        }
    };

    const handleAuthConfirm = async () => {
        if (authPassword === "ravenaescada") {
            if (authModalId) {
                const targetEvent = events.find(e => e.id === authModalId);
                
                if (authAction === "delete") {
                    await executeDeletion(authModalId);
                } else if (authAction === "edit" && targetEvent) {
                    setAuthModalId(null); // Close before proceeding
                    handleStartEdit(targetEvent);
                }
            }
            setAuthModalId(null);
            setAuthAction(null);
            setAuthPassword("");
            setAuthError(false);
        } else {
            console.warn("Invalid password attempt");
            setAuthError(true);
        }
    };

    const handleCancel = () => {
        setPending(null);
        setForm(EMPTY_FORM);
        setFlyTo({ lat: null, lng: null });
        setGeocodeError(null);
        setView(null);
        setAddMode(false);
        setEditingId(null);
    };

    // Arcs for the globe (connecting HQ to events)
    const arcs = useMemo(() => {
        return events.map(event => ({
            startLat: LADDER_HQ.lat,
            startLng: LADDER_HQ.lng,
            endLat: event.lat,
            endLng: event.lng,
            color: ["#00F2FF", "#FF2D7A"]
        }));
    }, [events]);

    return (
        <section id="radar" className="py-24 md:py-32 relative bg-brand-dark overflow-hidden">
            <style>{pulsingStyle}</style>
            {/* Background elements */}
            <div className="absolute top-0 left-0 w-full h-full pointer-events-none opacity-20">
                <div className="absolute top-1/4 -left-20 w-80 h-80 bg-brand-cyan/20 blur-[120px] rounded-full" />
                <div className="absolute bottom-1/4 -right-20 w-80 h-80 bg-brand-pink/20 blur-[120px] rounded-full" />
            </div>

            <div className="container mx-auto px-4 md:px-6 relative z-10">
                {/* Header */}
                <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    className="text-center mb-10 md:mb-16"
                >
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-cyan/5 border border-brand-cyan/20 mb-6">
                        <span className="w-2 h-2 rounded-full bg-brand-cyan animate-pulse" />
                        <span className="text-brand-cyan text-[10px] font-bold uppercase tracking-[0.3em]">{t.tag}</span>
                    </div>
                    <h2 className="font-display text-4xl md:text-6xl font-black tracking-tighter mb-4 text-white">
                        EVENT <span className="text-gradient">RADAR</span>
                    </h2>
                    <p key={events.length} className="text-white/40 text-[10px] md:text-sm uppercase tracking-[0.4em] font-medium">
                        ✦ {t.mappedEvents(events.length)} ✦
                    </p>
                </motion.div>

                {/* Main Radar Layout */}
                <div className="relative rounded-[40px] overflow-hidden border border-white/10 shadow-3xl bg-[#0B0B0F] h-[700px] lg:h-[750px] group">
                    {/* The Map Component */}
                    <AnimatePresence mode="wait">
                        {currentView === "map" ? (
                            <motion.div
                                key="map-view"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className={`absolute inset-0 transition-all duration-700 ${view || selectedEvent ? "scale-105 blur-sm" : "scale-100 blur-0"}`}
                            >
                                {isLoaded && (
                                    <MapboxGlobe
                                        events={filteredEvents}
                                        selectedEvent={selectedEvent}
                                        onPointClick={(point: any) => setSelectedEvent(point)}
                                        hqCoords={LADDER_HQ}
                                    />
                                )}
                            </motion.div>
                        ) : (
                            <motion.div
                                key="artists-view"
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                className="absolute inset-0 z-[500] bg-[#0E0E14] overflow-y-auto override-scrollbar flex flex-col p-6 md:p-12"
                            >
                                <div className="flex justify-between items-center mb-8">
                                    <h3 className="text-2xl md:text-3xl font-black text-white uppercase tracking-tighter">OUR <span className="text-gradient">ROSTER</span></h3>
                                    <button
                                        onClick={() => setCurrentView("map")}
                                        className="px-6 py-2 rounded-full border border-white/10 text-white/50 text-[10px] font-bold uppercase tracking-widest hover:border-white/30 transition-all"
                                    >
                                        Back to Radar
                                    </button>
                                </div>

                                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 pb-20">
                                    {allArtists.map((artist, idx) => {
                                        const eventCount = events.filter(e => e.lineup?.includes(artist.name)).length;
                                        return (
                                            <motion.div
                                                key={artist.name}
                                                initial={{ opacity: 0, y: 20 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ delay: idx * 0.05 }}
                                                onClick={() => {
                                                    setArtistFilter(artist.name);
                                                    setCurrentView("map");
                                                    setView("list");
                                                }}
                                                className="group relative h-40 md:h-64 rounded-3xl overflow-hidden cursor-pointer border border-white/5 hover:border-brand-cyan/50 transition-all"
                                            >
                                                <img src={artist.image} alt={artist.name} className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                                                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent opacity-60 group-hover:opacity-80 transition-opacity" />
                                                
                                                <div className="absolute inset-x-0 bottom-0 p-4 md:p-6 transform translate-y-2 group-hover:translate-y-0 transition-transform">
                                                    <p className="text-[8px] font-black text-brand-cyan uppercase tracking-[0.2em] mb-1">{artist.genre}</p>
                                                    <h4 className="text-lg md:text-2xl font-black text-white uppercase leading-none tracking-tighter">{artist.name}</h4>
                                                    
                                                    {eventCount > 0 && (
                                                        <div className="mt-2 flex items-center gap-1.5">
                                                            <div className="w-1.5 h-1.5 rounded-full bg-brand-cyan animate-pulse" />
                                                            <span className="text-[10px] font-bold text-white/50">{eventCount} TOUR DATES</span>
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all">
                                                    <ArrowRight size={14} className="text-white" />
                                                </div>
                                            </motion.div>
                                        );
                                    })}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Desktop Toolbar (Top Right) */}
                    {!isMobile && (
                        <div className="absolute top-6 right-6 flex flex-col gap-3 z-[1000]">
                            <button
                                onClick={() => {
                                    setArtistFilter(null);
                                    setView(view === "list" ? null : "list");
                                }}
                                className={`flex items-center gap-3 px-6 py-4 rounded-2xl backdrop-blur-xl border transition-all ${view === "list" && !artistFilter ? "bg-white text-brand-dark border-white" : "bg-black/60 border-white/10 text-white hover:border-white/30"}`}
                            >
                                <List size={18} />
                                <span className="text-[11px] font-black uppercase tracking-widest">{t.viewList(events.length)}</span>
                            </button>
                            <button
                                onClick={() => {
                                    setCurrentView(currentView === "artists" ? "map" : "artists");
                                }}
                                className={`flex items-center gap-3 px-6 py-4 rounded-2xl backdrop-blur-xl border transition-all ${currentView === "artists" ? "bg-brand-pink text-white border-brand-pink shadow-[0_0_30px_rgba(255,45,122,0.3)]" : "bg-black/60 border-white/10 text-white hover:border-white/30"}`}
                            >
                                <Users size={18} />
                                <span className="text-[11px] font-black uppercase tracking-widest">{currentView === "artists" ? "Back to Map" : "Artists"}</span>
                            </button>
                            <button
                                onClick={() => {
                                    if (!isAuthorized) {
                                        onGateRequest?.();
                                        return;
                                    }
                                    setAddMode(true);
                                    setView("form");
                                    setEntryMethod("manual");
                                }}
                                className="flex items-center gap-3 px-6 py-4 rounded-2xl bg-brand-cyan text-brand-dark border border-brand-cyan shadow-[0_0_30px_rgba(0,242,255,0.3)] hover:scale-105 transition-all"
                            >
                                <Plus size={18} />
                                <span className="text-[11px] font-black uppercase tracking-widest">Add Event</span>
                            </button>
                        </div>
                    )}

                    {/* Mobile Floating Buttons - THREE BUTTONS VERSION */}
                    {isMobile && !view && !selectedEvent && (
                        <div className="absolute bottom-10 left-0 right-0 flex justify-center gap-2 z-[1000] px-4">
                            <button
                                onClick={() => {
                                    if (!isAuthorized) {
                                        onGateRequest?.();
                                        return;
                                    }
                                    setCurrentView("map");
                                    setAddMode(true);
                                    setView("form");
                                    setEntryMethod("ai");
                                }}
                                className="flex-1 flex flex-col items-center justify-center gap-1 bg-brand-cyan border-brand-cyan text-brand-dark py-4 rounded-3xl"
                            >
                                <Sparkles size={18} />
                                <span className="text-[8px] font-bold uppercase tracking-widest px-1">Add AI</span>
                            </button>
                            <button
                                onClick={() => {
                                    setCurrentView("map");
                                    setView("list");
                                }}
                                className="flex-[0.9] flex flex-col items-center justify-center gap-1 bg-black/80 backdrop-blur-xl border border-white/10 text-white py-4 rounded-3xl"
                            >
                                <List size={18} className="text-white/70" />
                                <span className="text-[8px] font-bold uppercase tracking-widest px-1">Eventos</span>
                            </button>
                            <button
                                onClick={() => {
                                    if (!isAuthorized) { onGateRequest?.(); return; }
                                    setAddMode(true);
                                    setEntryMethod("manual");
                                    setView("form");
                                }}
                                className="flex-1 flex flex-col items-center justify-center gap-1 bg-brand-cyan text-brand-dark py-4 rounded-3xl shadow-xl active:scale-95 transition-transform"
                            >
                                <Plus size={18} />
                                <span className="text-[8px] font-bold uppercase tracking-widest px-1">Adicionar</span>
                            </button>
                        </div>
                    )}

                    {/* Overlays (Side Panels / Bottom Sheets) */}
                    <AnimatePresence>
                        {/* LIST PANEL */}
                        {view === "list" && (
                            <motion.div
                                initial={isMobile ? { y: "100%" } : { x: "100%" }}
                                animate={isMobile ? { y: 0 } : { x: 0 }}
                                exit={isMobile ? { y: "100%" } : { x: "100%" }}
                                transition={{ type: "spring", damping: 30, stiffness: 200 }}
                                className={`absolute z-[2000] bg-[#0E0E14]/95 backdrop-blur-2xl shadow-3xl flex flex-col ${isMobile ? "inset-x-0 bottom-0 top-[15%] rounded-t-[40px] border-t border-white/10" : "inset-y-0 right-0 w-[420px] border-l border-white/10"}`}
                            >
                                {isMobile && <div className="w-12 h-1.5 bg-white/10 rounded-full mx-auto mt-4 mb-2" onClick={() => setView(null)} />}
                                <div className="p-8 pb-4">
                                    <div className="flex justify-between items-center mb-6">
                                        <h3 className="text-xl font-bold text-white uppercase tracking-tighter">Event List</h3>
                                        <button onClick={() => setView(null)} className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 transition-colors">
                                            <X size={20} className="text-white/50" />
                                        </button>
                                    </div>

                                    {/* ARTIST FILTER GRID */}
                                    <div className="mb-6">
                                        <div className="flex items-center justify-between mb-4">
                                            <h4 className="text-[9px] font-black uppercase tracking-[0.3em] text-white/30 flex items-center gap-2">
                                                <Filter size={10} /> Filter by Artist
                                            </h4>
                                            {artistFilter && (
                                                <button onClick={() => setArtistFilter(null)} className="text-[9px] font-bold text-brand-cyan uppercase">Clear</button>
                                            )}
                                        </div>
                                        <div className="flex gap-3 overflow-x-auto pb-2 override-scrollbar snap-x">
                                            {allArtists.filter(a => events.some(e => e.lineup?.includes(a.name))).map(artist => (
                                                <button
                                                    key={artist.name}
                                                    onClick={() => setArtistFilter(artistFilter === artist.name ? null : artist.name)}
                                                    className={`relative snap-start shrink-0 transition-all ${artistFilter === artist.name ? "ring-2 ring-brand-cyan ring-offset-4 ring-offset-[#0B0B0F] scale-105" : "opacity-40 hover:opacity-100"}`}
                                                >
                                                    <img src={artist.image} alt="" className="w-12 h-12 rounded-xl object-cover" />
                                                    <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-brand-dark flex items-center justify-center border border-white/10">
                                                        <span className="text-[8px] font-bold text-white">{events.filter(e => e.lineup?.includes(artist.name)).length}</span>
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex-1 overflow-y-auto p-6 pt-0 space-y-3 override-scrollbar">
                                    {filteredEvents.length === 0 ? (
                                        <div className="text-center py-20 opacity-20">
                                            <Search size={40} className="mx-auto mb-4" />
                                            <p className="text-xs uppercase font-bold tracking-widest">No matching dates</p>
                                        </div>
                                    ) : (
                                        filteredEvents.map(event => (
                                            <div
                                                key={event.id}
                                                onClick={() => { 
                                                    setSelectedEvent(null); // Clear selected first for clean transition
                                                    setTimeout(() => setSelectedEvent(event), 0);
                                                    setFlyTo({ lat: event.lat, lng: event.lng, zoom: 12 }); 
                                                    if (isMobile) setView(null); 
                                                }}
                                                className="p-5 rounded-3xl bg-white/10 border border-white/10 hover:border-brand-cyan/40 hover:bg-white/[0.12] transition-all cursor-pointer group relative"
                                            >
                                                <div className="flex justify-between items-start">
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-2 flex-wrap mb-1">
                                                            <div className="flex flex-wrap gap-1">
                                                                {event.lineup?.map(name => (
                                                                    <span key={name} className="text-[7px] font-black px-1.5 py-0.5 rounded bg-brand-pink/20 border border-brand-pink/30 text-brand-pink uppercase tracking-tighter">
                                                                        {name}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                            <h4 className="text-white font-bold text-base uppercase tracking-tight group-hover:text-brand-cyan transition-colors">{event.name}</h4>
                                                        </div>
                                                        <p className="text-[10px] text-white/40 font-mono uppercase tracking-widest flex items-center gap-1">
                                                            <MapPin size={10} /> {event.city}, {event.state} ✦ <Calendar size={10} /> {formatDatePT(event.date)}
                                                        </p>
                                                    </div>
                                                    <div className="flex items-center gap-2 ml-4">
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleStartEdit(event);
                                                            }}
                                                            className="p-2 rounded-xl bg-white/10 text-white/50 opacity-40 group-hover:opacity-100 hover:bg-white hover:text-brand-dark transition-all"
                                                            title="Editar evento"
                                                        >
                                                            <Edit3 size={14} />
                                                        </button>
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleDelete(event.id);
                                                            }}
                                                            className={`p-2 rounded-xl transition-all ${
                                                                deleteConfirm === event.id 
                                                                ? "bg-red-500 text-white animate-pulse scale-110" 
                                                                : "bg-red-500/10 text-red-500 opacity-40 group-hover:opacity-100 hover:bg-red-500 hover:text-white"
                                                            }`}
                                                            title="Excluir evento"
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                        <ArrowRight size={16} className="text-white/20 group-hover:translate-x-1 group-hover:text-brand-cyan transition-all" />
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </motion.div>
                        )}

                        {/* DETAIL BOX */}
                        {selectedEvent && (
                            <motion.div
                                initial={isMobile ? { y: "100%" } : { scale: 0.9, opacity: 0 }}
                                animate={isMobile ? { y: 0 } : { scale: 1, opacity: 1 }}
                                exit={isMobile ? { y: "100%" } : { scale: 0.9, opacity: 0 }}
                                className={`absolute z-[2500] shadow-4xl flex flex-col ${isMobile
                                    ? "inset-x-0 bottom-0 max-h-[95%] bg-[#0B0B0F] border-t border-brand-cyan/20 rounded-t-[40px] p-8 overflow-hidden"
                                    : "top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] bg-[#0E0E14]/98 rounded-[40px] border border-brand-cyan/30 p-10"
                                    }`}
                            >
                                <div className="flex justify-between items-start mb-8">
                                    <div className="flex-1 min-w-0">
                                        <div className="inline-block px-3 py-1 rounded-full bg-brand-cyan/10 border border-brand-cyan/30 text-[9px] font-bold text-brand-cyan uppercase tracking-widest mb-3">Confirmed Date</div>
                                        <h3 className="text-2xl md:text-5xl font-black text-white uppercase tracking-tighter mb-2 leading-none">{selectedEvent.name}</h3>
                                        <p className="text-xs md:text-sm text-white/50 flex items-center gap-2 uppercase tracking-widest font-bold flex-wrap">
                                            <MapPin size={14} className="text-brand-cyan" /> {selectedEvent.city}, {selectedEvent.state}
                                            {selectedEvent.notes && (
                                                <>
                                                    <span className="mx-1 text-white/20">|</span>
                                                    <span className="text-brand-cyan">{selectedEvent.notes}</span>
                                                </>
                                            )}
                                            <span className="mx-2 text-white/20">|</span>
                                            <Calendar size={14} className="text-brand-cyan" /> {formatDatePT(selectedEvent.date)} {selectedEvent.time && ` @ ${selectedEvent.time}`}
                                        </p>
                                    </div>
                                    <button onClick={() => setSelectedEvent(null)} className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 transition-all border border-white/10 group ml-4 shrink-0">
                                        <X size={24} className="text-white/70 group-hover:rotate-90 transition-transform" />
                                    </button>
                                </div>

                                <div className="space-y-8 flex-1 overflow-y-auto override-scrollbar pr-4">
                                    {/* Lineup Section */}
                                    <div>
                                        <h4 className="text-[10px] font-black uppercase tracking-[0.4em] text-white/30 mb-5 flex items-center gap-2">
                                            LINEUP <span className="h-[1px] flex-1 bg-white/10" />
                                        </h4>
                                        {selectedEvent.description && (
                                            <div className="bg-white/5 border border-white/10 p-6 rounded-3xl mb-8">
                                                <p className="text-sm text-white/70 leading-relaxed italic">
                                                    "{selectedEvent.description}"
                                                </p>
                                            </div>
                                        )}
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            {selectedEvent.lineup?.map(name => {
                                                const artist = allArtists.find(a => a.name === name);
                                                return (
                                                    <div key={name} className="flex items-center gap-4 bg-white/[0.03] border border-white/5 p-4 rounded-3xl hover:bg-white/[0.06] transition-all group cursor-pointer" onClick={() => {
                                                        setSelectedEvent(null);
                                                        document.getElementById('artists')?.scrollIntoView({ behavior: 'smooth' });
                                                    }}>
                                                        <img src={artist?.image || "/logos/Ladder-Labs-2.png"} alt={name} className="w-[70px] h-[70px] rounded-2xl object-cover border border-white/10 group-hover:border-brand-cyan transition-all" />
                                                        <div className="flex-1">
                                                            <p className="text-base md:text-lg font-black text-white uppercase leading-none group-hover:text-brand-cyan transition-colors">{name}</p>
                                                            <div className="flex items-center gap-2 mt-1">
                                                                <p className="text-[10px] text-white/30 font-bold uppercase tracking-widest">{artist?.genre || "Electronic"}</p>
                                                                {selectedEvent.performance_time && (
                                                                    <p className="text-[9px] font-black text-brand-cyan bg-brand-cyan/10 px-2 py-0.5 rounded border border-brand-cyan/20">
                                                                        {selectedEvent.performance_time}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Action row */}
                                    <div className="flex gap-4 pb-4">
                                        {selectedEvent.instagram && (
                                            <a href={selectedEvent.instagram.startsWith("http") ? selectedEvent.instagram : `https://instagram.com/${selectedEvent.instagram.replace("@", "")}`}
                                                target="_blank" rel="noopener noreferrer"
                                                className="flex-1 flex items-center justify-center gap-2 py-5 rounded-3xl bg-white text-brand-dark font-black text-[12px] uppercase tracking-tighter hover:scale-[1.02] active:scale-95 transition-all">
                                                <Instagram size={18} /> Instagram
                                            </a>
                                        )}
                                        <button 
                                            onClick={() => handleDelete(selectedEvent.id)} 
                                            className={`flex items-center justify-center gap-2 px-6 rounded-3xl transition-all font-bold text-[10px] uppercase tracking-widest ${
                                                deleteConfirm === selectedEvent.id 
                                                ? "bg-red-500 text-white w-full animate-pulse" 
                                                : "w-16 border border-red-500/30 bg-red-500/5 text-red-500 hover:bg-red-500 hover:text-white"
                                            }`}
                                        >
                                            <Trash2 size={20} />
                                            {deleteConfirm === selectedEvent.id && "CONFIRMAR EXCLUSÃO?"}
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* FORM MODAL (ADD EVENT) */}
                        {view === "form" && (
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                className="absolute inset-0 z-[3000] bg-[#0B0B0F]/98 flex flex-col p-8 md:p-16 overflow-y-auto override-scrollbar"
                            >
                                <div className="max-w-3xl mx-auto w-full">
                                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12">
                                        <div>
                                            <div className="flex items-center gap-4 mb-4">
                                                <img src="/logos/Ladder-Labs-2.png" className="h-[40px] w-auto" alt="Logo" />
                                                <div className="h-6 w-px bg-white/10" />
                                                <h3 className="text-3xl md:text-5xl font-black text-white uppercase tracking-tighter">{editingId ? "EDIT" : "ADD"} <span className="text-gradient">{editingId ? "EVENT" : "NEW DATE"}</span></h3>
                                            </div>
                                            <p className="text-white/30 text-[10px] uppercase tracking-[0.4em] font-bold">{editingId ? "Update existing record synchronization" : "Secure Data Entry Protocol"}</p>
                                        </div>
                                        
                                        <div className="flex items-center gap-4">
                                            {/* ENTRY METHOD TOGGLE */}
                                            <div className="flex bg-white/5 rounded-2xl p-1.5 border border-white/10 backdrop-blur-xl">
                                                <button 
                                                    onClick={() => setEntryMethod("manual")}
                                                    className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${entryMethod === "manual" ? "bg-white text-brand-dark shadow-xl" : "text-white/40 hover:text-white"}`}
                                                >
                                                    Manual
                                                </button>
                                                <button 
                                                    onClick={() => setEntryMethod("ai")}
                                                    className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${entryMethod === "ai" ? "bg-brand-cyan text-brand-dark shadow-xl" : "text-white/40 hover:text-white"}`}
                                                >
                                                    <Sparkles size={12} /> AI Assistant
                                                </button>
                                            </div>

                                            <button onClick={handleCancel} className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-all">
                                                <X size={20} />
                                            </button>
                                        </div>
                                    </div>

                                    <AnimatePresence mode="wait">
                                        {entryMethod === "manual" ? (
                                            <motion.div 
                                                key="manual"
                                                initial={{ opacity: 0, x: -20 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                exit={{ opacity: 0, x: 20 }}
                                                className="grid md:grid-cols-2 gap-10"
                                            >
                                        <div className="space-y-6">
                                            <div className="group">
                                                <label className="text-[10px] font-bold text-white/30 uppercase tracking-[0.2em] mb-2 block group-focus-within:text-brand-cyan transition-colors">Event Name</label>
                                                <input
                                                    type="text"
                                                    value={form.name}
                                                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                                                    placeholder="Tomorrowland Brasil, Warung Day..."
                                                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:outline-none focus:border-brand-cyan focus:bg-white/[0.08] transition-all"
                                                />
                                            </div>

                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="group">
                                                    <label className="text-[10px] font-bold text-white/30 uppercase tracking-[0.2em] mb-2 block group-focus-within:text-brand-cyan">City</label>
                                                    <input
                                                        type="text"
                                                        value={form.city}
                                                        onChange={(e) => setForm({ ...form, city: e.target.value })}
                                                        className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:outline-none focus:border-brand-cyan transition-all"
                                                    />
                                                </div>
                                                <div className="group">
                                                    <label className="text-[10px] font-bold text-white/30 uppercase tracking-[0.2em] mb-2 block group-focus-within:text-brand-cyan">State</label>
                                                    <select
                                                        value={form.state}
                                                        onChange={(e) => setForm({ ...form, state: e.target.value })}
                                                        className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:outline-none transition-all"
                                                    >
                                                        {BRAZIL_STATES.map(s => <option key={s} value={s} className="bg-[#0B0B0F]">{s}</option>)}
                                                    </select>
                                                </div>
                                            </div>

                                            <div className="group">
                                                <label className="text-[10px] font-bold text-white/30 uppercase tracking-[0.2em] mb-2 block group-focus-within:text-brand-cyan">Precise Address / CEP</label>
                                                <div className="flex gap-3">
                                                    <input
                                                        type="text"
                                                        value={form.address}
                                                        onChange={(e) => setForm({ ...form, address: e.target.value })}
                                                        placeholder="Rua, Número, Bairro ou CEP"
                                                        className="flex-1 bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:outline-none focus:border-brand-cyan transition-all"
                                                    />
                                                    <button onClick={handleGeocode} disabled={geocoding} className="w-16 bg-brand-cyan/20 border border-brand-cyan/40 text-brand-cyan rounded-2xl flex items-center justify-center hover:bg-brand-cyan/30">
                                                        {geocoding ? <Loader className="animate-spin" size={20} /> : <Search size={20} />}
                                                    </button>
                                                </div>
                                                {pending && <p className="mt-2 text-[10px] text-green-400 font-bold uppercase">📍 Location Locked on Map!</p>}
                                                {geocodeError && <p className="mt-2 text-[10px] text-red-400 font-bold">{geocodeError}</p>}
                                            </div>

                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="group">
                                                    <label className="text-[10px] font-bold text-white/30 uppercase tracking-[0.2em] mb-2 block group-focus-within:text-brand-cyan">Event Date</label>
                                                    <input
                                                        type="date"
                                                        value={form.date}
                                                        onChange={(e) => setForm({ ...form, date: e.target.value })}
                                                        className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:outline-none focus:border-brand-cyan transition-all"
                                                        style={{ colorScheme: "dark" }}
                                                    />
                                                </div>
                                            </div>

                                            <div className="group">
                                                <label className="text-[10px] font-bold text-white/30 uppercase tracking-[0.2em] mb-2 block group-focus-within:text-brand-cyan">Extra Notes / Details (Saved to Notes)</label>
                                                <textarea
                                                    value={form.notes}
                                                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                                                    placeholder="Venue name, Set times, description..."
                                                    rows={3}
                                                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:outline-none focus:border-brand-cyan transition-all resize-none"
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-6">
                                            <div className="group">
                                                <label className="text-[10px] font-bold text-white/30 uppercase tracking-[0.2em] mb-2 block group-focus-within:text-brand-cyan">Lineup Slot / Time</label>
                                                <input
                                                    type="text"
                                                    value={form.performance_time}
                                                    onChange={(e) => setForm({ ...form, performance_time: e.target.value })}
                                                    placeholder="02:00 - 04:00"
                                                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:outline-none focus:border-brand-cyan transition-all"
                                                />
                                            </div>

                                            <div>
                                                <label className="text-[10px] font-bold text-white/30 uppercase tracking-[0.2em] mb-4 block group-focus-within:text-brand-cyan">Select Artists</label>
                                                <div className="grid grid-cols-2 gap-2 mb-4 max-h-[180px] overflow-y-auto override-scrollbar pr-2">
                                                    {allArtists.map(artist => {
                                                        const active = form.lineup.includes(artist.name);
                                                        return (
                                                            <button
                                                                key={artist.name}
                                                                onClick={() => setForm(f => ({ ...f, lineup: active ? f.lineup.filter(n => n !== artist.name) : [...f.lineup, artist.name] }))}
                                                                className={`flex items-center gap-3 p-3 rounded-2xl border transition-all ${active ? "bg-brand-cyan border-brand-cyan text-brand-dark" : "bg-white/5 border-white/5 text-white/50 hover:border-white/20"}`}
                                                            >
                                                                <img src={artist.image} className="w-6 h-6 rounded-lg object-cover" alt="" />
                                                                <span className="text-[9px] font-bold truncate">{artist.name}</span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            <div className="group">
                                                <label className="text-[10px] font-bold text-white/30 uppercase tracking-[0.2em] mb-2 block">Instagram / Link</label>
                                                <input
                                                    type="text"
                                                    value={form.instagram}
                                                    onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                                                    placeholder="@event_profile"
                                                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white focus:outline-none focus:border-brand-cyan transition-all"
                                                />
                                            </div>

                                            <div className="pt-8">
                                                <button
                                                    onClick={handleSave}
                                                    disabled={!form.name || !form.city || !pending}
                                                    className="w-full py-6 rounded-3xl bg-brand-cyan text-brand-dark text-lg font-black uppercase tracking-tighter disabled:opacity-20 disabled:scale-95 hover:scale-[1.02] shadow-[0_0_40px_rgba(0,242,255,0.4)] transition-all"
                                                >
                                                    {editingId ? "Update Event Data" : "Publish Event Live"}
                                                </button>
                                            </div>
                                        </div>
                                    </motion.div>
                                        ) : (
                                            <motion.div
                                                key="ai"
                                                initial={{ opacity: 0, y: 20 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                exit={{ opacity: 0, y: -20 }}
                                                className="h-[60vh] border border-white/10 rounded-[32px] overflow-hidden"
                                            >
                                                <AIChatInterface 
                                                    isAuthorized={isAuthorized} 
                                                    onAuth={() => setIsAuthorized(true)}
                                                    artists={allArtists.map(a => a.name)}
                                                    rosterNames={allArtists.map(a => a.name)}
                                                    embedded 
                                                />
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            </motion.div>
                        )}
                        {/* PASSWORD AUTH MODAL */}
                        {authModalId && (
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="absolute inset-0 z-[4000] bg-black/60 backdrop-blur-md flex items-center justify-center p-6"
                            >
                                <motion.div
                                    initial={{ scale: 0.9, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    className="bg-[#0E0E14] border border-white/10 rounded-[2rem] p-8 w-full max-w-sm shadow-2xl"
                                >
                                    <div className="flex flex-col items-center text-center">
                                        <div className="w-12 h-12 rounded-2xl bg-red-500/20 text-red-500 flex items-center justify-center mb-6">
                                            <Lock size={24} />
                                        </div>
                                        <h3 className="text-xl font-bold text-white uppercase tracking-tighter mb-2">Acesso Restrito</h3>
                                        <p className="text-white/40 text-xs mb-8">
                                            {authAction === "delete" ? "Sincronize a frequência de acesso para proceder com a exclusão." : "Sincronize a frequência de acesso para editar este evento."}
                                        </p>
                                        
                                        <div className="w-full space-y-4">
                                            <div className="relative">
                                                <input 
                                                    type="password"
                                                    value={authPassword}
                                                    onChange={(e) => {
                                                        setAuthPassword(e.target.value);
                                                        setAuthError(false);
                                                    }}
                                                    autoFocus
                                                    onKeyDown={(e) => e.key === "Enter" && handleAuthConfirm()}
                                                    placeholder="Digite a frequência..."
                                                    className={`w-full bg-white/5 border rounded-2xl px-6 py-4 text-white focus:outline-none transition-all text-center ${authError ? "border-red-500 bg-red-500/5 animate-shake" : "border-white/10 focus:border-brand-cyan"}`}
                                                />
                                                {authError && <p className="text-[10px] text-red-500 font-bold uppercase mt-2">Frequência Incorreta</p>}
                                            </div>
                                            
                                            <div className="flex gap-3">
                                                <button 
                                                    onClick={() => setAuthModalId(null)}
                                                    className="flex-1 py-4 rounded-xl border border-white/10 text-white/50 text-[10px] font-bold uppercase tracking-widest hover:bg-white/5"
                                                >
                                                    Cancelar
                                                </button>
                                                <button 
                                                    onClick={handleAuthConfirm}
                                                    className={`flex-1 py-4 rounded-xl text-white text-[10px] font-bold uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-xl ${authAction === "delete" ? "bg-brand-pink shadow-[0_0_20px_rgba(255,45,122,0.3)]" : "bg-brand-cyan text-brand-dark shadow-[0_0_20px_rgba(0,242,255,0.3)]"}`}
                                                >
                                                    {authAction === "delete" ? "Deletar Evento" : "Habilitar Edição"}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </section>
    );
}
