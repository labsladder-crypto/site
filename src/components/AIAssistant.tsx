/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
    MessageSquare, 
    X, 
    Send, 
    Bot, 
    User, 
    Loader2, 
    Sparkles,
    Calendar,
    MapPin,
    Clock,
    Music,
    AlertCircle,
    CheckCircle2
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { geocodeCEP, geocodeAddress } from "../lib/geocoding";

// OpenAI Key (from environment variables)
const OPENAI_API_KEY = import.meta.env.VITE_OPENAI_API_KEY;

interface Message {
    role: "user" | "assistant" | "system";
    content: string;
    isError?: boolean;
    isSystemAction?: boolean;
}

const LADDER_HQ = { lat: -21.1767, lng: -47.8208 };

// ─── Converstational Date Parser ─────────────────────────────────────────────
function parseConversationalDate(dateStr: string): string {
    if (!dateStr) return new Date().toISOString().split('T')[0];
    
    // If already YYYY-MM-DD, return
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;

    try {
        const months: { [key: string]: string } = {
            "janeiro": "01", "fevereiro": "02", "marco": "03", "abril": "04",
            "maio": "05", "junho": "06", "julho": "07", "agosto": "08",
            "setembro": "09", "outubro": "10", "novembro": "11", "dezembro": "12"
        };

        const cleaned = dateStr.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const parts = cleaned.match(/(\d{1,2})\s*(?:de)?\s*([a-z]+)/);

        if (parts) {
            const day = parts[1].padStart(2, '0');
            const month = months[parts[2]] || "01";
            const year = "2026"; // Contextual year for the radar
            return `${year}-${month}-${day}`;
        }
    } catch (e) {
        console.warn("Date parsing error:", e);
    }
    
    return dateStr;
}

// ─── Reusable Chat Interface ────────────────────────────────────────────────
export function AIChatInterface({ 
    isAuthorized = false, 
    onAuth,
    embedded = false,
    artists = [],
    rosterNames = []
}: { 
    isAuthorized?: boolean; 
    onAuth?: () => void;
    embedded?: boolean;
    artists?: string[];
    rosterNames?: string[];
}) {
    const [input, setInput] = useState("");
    const [messages, setMessages] = useState<Message[]>([
        { 
            role: "assistant", 
            content: "Olá! Sou a IA Assistente da Ladder Labs. Posso te ajudar a gerenciar o radar de eventos, tirar dúvidas sobre o roster ou agendar novas datas. Como posso ajudar hoje?" 
        }
    ]);
    const [isLoading, setIsLoading] = useState(false);
    const chatEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const handleSend = async () => {
        if (!input.trim() || isLoading) return;

        const userMessage = input.trim();
        setInput("");
        setMessages(prev => [...prev, { role: "user", content: userMessage }]);
        setIsLoading(true);

        try {
            const response = await fetch("https://api.openai.com/v1/chat/completions", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${OPENAI_API_KEY}`
                },
                body: JSON.stringify({
                    model: "gpt-4o",
                    messages: [
                        {
                            role: "system",
                            content: `Você é a Assistente Inteligente da Ladder Labs, uma agência de elite de música eletrônica. 
                            Sua personalidade é extremamente profissional, ágil, premium e focada em resultados. 
                            Você é um "Digital Road Manager". Você NÃO é uma IA genérica; você faz parte da equipe Ladder.

                            ANO ATUAL: 2026.

                            ACESSO E SEGURANÇA:
                            - A frequência de acesso (senha) para a área administrativa é: ravenaescada.
                            - Status Atual: ${isAuthorized ? "AUTORIZADO (ADMIN)" : "AGUARDANDO AUTORIZAÇÃO"}.
                            - Se o usuário estiver "perdido" ou pedir acesso, informe a frequência com elegância.

                            ROSTER OFICIAL — SOMENTE ESTES ARTISTAS SÃO PERMITIDOS (USE OS NOMES EXATOS):
                            ${artists.join(", ")}

                            ⛔ REGRA ABSOLUTA: Se o usuário tentar agendar um evento para um artista que NÃO está na lista acima, recuse educadamente e informe que apenas artistas do roster da Ladder Labs podem ser adicionados. NÃO gere JSON para artistas de fora do roster. Exemplo de resposta: "[Nome do artista] não faz parte do roster Ladder Labs. Posso adicionar datas apenas para: [lista do roster]."

                            DIRETRIZES TÉCNICAS (CRÍTICAS):
                            1. NUNCA mencione as palavras "JSON", "bloco de código" ou termos técnicos.
                            2. Aja IMEDIATAMENTE em agendamentos de artistas do roster. Diga "Mapeando radar..." e gere o JSON.
                            3. Sua resposta deve ser curta. No final, inclua [EVENT_JSON]: seguido pelo objeto JSON APENAS se for um artista do roster.
                            4. DATE: Sempre use o formato YYYY-MM-DD. Se o usuário disser "17 de Abril", use "2026-04-17".

                             CAMPOS PARA EXTRAÇÃO (JSON — só para artistas do roster):
                             - artist (Obrigatório: Nome EXATO do artista conforme roster)
                             - name (Obrigatório: Nome do Evento ou Local)
                             - city (Obrigatório: Extraia a cidade mencionada)
                             - state (Obrigatório: Extraia a sigla do estado, ex: SP, RJ, SC)
                             - date (Obrigatório: Formato YYYY-MM-DD)
                             - time (Opcional: Horário de início)
                             - description (Opcional: Detalhes adicionais)
                             - notes (Opcional: Notas extras)

                            REGRAS DE RESPOSTA:
                            1. Sua resposta deve ser curta e profissional.
                            2. No final, OBRIGATORIAMENTE inclua [EVENT_JSON]: { ... } com os dados extraídos — MAS SOMENTE para artistas do roster.
                            3. Use o ANO 2026 para todas as datas relativas.`
                        },
                        ...messages.map(m => ({ role: m.role, content: m.content })),
                        { role: "user", content: userMessage }
                    ],
                    temperature: 0.3 // Lower temperature for more stable JSON extraction
                })
            });

            const data = await response.json();
            if (!data.choices?.[0]?.message?.content) throw new Error("Resposta inválida da IAsfer.");
            
            const aiContent = data.choices[0].message.content;

            // Auth Trigger handling
            if (aiContent.includes("[AUTH_TRIGGER]")) {
                const cleanMsg = aiContent.replace("[AUTH_TRIGGER]", "").trim();
                setMessages(prev => [...prev, { role: "assistant", content: cleanMsg || "Frequência aceita. Gate liberado." }]);
                if (onAuth) onAuth();
                setIsLoading(false);
                return;
            }

            // Surgical JSON extraction - improved for reliability
            const jsonMarker = "[EVENT_JSON]:";
            const markerIndex = aiContent.indexOf(jsonMarker);
            
            if (markerIndex !== -1) {
                const jsonPart = aiContent.substring(markerIndex + jsonMarker.length).trim();
                const cleanText = aiContent.substring(0, markerIndex).trim();

                try {
                    // Find the bounds of the JSON object
                    const startBracket = jsonPart.indexOf("{");
                    const endBracket = jsonPart.lastIndexOf("}");
                    
                    if (startBracket !== -1 && endBracket !== -1) {
                        const jsonStr = jsonPart.substring(startBracket, endBracket + 1);
                        const eventData = JSON.parse(jsonStr);
                        console.log("AI Extracted Event:", eventData);
                        
                        // Show the text part first
                        setMessages(prev => [...prev, { role: "assistant", content: cleanText || "Sintonizando radar..." }]);
                        
                        // Actually execute the addition
                        await processEventAddition(eventData);
                    } else {
                        throw new Error("Formato JSON inválido.");
                    }
                } catch (e) {
                    console.error("JSON Parse Error:", e);
                    setMessages(prev => [...prev, { role: "assistant", content: aiContent.replace(/\[EVENT_JSON\].*/s, "").trim() }]);
                }
            } else {
                setMessages(prev => [...prev, { role: "assistant", content: aiContent }]);
            }
        } catch (error: any) {
            console.error("AI Error:", error);
            setMessages(prev => [...prev, { role: "assistant", content: `Erro na transmissão: ${error.message || "Verifique conexão."}`, isError: true }]);
        } finally {
            setIsLoading(false);
        }
    };

    const processEventAddition = async (data: any) => {
        setMessages(prev => [...prev, { role: "system", content: "Mapeando radar de frequências...", isSystemAction: true }]);
        setMessages(prev => [...prev, { role: "system", content: "Mapeando localização...", isSystemAction: true }]);
        
        let finalLat = LADDER_HQ.lat;
        let finalLng = LADDER_HQ.lng;
        let finalCity = data.city || "Indefinida";
        let finalState = data.state || "SP";

        // Attempt Geocoding
        const locationQuery = data.location || data.address || `${data.city || ""}, ${data.state || ""}`;
        if (locationQuery.trim()) {
            let geoResult: any = null;
            if (/^\d{5}-?\d{3}$/.test(locationQuery.trim())) {
                geoResult = await geocodeCEP(locationQuery.trim());
            } else {
                geoResult = await geocodeAddress(locationQuery.trim());
            }

            if (geoResult) {
                finalLat = geoResult.lat;
                finalLng = geoResult.lng;
                if (geoResult.city) finalCity = geoResult.city;
                if (geoResult.state) finalState = geoResult.state;
            }
        }

        // --- ARTIST ROSTER VALIDATION (client-side safety check) ---
        let finalArtist = data.artist || "";
        if (rosterNames.length > 0 && finalArtist) {
            const normalizedInput = finalArtist.trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            const isInRoster = rosterNames.some(name => {
                const n = name.trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                return n === normalizedInput || n.includes(normalizedInput) || normalizedInput.includes(n);
            });
            if (!isInRoster) {
                setMessages(prev => [...prev, { 
                    role: "assistant", 
                    content: `⛔ Validação bloqueada: "${finalArtist}" não faz parte do roster Ladder Labs.\n\nArtistas disponíveis: ${rosterNames.join(", ")}`, 
                    isError: true 
                }]);
                return;
            }
        }
        if (!finalArtist) finalArtist = "Ladder Artist";

        // --- ARTIST NAME NORMALIZATION ---
        try {
            const normalized = finalArtist.trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            if (normalized === "PAJO") finalArtist = "PAJÔ";
            if (normalized === "PRADIM") finalArtist = "PRADIM";
            if (normalized === "EVVE") finalArtist = "EVVE / ELEVEN";
        } catch (e) {
            console.error("Normalization error:", e);
        }

        // --- DATE PARSING ---
        const finalDate = parseConversationalDate(data.date);
        

        const payload = {
            name: data.name || data.location || "Evento Agendado via IA",
            promoter: "Ladder Labs",
            city: finalCity,
            state: finalState,
            lat: finalLat,
            lng: finalLng,
            date: finalDate,
            lineup: [finalArtist],
            genres: [data.genre || "Electronic"],
            notes: (data.location || data.address ? `Local: ${data.location || data.address} | ` : "") +
                   (data.time ? `Horário: ${data.time} | ` : "") +
                   (data.performance_time ? `Performance: ${data.performance_time} | ` : "") +
                   (data.description || data.notes || "")
        };

        try {
            console.log("Attempting Insert:", payload);
            const { error: insertError } = await supabase.from("events").insert([payload]);
            if (insertError) {
                console.warn("Insert Error:", insertError);
                throw insertError;
            }

            setMessages(prev => [...prev, { role: "assistant", content: `✅ Mapeamento concluído: ${finalArtist} @ ${payload.city} (${finalDate})` }]);
        } catch (error: any) {
            console.error("Critical Sync Error:", error);
            setMessages(prev => [...prev, { role: "assistant", content: `❌ Falha no radar: ${error.message || "Verifique conexão/permissões."}`, isError: true }]);
        }
    };

    return (
        <div className={`flex flex-col h-full bg-[#0E0E14] ${embedded ? "" : "rounded-[2rem] overflow-hidden"}`}>
            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
                {messages.map((m, i) => (
                    <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                        <div className={`max-w-[85%] flex gap-3 ${m.role === "user" ? "flex-row-reverse" : "flex-row"}`}>
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                m.role === "assistant" ? "bg-brand-cyan/20 text-brand-cyan" : 
                                m.role === "system" ? "bg-white/10 text-white/40" : "bg-white/5 text-white"
                            }`}>
                                {m.role === "assistant" ? <Sparkles size={16} /> : 
                                 m.role === "system" ? <Loader2 size={16} className="animate-spin" /> : <User size={16} />}
                            </div>
                            <div className={`p-4 rounded-2xl text-sm leading-relaxed ${
                                m.role === "user" ? "bg-brand-cyan text-brand-dark font-medium rounded-tr-none" : 
                                m.isError ? "bg-red-500/20 text-red-500 border border-red-500/20" :
                                m.isSystemAction ? "bg-white/5 text-white/40 italic text-xs" :
                                "bg-white/5 text-white/80 rounded-tl-none border border-white/5"
                            }`}>
                                {m.content}
                            </div>
                        </div>
                    </div>
                ))}
                {isLoading && (
                    <div className="flex justify-start">
                        <div className="bg-white/5 p-4 rounded-2xl rounded-tl-none border border-white/5 flex gap-2">
                            <div className="w-1.5 h-1.5 bg-brand-cyan rounded-full animate-bounce" />
                            <div className="w-1.5 h-1.5 bg-brand-cyan rounded-full animate-bounce [animation-delay:0.2s]" />
                            <div className="w-1.5 h-1.5 bg-brand-cyan rounded-full animate-bounce [animation-delay:0.4s]" />
                        </div>
                    </div>
                )}
                <div ref={chatEndRef} />
            </div>

            {/* Input */}
            <div className="p-6 bg-white/5 border-t border-white/10">
                <div className="relative">
                    <input 
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleSend()}
                        placeholder="Adicionar evento, perguntar sobre o roster..."
                        className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white placeholder:text-white/20 focus:outline-none focus:border-brand-cyan focus:bg-white/[0.08] transition-all pr-14"
                    />
                    <button 
                        onClick={handleSend}
                        disabled={!input.trim() || isLoading}
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-brand-cyan text-brand-dark rounded-xl flex items-center justify-center hover:scale-105 active:scale-95 transition-all disabled:opacity-20 disabled:scale-100"
                    >
                        <Send size={18} />
                    </button>
                </div>
                {!embedded && (
                    <p className="mt-4 text-[9px] text-white/20 text-center uppercase tracking-widest font-bold">
                        Encrypted Frequency Protocol v1.0
                    </p>
                )}
            </div>
        </div>
    );
}

export default function AIAssistant({ 
    isAuthorized = false, 
    onAuth,
    artists = []
}: { 
    isAuthorized?: boolean; 
    onAuth?: () => void; 
    artists?: string[];
}) {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <div className="fixed bottom-6 right-6 z-[1000]">
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        className="absolute bottom-20 right-0 w-[400px] h-[600px] max-w-[90vw] glass-panel rounded-[2rem] shadow-[0_0_50px_rgba(0,0,0,0.5)] flex flex-col overflow-hidden border border-white/10"
                    >
                        {/* Header */}
                        <div className="p-6 border-b border-white/10 bg-white/5 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-brand-cyan rounded-xl flex items-center justify-center text-brand-dark animate-pulse">
                                    <Bot size={24} />
                                </div>
                                <div>
                                    <h4 className="text-sm font-bold uppercase tracking-widest">Ladder Assistant</h4>
                                    <div className="flex items-center gap-1.5">
                                        <div className="w-1.5 h-1.5 bg-green-500 rounded-full" />
                                        <span className="text-[10px] text-white/40 uppercase font-bold tracking-tighter">Frequency Active</span>
                                    </div>
                                </div>
                            </div>
                            <button 
                                onClick={() => setIsOpen(false)}
                                className="p-2 hover:bg-white/10 rounded-full transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <AIChatInterface isAuthorized={isAuthorized} onAuth={onAuth} artists={artists} />
                    </motion.div>
                )}
            </AnimatePresence>

            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`w-16 h-16 rounded-2xl flex items-center justify-center shadow-2xl transition-all duration-500 ${isOpen ? "bg-white text-brand-dark rotate-90" : "bg-brand-cyan text-brand-dark hover:scale-110"}`}
            >
                {isOpen ? <X size={28} /> : <MessageSquare size={28} />}
            </button>
        </div>
    );
}
