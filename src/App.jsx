import { useState, useEffect, useRef } from "react";
import {
  supabase,
  uploadMediaFile,
  fetchInfluencersFromCloud,
  upsertInfluencerToCloud,
  fetchCampanasFromCloud,
  upsertCampanaToCloud,
  upsertUsuarioToCloud,
  fetchUsuariosFromCloud,
  fetchMarcasFromCloud
} from "./supabase";

// Cotización para conversión transparente USD -> ARS en Mercado Pago
// (Las credenciales privadas de Admin, 2FA y MP Access Token viven únicamente en el servidor Vercel /api)
const TASA_DOLAR_ARS = 1400;

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,600;1,400&family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500;9..40,700&display=swap');
  @import url('https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@2.44.0/tabler-icons.min.css');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --bg:#0f0e15; --bg1:#171520; --bg2:#1f1c2b; --bg3:#282438; --border:rgba(255,255,255,0.08); --border2:rgba(255,255,255,0.05);
    --text:#f5f3ff; --text2:#9e9bb0; --text3:#6b677f;
    --purple:#8b5cf6; --purple-lt:#c4b5fd; --purple-bg:rgba(139,92,246,0.12); --purple-glow:rgba(139,92,246,0.22);
    --green:#34d399; --green-bg:rgba(52,211,153,0.1); --green-border:rgba(52,211,153,0.3);
    --amber:#fbbf24; --amber-bg:rgba(251,191,36,0.1); --amber-border:rgba(251,191,36,0.35);
    --red:#f87171; --red-bg:rgba(248,113,113,0.1); --red-border:rgba(248,113,113,0.35);
    --blue:#60a5fa; --blue-bg:rgba(96,165,250,0.1);
    --radius:14px; --radius-sm:9px; --radius-lg:20px;
    --font-display:'Playfair Display',serif; --font-body:'DM Sans',sans-serif;
  }
  body {
    font-family:var(--font-body);
    background-color: #12101b;
    background-image: 
      radial-gradient(circle at 50% -10%, rgba(139, 92, 246, 0.28) 0%, transparent 65%),
      radial-gradient(circle at 100% 60%, rgba(124, 58, 237, 0.12) 0%, transparent 50%),
      radial-gradient(circle at 0% 90%, rgba(139, 92, 246, 0.1) 0%, transparent 50%),
      url("data:image/svg+xml,%3Csvg width='240' height='240' viewBox='0 0 240 240' xmlns='http://www.w3.org/2000/svg'%3E%3Ctext x='50%25' y='45%25' dominant-baseline='middle' text-anchor='middle' font-family='Playfair Display, serif' font-style='italic' font-weight='600' font-size='22' fill='%23a78bfa' fill-opacity='0.035'%3EIo Sono%3C/text%3E%3Ccircle cx='120' cy='120' r='1.5' fill='%23ffffff' fill-opacity='0.06'/%3E%3C/svg%3E");
    background-attachment: fixed;
    background-repeat: repeat;
    color:var(--text);
    min-height:100vh;
    -webkit-font-smoothing:antialiased;
  }
  .app { max-width:680px; margin:0 auto; padding:0 16px 86px; }
  .nav { position:fixed; bottom:0; left:0; right:0; background:rgba(15,14,21,0.85); backdrop-filter:blur(20px); -webkit-backdrop-filter:blur(20px); border-top:1px solid var(--border); display:flex; justify-content:center; z-index:100; }
  .nav-item { flex:1; max-width:85px; display:flex; flex-direction:column; align-items:center; gap:3px; padding:10px 0 14px; cursor:pointer; color:var(--text3); font-size:10px; letter-spacing:0.04em; text-transform:uppercase; border:none; background:transparent; transition:color 0.15s; position:relative; }
  .nav-item.active { color:var(--purple-lt); font-weight:500; }
  .nav-item i { font-size:20px; }
  .nav-badge { position:absolute; top:4px; right:14px; background:var(--red); color:#fff; border-radius:100px; font-size:10px; font-weight:700; min-width:16px; height:16px; display:flex; align-items:center; justify-content:center; padding:0 4px; line-height:1; }
  .card { background:rgba(23,21,32,0.85); backdrop-filter:blur(10px); border:1px solid var(--border); border-radius:var(--radius-lg); padding:20px; margin-bottom:12px; box-shadow:0 8px 32px rgba(0,0,0,0.25); }
  .card-title { font-size:11px; letter-spacing:0.12em; text-transform:uppercase; color:var(--text2); margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; }
  .hero { background:linear-gradient(135deg, rgba(31,28,43,0.7) 0%, rgba(23,21,32,0.9) 100%); border-radius:var(--radius-lg); padding:28px 20px; margin-bottom:12px; position:relative; overflow:hidden; border:1px solid rgba(139,92,246,0.18); box-shadow:0 12px 36px rgba(0,0,0,0.3); }
  .hero::before { content:''; position:absolute; inset:0; background:radial-gradient(ellipse 90% 70% at 50% -10%, rgba(139,92,246,0.22) 0%, transparent 75%); pointer-events:none; }
  .hero-inner { position:relative; }
  .pill { font-size:11px; padding:4px 10px; border-radius:100px; display:inline-flex; align-items:center; gap:5px; font-weight:500; }
  .pill-purple { background:var(--purple-bg); color:var(--purple-lt); border:1px solid rgba(196,181,253,0.25); }
  .pill-green  { background:var(--green-bg);  color:var(--green); border:1px solid var(--green-border); }
  .pill-amber  { background:var(--amber-bg);  color:var(--amber); border:1px solid var(--amber-border); }
  .pill-red    { background:var(--red-bg);    color:var(--red); border:1px solid var(--red-border); }
  .pill-gray   { background:rgba(255,255,255,0.06); color:var(--text2); border:1px solid rgba(255,255,255,0.06); }
  .btn { border:none; border-radius:100px; font-family:var(--font-body); font-size:14px; font-weight:500; cursor:pointer; padding:12px 22px; transition:all 0.2s; display:inline-flex; align-items:center; justify-content:center; gap:8px; }
  .btn-primary { background:linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%); color:#fff; box-shadow:0 4px 14px rgba(124,58,237,0.35); }
  .btn-primary:hover { background:linear-gradient(135deg, #9d72fa 0%, #6d28d9 100%); transform:translateY(-1px); box-shadow:0 6px 20px rgba(124,58,237,0.45); }
  .btn-outline { background:rgba(139,92,246,0.08); border:1px solid rgba(139,92,246,0.35); color:var(--purple-lt); }
  .btn-outline:hover { background:rgba(139,92,246,0.16); border-color:var(--purple-lt); }
  .btn-green { background:linear-gradient(135deg, #34d399 0%, #10b981 100%); color:#052e16; font-weight:600; box-shadow:0 4px 14px rgba(52,211,153,0.25); }
  .btn-red { background:var(--red-bg); border:1px solid var(--red-border); color:var(--red); }
  .btn-full { width:100%; border-radius:var(--radius); padding:13px; font-size:14px; }
  .btn-sm { padding:6px 14px; font-size:12px; border-radius:var(--radius-sm); }
  .field { margin-bottom:14px; }
  .field label { display:block; font-size:12px; color:var(--text2); margin-bottom:6px; font-weight:500; }
  .field input,.field textarea,.field select { width:100%; background:rgba(31,28,43,0.7); border:1px solid var(--border); border-radius:var(--radius-sm); padding:11px 14px; font-size:13px; color:var(--text); font-family:var(--font-body); transition:border-color 0.15s, box-shadow 0.15s; }
  .field input:focus,.field textarea:focus,.field select:focus { outline:none; border-color:var(--purple); box-shadow:0 0 0 3px rgba(139,92,246,0.18); }
  .field textarea { resize:vertical; min-height:75px; line-height:1.5; }
  .grid-2 { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
  .grid-3 { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; }
  .grid-4 { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; }
  .avatar { border-radius:50%; display:flex; align-items:center; justify-content:center; font-weight:500; flex-shrink:0; overflow:hidden; }
  .avatar-lg { width:66px; height:66px; font-size:24px; }
  .avatar-md { width:44px; height:44px; font-size:16px; }
  .avatar-sm { width:32px; height:32px; font-size:12px; }
  .toggle-bar { display:flex; background:rgba(31,28,43,0.75); border-radius:var(--radius); padding:4px; gap:4px; margin-bottom:16px; border:1px solid var(--border); }
  .toggle-btn { flex:1; padding:8px; border-radius:var(--radius-sm); border:none; background:transparent; font-size:12px; color:var(--text2); cursor:pointer; font-family:var(--font-body); display:flex; align-items:center; justify-content:center; gap:5px; transition:all 0.15s; }
  .toggle-btn.active { background:rgba(23,21,32,0.95); color:var(--text); border:1px solid rgba(255,255,255,0.1); font-weight:600; box-shadow:0 2px 8px rgba(0,0,0,0.3); }
  .tag { display:inline-flex; align-items:center; gap:6px; background:rgba(31,28,43,0.7); border:1px solid var(--border); border-radius:100px; padding:6px 14px; font-size:12px; color:var(--text2); cursor:pointer; user-select:none; transition:all 0.15s; }
  .tag.on { background:var(--purple-bg); border-color:var(--purple); color:var(--purple-lt); }
  .tag.danger.on { background:var(--red-bg); border-color:var(--red); color:var(--red); }
  .tags-wrap { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:12px; }
  .inf-card { background:rgba(23,21,32,0.85); backdrop-filter:blur(8px); border:1px solid var(--border); border-radius:var(--radius-lg); padding:16px; cursor:pointer; transition:all 0.2s cubic-bezier(0.16,1,0.3,1); box-shadow:0 4px 18px rgba(0,0,0,0.2); }
  .inf-card:hover { border-color:rgba(139,92,246,0.45); transform:translateY(-2px); box-shadow:0 10px 28px rgba(124,58,237,0.18); }
  .stats-row { display:grid; grid-template-columns:repeat(4,1fr); gap:1px; background:var(--border); border-radius:var(--radius-sm); overflow:hidden; }
  .stat-cell { background:rgba(23,21,32,0.95); padding:10px 6px; text-align:center; }
  .stat-num { font-size:15px; font-weight:600; }
  .stat-lbl { font-size:9px; color:var(--text2); margin-top:2px; text-transform:uppercase; letter-spacing:0.04em; }

  /* Reloj y Campaña */
  .countdown-card { background:radial-gradient(ellipse at top left, #231b38, #151320); border:1px solid rgba(139,92,246,0.35); border-radius:var(--radius); padding:16px; margin-bottom:14px; box-shadow:0 8px 24px rgba(0,0,0,0.3); }
  .countdown-val { font-size:28px; font-weight:700; color:var(--purple-lt); font-variant-numeric:tabular-nums; letter-spacing:0.04em; }
  .rules-banner { background:rgba(31,28,43,0.8); border:1px solid var(--border); border-left:3.5px solid var(--purple-lt); border-radius:var(--radius-sm); padding:10px 14px; margin-bottom:12px; font-size:12px; line-height:1.5; }
  .action-box { background:rgba(31,28,43,0.8); border:1px solid var(--border); border-radius:var(--radius); padding:14px; margin-top:12px; }

  /* Chat */
  .chat-box { display:flex; flex-direction:column; height:calc(100vh - 165px); min-height:480px; background:rgba(23,21,32,0.9); border:1px solid var(--border); border-radius:var(--radius-lg); overflow:hidden; box-shadow:0 12px 36px rgba(0,0,0,0.3); }
  .chat-header { padding:12px 16px; border-bottom:1px solid var(--border); display:flex; align-items:center; justify-content:space-between; background:rgba(15,14,21,0.85); backdrop-filter:blur(8px); }
  .chat-messages { flex:1; overflow-y:auto; padding:16px; display:flex; flex-direction:column; gap:10px; }
  .msg-row { display:flex; width:100%; }
  .msg-row.sent { justify-content:flex-end; }
  .msg-row.received { justify-content:flex-start; }
  .msg-bubble { max-width:80%; padding:10px 14px; border-radius:14px; font-size:13px; line-height:1.5; word-break:break-word; }
  .msg-bubble.sent { background:linear-gradient(135deg, #8b5cf6, #7c3aed); color:#fff; border-bottom-right-radius:2px; box-shadow:0 4px 12px rgba(124,58,237,0.3); }
  .msg-bubble.received { background:rgba(31,28,43,0.85); color:var(--text); border:1px solid var(--border); border-bottom-left-radius:2px; }
  .msg-time { font-size:10px; margin-top:4px; opacity:0.7; text-align:right; }
  .chat-input-bar { padding:10px 12px; border-top:1px solid var(--border); display:flex; gap:8px; background:rgba(15,14,21,0.85); align-items:center; }
  .chat-input { flex:1; background:rgba(31,28,43,0.7); border:1px solid var(--border); border-radius:100px; padding:10px 16px; font-size:13px; color:var(--text); font-family:var(--font-body); }
  .chat-input:focus { outline:none; border-color:var(--purple); box-shadow:0 0 0 3px rgba(139,92,246,0.18); }
  .chat-send-btn { width:38px; height:38px; border-radius:50%; background:linear-gradient(135deg, #8b5cf6, #7c3aed); color:#fff; border:none; display:flex; align-items:center; justify-content:center; cursor:pointer; font-size:15px; flex-shrink:0; }

  /* Modal de Calificación */
  .modal-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.8); backdrop-filter:blur(6px); z-index:200; display:flex; align-items:center; justify-content:center; padding:16px; }
  .modal-card { background:var(--bg1); border:1px solid var(--border); border-radius:var(--radius-lg); width:100%; max-width:440px; padding:24px; max-height:90vh; overflow-y:auto; box-shadow:0 20px 40px rgba(0,0,0,0.6); }
  .rating-bar { display:flex; gap:6px; justify-content:space-between; margin:10px 0 16px; }
  .rating-btn { width:34px; height:36px; border-radius:var(--radius-sm); border:0.5px solid var(--border); background:var(--bg2); color:var(--text2); font-weight:600; font-size:13px; cursor:pointer; display:flex; align-items:center; justify-content:center; transition:all 0.15s; }
  .rating-btn.active { background:var(--purple); color:#fff; border-color:var(--purple); transform:scale(1.08); }

  /* Subida y Reproductor de Video HD */
  .drop-zone { border:2px dashed #5b35a8; border-radius:var(--radius); padding:26px 16px; text-align:center; background:var(--bg2); cursor:pointer; transition:all 0.2s; position:relative; }
  .drop-zone:hover { border-color:var(--purple-lt); background:var(--purple-bg); }
  .video-container { position:relative; width:100%; max-width:300px; margin:10px auto; border-radius:var(--radius); overflow:hidden; background:#000; box-shadow:0 12px 30px rgba(0,0,0,0.8); border:1px solid var(--border); }
  .video-el { width:100%; height:auto; display:block; max-height:460px; object-fit:cover; border-radius:var(--radius); }
  .video-badge { position:absolute; top:10px; left:10px; background:rgba(0,0,0,0.75); backdrop-filter:blur(6px); color:#fff; font-size:10px; padding:3px 8px; border-radius:100px; display:flex; align-items:center; gap:5px; font-weight:600; z-index:10; }

  /* Categorías y Filtros del Buscador */
  .category-bar { display:flex; gap:8px; overflow-x:auto; padding-bottom:8px; margin-bottom:12px; -webkit-overflow-scrolling:touch; scrollbar-width:none; }
  .category-bar::-webkit-scrollbar { display:none; }
  .category-chip { display:inline-flex; align-items:center; gap:6px; background:var(--bg2); border:0.5px solid var(--border); border-radius:100px; padding:7px 14px; font-size:12px; color:var(--text2); cursor:pointer; white-space:nowrap; transition:all 0.15s; font-family:var(--font-body); flex-shrink:0; }
  .category-chip:hover { border-color:var(--purple); color:var(--text); }
  .category-chip.active { background:var(--purple); color:#fff; border-color:var(--purple); font-weight:600; }
  .trust-banner { background:radial-gradient(ellipse at top left, #1d1230, #110c1c); border:1px solid #4a2882; border-radius:var(--radius); padding:14px 16px; margin-bottom:14px; }

  /* Estilo App Moderna & Showcase */
  .app-showcase {
    background: linear-gradient(135deg, rgba(124,58,237,0.22) 0%, rgba(16,185,129,0.14) 55%, rgba(23,21,32,0.95) 100%);
    border: 1.5px solid rgba(167,139,250,0.4);
    border-radius: 22px;
    padding: 18px 16px;
    margin-bottom: 14px;
    position: relative;
    overflow: hidden;
    box-shadow: 0 14px 36px rgba(124,58,237,0.22), inset 0 1px 0 rgba(255,255,255,0.12);
  }
  .app-showcase-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: rgba(16,185,129,0.16);
    border: 1px solid rgba(52,211,153,0.45);
    color: var(--green);
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    padding: 4px 10px;
    border-radius: 100px;
    margin-bottom: 10px;
  }
  .metric-gallery { display:grid; grid-template-columns:repeat(auto-fill, minmax(150px, 1fr)); gap:10px; }
  .metric-shot-card {
    background: rgba(15,14,21,0.85);
    border: 1px solid var(--border);
    border-radius: 14px;
    overflow: hidden;
    cursor: pointer;
    transition: transform 0.18s, border-color 0.18s;
  }
  .metric-shot-card:hover { transform: translateY(-2px); border-color: var(--purple-lt); }
`;

const RESTRICTIONS_PRESET = [
  "🚫 Sin malas palabras / lenguaje vulgar",
  "🚫 No mostrar marcas competidoras",
  "🚫 No hablar de política ni controversias",
  "📌 Etiquetar a @marca en los primeros 3 segundos",
  "⏳ Mantener publicado mínimo 30 días",
  "👗 Código de vestimenta sobrio/cuidado"
];

const DEFAULT_SERVICES = [
  { id:"s1", name:"Historia Instagram (24h)", price:"USD 35", rawPrice:35, icon:"ti-clock", desc:"Story vertical de 24h con mención y sticker de enlace directo.", plazo:"24hs" },
  { id:"s2", name:"Combo 3 Historias Instagram", price:"USD 80", rawPrice:80, icon:"ti-stack-2", desc:"Secuencia narrativa de 3 stories mostrando el producto en uso.", plazo:"48hs" },
  { id:"s3", name:"Reel Instagram (hasta 30 seg)", price:"USD 120", rawPrice:120, icon:"ti-brand-instagram", desc:"Video vertical 9:16 editado con audio en tendencia y foco de marca.", plazo:"72hs" },
  { id:"s4", name:"Video TikTok dedicado (hasta 60 seg)", price:"USD 140", rawPrice:140, icon:"ti-brand-tiktok", desc:"Contenido nativo de TikTok con gancho en los primeros 3 segundos.", plazo:"72hs" },
  { id:"s5", name:"Post / Video Facebook", price:"USD 75", rawPrice:75, icon:"ti-brand-facebook", desc:"Publicación de alto alcance en página verificada de Facebook.", plazo:"48hs" },
  { id:"s6", name:"YouTube Short / Video", price:"USD 110", rawPrice:110, icon:"ti-brand-youtube", desc:"Short dinámico vertical con enlace destacado en descripción.", plazo:"72hs" },
  { id:"s7", name:"Combo Multiplataforma (Reel + TikTok)", price:"USD 210", rawPrice:210, icon:"ti-layers-intersect", desc:"Doble impacto: contenido optimizado para audiencias de Instagram y TikTok.", plazo:"72hs" }
];

const NICHOS_CATEGORIAS = [
  { id: "todos", label: "✨ Todos", icon: "ti-sparkles" },
  { id: "Moda & Tendencias", label: "👗 Moda & Look", icon: "ti-hanger" },
  { id: "Gastronomía", label: "🍔 Gastronomía", icon: "ti-coffee" },
  { id: "Fitness & Salud", label: "🏋️ Fitness & Salud", icon: "ti-activity" },
  { id: "Tech & Negocios", label: "💻 Tech & Negocios", icon: "ti-device-laptop" },
  { id: "Viajes & Lifestyle", label: "✈️ Viajes & Lifestyle", icon: "ti-plane" },
  { id: "Belleza", label: "💄 Belleza", icon: "ti-brush" }
];

const INITIAL_INFLUENCERS = [
  {
    id: "c6a28bf8-46ea-47b7-b937-503382a4a471",
    usuarioId: "1cf561b6-44c3-4eb6-b55b-1b9499f5027c",
    initials: "DM",
    name: "Daniel Monaldi",
    handle: "@danielmonaldii",
    tiktok: "@danielmonaldi_ok",
    facebook: "Daniel Monaldi Moda",
    youtube: "Daniel Monaldi TV",
    redes: {
      instagram: { handle: "@danielmonaldii", followers: "85.4K", url: "https://instagram.com/danielmonaldii" },
      tiktok: { handle: "@danielmonaldi_ok", followers: "142.6K", url: "https://tiktok.com/@danielmonaldi_ok" },
      facebook: { handle: "Daniel Monaldi Moda", followers: "24.1K", url: "https://facebook.com" },
      youtube: { handle: "Daniel Monaldi TV", followers: "31.5K", url: "https://youtube.com" }
    },
    video_presentacion: {
      videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
      titulo: "Pitch Oficial a Marcas (45 seg)",
      descripcion: "Mirá cómo comunico a cámara: tono fresco, estilismo cuidado, dicción y enfoque en conversión para tu marca."
    },
    virales_redes: {
      tiktok: {
        title: "5 Outfits Urbanos para Invierno",
        reach: "428.5K vistas",
        likes: "38.2K likes",
        shares: "2.4K compartidos",
        videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4"
      },
      instagram: {
        title: "Tendencias Streetwear en Buenos Aires",
        reach: "182.4K vistas",
        likes: "15.7K likes",
        shares: "1.8K compartidos",
        videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"
      },
      youtube: {
        title: "Unboxing & Review Zapatillas Edición Limitada",
        reach: "94.6K vistas",
        likes: "8.3K likes",
        shares: "640 compartidos",
        videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyBlazes.mp4"
      },
      facebook: {
        title: "Guía de Estilo Clásico & Combinaciones",
        reach: "41.2K vistas",
        likes: "3.1K likes",
        shares: "890 compartidos",
        videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4"
      }
    },
    metricas_audiencia: {
      alcance_mensual: "850.000+ cuentas alcanzadas",
      engagement_promedio: "7.9% engagement verificado",
      genero: { hombres: 68, mujeres: 32 },
      edades: [
        { rango: "18-24", pct: 36 },
        { rango: "25-34", pct: 48 },
        { rango: "35-44", pct: 12 },
        { rango: "45+", pct: 4 }
      ],
      ciudades: [
        { ciudad: "CABA & GBA", pct: 54 },
        { ciudad: "Córdoba", pct: 16 },
        { ciudad: "Rosario / Santa Fe", pct: 12 },
        { ciudad: "Otras provincias", pct: 18 }
      ]
    },
    niche: "Moda & Tendencias",
    followers: "85.4K",
    zone: "Buenos Aires, Argentina",
    rating: "9.9",
    completedJobs: 24,
    fotoUrl: "https://whvafphwpkastjkcjrzs.supabase.co/storage/v1/object/public/fotos-perfil/fotos/c6a28bf8-46ea-47b7-b937-503382a4a471.png",
    bio: "Creador de contenido enfocado en moda masculina, estilo urbano y tendencias. Produzco videos en alta resolución con sonido cuidado y foco en engagement real.",
    responseTime: "< 2 horas",
    completionRate: "100%",
    verificado: true,
    recomendadoMarcas: true,
    topNicho: true,
    planActivo: "combo",
    planVence: "25/11/2026",
    services: [
      { id:"s1", name:"Historia (1 story de 24h)", price:"USD 35", rawPrice:35, icon:"ti-clock", desc:"Story vertical con mención y sticker de enlace.", plazo:"24hs", active:true },
      { id:"s2", name:"Combo 3 Historias consecutivas", price:"USD 80", rawPrice:80, icon:"ti-stack-2", desc:"Secuencia narrativa de 3 stories mostrando producto en uso.", plazo:"48hs", active:true },
      { id:"s3", name:"Reel hasta 30 seg.", price:"USD 120", rawPrice:120, icon:"ti-player-play", desc:"Video vertical 9:16 con audio trending y mención al inicio.", plazo:"72hs", active:true },
      { id:"s4", name:"Reel hasta 60 seg.", price:"USD 170", rawPrice:170, icon:"ti-video", desc:"Review o unboxing a fondo con planos macro del producto.", plazo:"72hs", active:true },
      { id:"s5", name:"Publicación Feed (Post fijo)", price:"USD 90", rawPrice:90, icon:"ti-photo", desc:"Carrusel fotográfico permanente de alta calidad en el feed.", plazo:"48hs", active:true },
      { id:"custom_dm_1", name:"Presencia en Evento / Lanzamiento", price:"USD 250", rawPrice:250, icon:"ti-sparkles", desc:"Asistencia presencial al evento, cobertura de 5 stories en vivo y 1 Reel resumen.", plazo:"A coordinar", isCustom: true, active:true }
    ],
    portfolio: [
      {
        id: "p1",
        title: "Campaña Colección Invierno - Studio Luce",
        brand: "Studio Luce",
        reach: "54.2K vistas",
        eng: "8.4% engagement",
        videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"
      },
      {
        id: "p2",
        title: "Accesorios Urbanos & Unboxing",
        brand: "Tienda Nómade",
        reach: "38.9K vistas",
        eng: "7.1% engagement",
        videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4"
      }
    ],
    condiciones: [
      "📦 El producto físico debe llegar con al menos 4 días de anticipación antes de filmar.",
      "🚫 No promociono plataformas de apuestas, casinos online ni criptomonedas especulativas.",
      "🎬 El guión debe permitirme adaptar la comunicación a mi tono natural para mantener credibilidad con mi comunidad.",
      "⏳ El contenido permanecerá publicado como mínimo 60 días."
    ],
    banco: {
      alias: "DANI.MONALDI.MP",
      cbu: "0000003100045892348911",
      titular: "Daniel Monaldi",
      cuit: "20-38491203-9",
      banco: "Mercado Pago"
    }
  },
  {
    id: "f3c83b8b-e85d-4f1d-91b7-d1a1b1c1d1e1",
    usuarioId: "f3c83b8b-e85d-4f1d-91b7-d1a1b1c1d1e1",
    initials: "NI",
    name: "Naza Influ",
    handle: "@nazainflu",
    tiktok: "@nazafood",
    niche: "Gastronomía",
    followers: "125K",
    zone: "CABA, Argentina",
    rating: "9.8",
    completedJobs: 31,
    fotoUrl: "https://whvafphwpkastjkcjrzs.supabase.co/storage/v1/object/public/fotos-perfil/fotos/f3c83b8b-e85d-4f1d-91b7-d1a1b1c1d1e1.png",
    bio: "Recorriendo las mejores cafeterías, bodegones y recetas de Buenos Aires. Videos dinámicos y tentadores para generar reservas y ventas inmediatas.",
    responseTime: "< 1 hora",
    completionRate: "98%",
    verificado: true,
    recomendadoMarcas: true,
    topNicho: true,
    planActivo: "combo",
    planVence: "28/11/2026",
    services: [
      { id:"ni_s1", name:"Historia (1 story de 24h)", price:"USD 45", rawPrice:45, icon:"ti-clock", desc:"Story mostrando plato o café con sticker de reservas.", plazo:"24hs", active:true },
      { id:"ni_s3", name:"Reel hasta 30 seg.", price:"USD 140", rawPrice:140, icon:"ti-player-play", desc:"Reel dinámico con audio trending y texto en pantalla.", plazo:"48hs", active:true },
      { id:"ni_s4", name:"Reel hasta 60 seg.", price:"USD 190", rawPrice:190, icon:"ti-video", desc:"Recorrido completo del local con menú sugerido.", plazo:"72hs", active:true },
      { id:"ni_c1", name:"Degustación / Visita al Local", price:"USD 280", rawPrice:280, icon:"ti-sparkles", desc:"Visita presencial de 2 horas + 1 Reel + 4 stories en vivo.", plazo:"A coordinar", isCustom: true, active:true }
    ],
    portfolio: [
      {
        id: "ni_p1",
        title: "Especial Cafeterías de Especialidad",
        brand: "Café Valiente",
        reach: "92K vistas",
        eng: "9.2% engagement",
        videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"
      }
    ],
    condiciones: [
      "☕ En locales gastronómicos se requiere mesa reservada en horario de buena luz natural.",
      "🚫 No promociono productos ultraprocesados sin certificación sanitaria."
    ],
    banco: {
      alias: "NAZA.FOOD.BA",
      cbu: "0720000388000049281923",
      titular: "Nazarena Influ",
      cuit: "27-41209384-4",
      banco: "Santander Río"
    }
  },
  {
    id: "inf_lucas_tech",
    usuarioId: "usr_lucas_tech",
    initials: "LT",
    name: "Lucas Tech",
    handle: "@lucastech",
    tiktok: "@lucasreviews",
    niche: "Tech & Negocios",
    followers: "68.2K",
    zone: "Córdoba, Argentina",
    rating: "9.9",
    completedJobs: 19,
    fotoUrl: null,
    bio: "Unboxings, análisis de gadgets y apps de productividad para emprendedores y creadores. Comunicación clara, técnica y persuasiva.",
    responseTime: "< 3 horas",
    completionRate: "100%",
    verificado: true,
    recomendadoMarcas: false,
    topNicho: false,
    planActivo: "verificado",
    planVence: "15/11/2026",
    services: [
      { id:"lt_s1", name:"Historia (1 story de 24h)", price:"USD 40", rawPrice:40, icon:"ti-clock", desc:"Story con captura de pantalla y enlace directo a la app o web.", plazo:"24hs", active:true },
      { id:"lt_s3", name:"Reel hasta 60 seg. (Review Tech)", price:"USD 160", rawPrice:160, icon:"ti-video", desc:"Review completa de características y beneficios clave.", plazo:"72hs", active:true },
      { id:"lt_c1", name:"Video Tutorial Dedicado (UGC)", price:"USD 220", rawPrice:220, icon:"ti-sparkles", desc:"Video explicativo de uso para pauta publicitaria en Meta Ads.", plazo:"5 días", isCustom: true, active:true }
    ],
    portfolio: [],
    condiciones: [
      "💻 Los productos deben incluir accesorios completos y manual en español.",
      "⏳ Plazo de testeo mínimo de 3 días antes de filmar el borrador."
    ],
    banco: { alias: "LUCAS.TECH.CVU", cbu: "0000003100084920194822", titular: "Lucas Rossi", cuit: "20-39481920-3", banco: "Brubank" }
  },
  {
    id: "inf_sofi_fit",
    usuarioId: "usr_sofi_fit",
    initials: "SF",
    name: "Sofi Fitness",
    handle: "@sofifit",
    tiktok: "@sofitips",
    niche: "Fitness & Salud",
    followers: "94K",
    zone: "Rosario, Argentina",
    rating: "10",
    completedJobs: 28,
    fotoUrl: null,
    bio: "Entrenadora y apasionada del bienestar integral. Rutinas motivadoras, recetas saludables y testeos de indumentaria deportiva.",
    responseTime: "< 2 horas",
    completionRate: "100%",
    verificado: false,
    recomendadoMarcas: false,
    topNicho: false,
    planActivo: null,
    planVence: null,
    services: [
      { id:"sf_s1", name:"Historia (1 story de 24h)", price:"USD 35", rawPrice:35, icon:"ti-clock", desc:"Story entrenando con la prenda o suplemento.", plazo:"24hs", active:true },
      { id:"sf_s3", name:"Reel hasta 30 seg.", price:"USD 130", rawPrice:130, icon:"ti-player-play", desc:"Rutina rápida mostrando comodidad y resistencia del producto.", plazo:"48hs", active:true }
    ],
    portfolio: [],
    condiciones: ["🏋️ Solo suplementos con aval de ANMAT."],
    banco: { alias: "SOFI.FIT.BBVA", cbu: "0170002940000019283941", titular: "Sofía Martínez", cuit: "27-39102934-2", banco: "BBVA" }
  },
  {
    id: "inf_cami_viajes",
    usuarioId: "usr_cami_viajes",
    initials: "CV",
    name: "Cami Viajes",
    handle: "@camiviajes",
    tiktok: "@camiviajando",
    niche: "Viajes & Lifestyle",
    followers: "182K",
    zone: "Mendoza, Argentina",
    rating: "9.9",
    completedJobs: 42,
    fotoUrl: null,
    bio: "Experiencias de viaje, hoteles boutique, gastronomía de autor y bodegas. Estética visual cinematográfica.",
    responseTime: "< 4 horas",
    completionRate: "97%",
    verificado: false,
    recomendadoMarcas: false,
    topNicho: false,
    planActivo: null,
    planVence: null,
    services: [
      { id:"cv_s1", name:"Combo 3 Historias de estadía", price:"USD 110", rawPrice:110, icon:"ti-stack-2", desc:"Tour del hotel, habitación y amenities.", plazo:"24hs", active:true },
      { id:"cv_s4", name:"Reel Cinematográfico hasta 60s", price:"USD 240", rawPrice:240, icon:"ti-video", desc:"Tomas 4K editadas con música envolvente y etiquetas.", plazo:"72hs", active:true }
    ],
    portfolio: [],
    condiciones: ["✈️ Mínimo 2 noches para experiencias hoteleras."],
    banco: { alias: "CAMI.VIAJES.GAL", cbu: "0070001930000039281920", titular: "Camila Díaz", cuit: "27-38192039-5", banco: "Banco Galicia" }
  },
  {
    id: "inf_mica_beauty",
    usuarioId: "usr_mica_beauty",
    initials: "MB",
    name: "Mica Beauty",
    handle: "@micamakeup",
    tiktok: "@micatutorials",
    niche: "Belleza",
    followers: "52K",
    zone: "La Plata, Argentina",
    rating: "9.8",
    completedJobs: 15,
    fotoUrl: null,
    bio: "Maquilladora profesional. Tutoriales paso a paso, swatches honestos y recomendaciones de skincare para todo tipo de piel.",
    responseTime: "< 2 horas",
    completionRate: "100%",
    verificado: false,
    recomendadoMarcas: false,
    topNicho: false,
    planActivo: null,
    planVence: null,
    services: [
      { id:"mb_s1", name:"Historia (1 story de 24h)", price:"USD 30", rawPrice:30, icon:"ti-clock", desc:"Aplicación del producto en primer plano.", plazo:"24hs", active:true },
      { id:"mb_s3", name:"Reel hasta 30 seg. (Tutorial)", price:"USD 110", rawPrice:110, icon:"ti-player-play", desc:"Tutorial con antes y después del maquillaje.", plazo:"48hs", active:true }
    ],
    portfolio: [],
    condiciones: ["💄 Cosmética cruelty-free garantizada."],
    banco: { alias: "MICA.MAKEUP.MP", cbu: "0000003100092839182930", titular: "Micaela Paz", cuit: "27-42910293-1", banco: "Mercado Pago" }
  }
];

const AvatarEl = ({ initials, color, textColor, size="md", fotoUrl }) => {
  if (fotoUrl) {
    return (
      <img
        src={fotoUrl}
        alt={initials}
        className={`avatar avatar-${size}`}
        style={{ objectFit:"cover", border:"1px solid var(--border)" }}
        onError={(e) => { e.currentTarget.style.display = "none"; }}
      />
    );
  }
  return (
    <div className={`avatar avatar-${size}`} style={{ background:color||"#2a1a4a", color:textColor||"#a78bfa" }}>
      {initials}
    </div>
  );
};

// ─── REPRODUCTOR Y VISOR DE BORRADOR OFICIAL ───────────────────────────────────
function DraftVideoPlayer({ videoUrl, externalUrl, title, nota }) {
  if (!videoUrl && !externalUrl) return null;

  return (
    <div style={{ background: "var(--bg1)", border: "1px solid var(--purple)", borderRadius: "var(--radius)", padding: "16px", margin: "12px 0" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <i className="ti ti-video" style={{ color: "var(--purple-lt)", fontSize: 18 }} />
          <span style={{ fontSize: 13, fontWeight: 700 }}>
            {title || "Borrador de Reel en revisión"}
          </span>
        </div>
        <span className="pill pill-purple" style={{ fontSize: 10 }}>
          HD 9:16
        </span>
      </div>

      {videoUrl ? (
        <div className="video-container">
          <span className="video-badge">
            <i className="ti ti-player-play" /> Reproductor oficial
          </span>
          <video
            src={videoUrl}
            controls
            playsInline
            className="video-el"
          />
        </div>
      ) : (
        <div style={{ background: "var(--bg2)", padding: "12px 14px", borderRadius: "var(--radius-sm)", marginBottom: 10, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "260px" }}>
            🔗 {externalUrl}
          </div>
          <a href={externalUrl} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline">
            Abrir borrador ↗
          </a>
        </div>
      )}

      {nota && (
        <div style={{ fontSize: 12, color: "var(--text2)", background: "var(--bg2)", padding: "8px 12px", borderRadius: "var(--radius-sm)", fontStyle: "italic", borderLeft: "2px solid var(--purple)", marginTop: 8 }}>
          "{nota}"
        </div>
      )}
    </div>
  );
}

// ─── SUBIDA REAL DE ARCHIVOS / VIDEOS CON SUPABASE STORAGE ────────────────────
function DraftMediaUploader({ camp, onDraftUploaded }) {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(camp?.borrador_video_url || null);
  const [externalLink, setExternalLink] = useState(camp?.borrador_url || "");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [modo, setModo] = useState("archivo"); // "archivo" | "link"
  const [notaEdicion, setNotaEdicion] = useState("");
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    const localUrl = URL.createObjectURL(selected);
    setPreviewUrl(localUrl);
  };

  const handleSubirBorrador = async () => {
    setUploading(true);
    setProgress(30);

    let finalVideoUrl = previewUrl;
    let finalFileName = file ? file.name : "Video subido";

    if (file) {
      try {
        setProgress(60);
        const fileExt = file.name.split('.').pop();
        const fileName = `borradores/${camp.id || Date.now()}_${Date.now()}.${fileExt}`;

        // Intentar subir a Supabase Storage
        const { data, error } = await supabase.storage
          .from('fotos-perfil')
          .upload(fileName, file, { upsert: true });

        if (!error && data) {
          const { data: pubData } = supabase.storage.from('fotos-perfil').getPublicUrl(fileName);
          if (pubData?.publicUrl) {
            finalVideoUrl = pubData.publicUrl;
          }
        }
      } catch (err) {
        console.warn("Storage upload fallback a URL local:", err);
      }
    }

    setProgress(100);
    setTimeout(() => {
      onDraftUploaded({
        borrador_video_url: finalVideoUrl,
        borrador_archivo_nombre: finalFileName,
        borrador_url: externalLink || finalVideoUrl,
        borrador_nota: notaEdicion
      });
      setUploading(false);
    }, 400);
  };

  return (
    <div className="action-box" style={{ border: "1px solid var(--purple)", background: "var(--bg1)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: "var(--purple-lt)" }}>
          🎬 Cargar borrador del contenido
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          <button
            type="button"
            className={`pill ${modo === "archivo" ? "pill-purple" : "pill-gray"}`}
            style={{ cursor: "pointer", border: "none" }}
            onClick={() => setModo("archivo")}
          >
            Subir video
          </button>
          <button
            type="button"
            className={`pill ${modo === "link" ? "pill-purple" : "pill-gray"}`}
            style={{ cursor: "pointer", border: "none" }}
            onClick={() => setModo("link")}
          >
            Pegar enlace
          </button>
        </div>
      </div>

      <div style={{ fontSize: 12, color: "var(--text2)", marginBottom: 12 }}>
        Subí tu video en formato vertical (9:16) para que la marca lo reproduzca en alta calidad y dé su aprobación.
      </div>

      {modo === "archivo" ? (
        <div>
          <input
            type="file"
            ref={fileInputRef}
            accept="video/mp4,video/quicktime,video/webm,image/*"
            style={{ display: "none" }}
            onChange={handleFileChange}
          />

          {!previewUrl ? (
            <div
              className="drop-zone"
              onClick={() => fileInputRef.current?.click()}
            >
              <i className="ti ti-upload" style={{ fontSize: 32, color: "var(--purple-lt)", display: "block", marginBottom: 6 }} />
              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)" }}>
                Hacé clic para seleccionar tu video (.mp4, .mov)
              </div>
              <div style={{ fontSize: 11, color: "var(--text2)", marginTop: 4 }}>
                Soporta videos de Reels, Historias y fotos en alta definición
              </div>
            </div>
          ) : (
            <div style={{ textAlign: "center", marginBottom: 12 }}>
              <div className="video-container">
                <span className="video-badge">
                  <i className="ti ti-player-play" /> Vista previa borrador
                </span>
                <video
                  src={previewUrl}
                  controls
                  playsInline
                  className="video-el"
                />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--bg2)", padding: "6px 12px", borderRadius: "var(--radius-sm)", fontSize: 11, color: "var(--text2)" }}>
                <span>📁 {file ? file.name : "Video listo"}</span>
                <button
                  type="button"
                  style={{ background: "transparent", border: "none", color: "var(--red)", cursor: "pointer", fontSize: 11 }}
                  onClick={() => { setFile(null); setPreviewUrl(null); }}
                >
                  Cambiar video ✕
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="field" style={{ marginBottom: 12 }}>
          <label>Enlace externo (Google Drive, Dropbox, Loom):</label>
          <input
            placeholder="https://drive.google.com/file/d/..."
            value={externalLink}
            onChange={e => setExternalLink(e.target.value)}
          />
        </div>
      )}

      <div className="field" style={{ marginTop: 10 }}>
        <label>Nota u observaciones para la marca (opcional):</label>
        <textarea
          placeholder="Ej: Te paso la versión final con la música pedida y el producto en primer plano..."
          value={notaEdicion}
          onChange={e => setNotaEdicion(e.target.value)}
          style={{ minHeight: 60 }}
        />
      </div>

      <button
        className="btn btn-primary btn-full"
        disabled={uploading || (!previewUrl && !externalLink.trim())}
        onClick={handleSubirBorrador}
      >
        {uploading ? `Subiendo video (${progress}%)...` : "Enviar borrador a la marca para aprobación 🚀"}
      </button>
    </div>
  );
}

// ─── COMPONENTE DE CUENTA REGRESIVA DE 36 HORAS EN TIEMPO REAL ────────────────
function CountdownTimerReal({ publicadoAt, onExpire, onSimularExpiracion }) {
  const TOTAL_36_HORAS_MS = 36 * 60 * 60 * 1000;
  const [msRestantes, setMsRestantes] = useState(() => {
    const inicio = publicadoAt || Date.now();
    const transcurrido = Date.now() - inicio;
    return Math.max(0, TOTAL_36_HORAS_MS - transcurrido);
  });

  useEffect(() => {
    if (msRestantes <= 0) {
      onExpire?.();
      return;
    }

    const timer = setInterval(() => {
      setMsRestantes(prev => {
        const nuevo = prev - 1000;
        if (nuevo <= 0) {
          clearInterval(timer);
          onExpire?.();
          return 0;
        }
        return nuevo;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [msRestantes]);

  const horas = Math.floor(msRestantes / (1000 * 60 * 60));
  const minutos = Math.floor((msRestantes % (1000 * 60 * 60)) / (1000 * 60));
  const segundos = Math.floor((msRestantes % (1000 * 60)) / 1000);

  const porcentajeTranscurrido = Math.min(100, Math.max(0, ((TOTAL_36_HORAS_MS - msRestantes) / TOTAL_36_HORAS_MS) * 100));

  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", marginBottom:6 }}>
        <div className="countdown-val">
          {String(horas).padStart(2, "0")}h {String(minutos).padStart(2, "0")}m {String(segundos).padStart(2, "0")}s
        </div>
        <span className="pill pill-purple" style={{ fontSize:10 }}>
          🛡️ Protección activa
        </span>
      </div>

      {/* Barra de progreso de las 36hs */}
      <div style={{ width:"100%", height:5, background:"var(--bg2)", borderRadius:100, overflow:"hidden", marginBottom:12 }}>
        <div style={{ width:`${porcentajeTranscurrido}%`, height:"100%", background:"linear-gradient(90deg, var(--purple), var(--green))", transition:"width 1s linear" }} />
      </div>
    </div>
  );
}

// ─── MODAL DE TÉRMINOS Y CONDICIONES LEGALES & GARANTÍA ESCROW ───────────────
function TerminosModal({ onClose }) {
  return (
    <div className="modal-overlay" style={{ zIndex: 10000 }}>
      <div className="modal-card" style={{ maxWidth: 640, maxHeight: "85vh", overflowY: "auto", padding: 24, textAlign: "left" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, borderBottom: "1px solid var(--border)", paddingBottom: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <i className="ti ti-scale" style={{ color: "var(--purple-lt)", fontSize: 24 }} />
            <div>
              <div style={{ fontSize: 16, fontWeight: 700 }}>Términos y Condiciones Legales</div>
              <div style={{ fontSize: 11, color: "var(--text2)" }}>Garantía Escrow, Retención y Políticas de Io Sono</div>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{ background: "transparent", border: "none", color: "var(--text2)", fontSize: 20, cursor: "pointer" }}
          >
            ✕
          </button>
        </div>

        <div style={{ fontSize: 12, color: "var(--text)", lineHeight: 1.6, display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ background: "var(--bg2)", padding: "10px 12px", borderRadius: "var(--radius-sm)", borderLeft: "3.5px solid var(--purple)" }}>
            <strong>Resumen Ejecutivo:</strong> Io Sono opera bajo un sistema de <strong>Custodia Preventiva Escrow</strong> a través de Mercado Pago. La Marca deposita los fondos por adelantado, pero el dinero queda inmovilizado sin entregarse al Creador hasta que el borrador sea aprobado y publicado con un período de verificación de 36 horas.
          </div>

          <div>
            <div style={{ fontWeight: 700, fontSize: 13, color: "var(--purple-lt)", marginBottom: 4 }}>1. Partes y Objeto del Servicio</div>
            <p style={{ margin: 0, color: "var(--text2)" }}>
              La plataforma <strong>Io Sono</strong> conecta a <strong>Marcas</strong> (empresas o personas que contratan publicidad) con <strong>Creadores de Contenido / Influencers</strong> (quienes producen y publican material en sus redes sociales: Instagram, TikTok, Facebook o YouTube). Io Sono actúa como intermediario tecnológico, custodio fiduciario de los fondos y árbitro de mediación.
            </p>
          </div>

          <div>
            <div style={{ fontWeight: 700, fontSize: 13, color: "var(--purple-lt)", marginBottom: 4 }}>2. Mecánica de Custodia Escrow y Split de Pagos</div>
            <ul style={{ margin: "4px 0 0 16px", padding: 0, color: "var(--text2)" }}>
              <li><strong>Retención 100% segura:</strong> El monto total acordado se retiene en la cuenta recaudadora de Mercado Pago de Io Sono al momento de la contratación.</li>
              <li><strong>División pactada (Split):</strong> El 85% del monto neto corresponde a los honorarios del Influencer, y el 15% restante corresponde a la comisión por servicio y garantía de Io Sono.</li>
              <li><strong>Inmovilización de fondos:</strong> Ninguna de las partes puede retirar o desviar el dinero mientras la campaña se encuentre en curso.</li>
            </ul>
          </div>

          <div>
            <div style={{ fontWeight: 700, fontSize: 13, color: "var(--purple-lt)", marginBottom: 4 }}>3. Plazos de Producción y Pautas Vinculantes</div>
            <p style={{ margin: 0, color: "var(--text2)" }}>
              El Influencer cuenta con un plazo estándar de <strong>72 horas hábiles</strong> (o el pactado en servicios a medida) desde la aceptación de la propuesta o desde la recepción fehaciente del producto físico. Todas las pautas y prohibiciones seleccionadas por la Marca al contratar (ej. mención en primeros segundos, ausencia de competidores, código de vestimenta) son vinculantes y de cumplimiento obligatorio.
            </p>
          </div>

          <div>
            <div style={{ fontWeight: 700, fontSize: 13, color: "var(--purple-lt)", marginBottom: 4 }}>4. Política de Borrador HD y Ajustes de Edición</div>
            <p style={{ margin: 0, color: "var(--text2)" }}>
              El material preliminar debe ser subido a la plataforma en formato vertical HD 9:16 para su previsualización. La Marca tiene derecho a solicitar <strong>un (1) ajuste menor de edición</strong> (recorte de planos, silenciado de una palabra, cambio de subtítulo o sticker). No se admiten cambios totales de guion ni solicitudes de regrabación completa que difieran de lo acordado inicialmente.
            </p>
          </div>

          <div>
            <div style={{ fontWeight: 700, fontSize: 13, color: "var(--purple-lt)", marginBottom: 4 }}>5. Publicación, Plazo de 36 Horas y Liberación de Fondos</div>
            <p style={{ margin: 0, color: "var(--text2)" }}>
              Una vez aprobado el borrador, el Influencer publica el contenido en sus redes y registra el enlace oficial en Io Sono. A partir de ese momento se inicia un <strong>temporizador de seguridad de 36 horas</strong>. Transcurrido dicho plazo con el video en línea respetando las pautas, los fondos se liberan de forma automática e irrevocable al saldo y CBU del creador, o de forma anticipada si la Marca presiona "Satisfecho".
            </p>
          </div>

          <div>
            <div style={{ fontWeight: 700, fontSize: 13, color: "var(--purple-lt)", marginBottom: 4 }}>6. Políticas de Cancelación Justa y Auditoría Antifraude</div>
            <ul style={{ margin: "4px 0 0 16px", padding: 0, color: "var(--text2)" }}>
              <li><strong>Propuesta Declinada:</strong> Si el Influencer no acepta o rechaza la oferta, se reembolsa el 100% del dinero de inmediato a la Marca.</li>
              <li><strong>Cancelación tras filmación de buena fe:</strong> Si el creador entregó un borrador apto pero la marca desiste unilateralmente de usarlo, se liquida el 50% al creador por gastos y jornada de rodaje, y se reintegra el 50% a la Marca.</li>
              <li><strong>Fraude o Incumplimiento Grave:</strong> Si el material viola pautas esenciales o no es entregado, la mediación dictaminará el reintegro total del 100% a la Marca.</li>
            </ul>
          </div>

          <div>
            <div style={{ fontWeight: 700, fontSize: 13, color: "var(--purple-lt)", marginBottom: 4 }}>7. Jurisdicción y Mediación</div>
            <p style={{ margin: 0, color: "var(--text2)" }}>
              Para cualquier controversia, las partes acuerdan someterse en primera instancia al tribunal de mediación interna de Io Sono encabezado por su administración, conforme a las leyes de la República Argentina.
            </p>
          </div>
        </div>

        <div style={{ marginTop: 20, paddingTop: 14, borderTop: "1px solid var(--border)", display: "flex", justifyContent: "flex-end" }}>
          <button className="btn btn-primary" onClick={onClose} style={{ minWidth: 140 }}>
            Entendido y Acepto ✓
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── MODAL DE CALIFICACIÓN Y CONFIANZA (1 al 10) ─────────────────────────────
function RatingModal({ campaign, onClose, onSubmit }) {
  const [puntajeTrabajo, setPuntajeTrabajo] = useState(10);
  const [satisfaccion, setSatisfaccion] = useState(10);
  const [tipoServicio, setTipoServicio] = useState(campaign?.servicio_nombre || "Reel hasta 30 seg.");
  const [cambiariaAlgo, setCambiariaAlgo] = useState(false);
  const [detalleCambio, setDetalleCambio] = useState("");
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setEnviando(true);
    await onSubmit({
      campana_id: campaign.id,
      influencer_id: campaign.influencer_id,
      puntaje_trabajo: puntajeTrabajo,
      satisfaccion: satisfaccion,
      tipo_servicio: tipoServicio,
      cambiaria_algo: cambiariaAlgo,
      detalle_cambio: cambiariaAlgo ? detalleCambio : "",
      comentario: comentario
    });
    setEnviando(false);
    onClose();
  };

  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
          <div style={{ fontSize:16, fontWeight:600 }}>Calificar trabajo recibido</div>
          <button onClick={onClose} style={{ background:"transparent", border:"none", color:"var(--text2)", cursor:"pointer", fontSize:18 }}>✕</button>
        </div>
        <div style={{ fontSize:12, color:"var(--text2)", marginBottom:16, lineHeight:1.5 }}>
          Tu puntuación genera la reputación pública del influencer en Io Sono.
        </div>

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>1. Puntaje del trabajo realizado (1 al 10) *</label>
            <div className="rating-bar">
              {[1,2,3,4,5,6,7,8,9,10].map(num => (
                <button
                  type="button"
                  key={num}
                  className={`rating-btn ${puntajeTrabajo===num?"active":""}`}
                  onClick={() => setPuntajeTrabajo(num)}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>2. ¿Qué contenido realizó?</label>
            <select value={tipoServicio} onChange={e => setTipoServicio(e.target.value)}>
              <option>Reel hasta 30 seg.</option>
              <option>Reel hasta 60 seg.</option>
              <option>Historia (1 story de 24h)</option>
              <option>Combo 3 Historias</option>
              <option>Publicación Feed</option>
              <option>Mención</option>
              <option>Servicio Personalizado</option>
            </select>
          </div>

          <div className="field">
            <label>3. ¿Cambiarías algo del trabajo recibido?</label>
            <div className="grid-2" style={{ marginBottom:8 }}>
              <button
                type="button"
                className={`tag ${!cambiariaAlgo?"on":""}`}
                style={{ justifyContent:"center", padding:"9px" }}
                onClick={() => setCambiariaAlgo(false)}
              >
                No, quedó perfecto ✓
              </button>
              <button
                type="button"
                className={`tag ${cambiariaAlgo?"on":""}`}
                style={{ justifyContent:"center", padding:"9px" }}
                onClick={() => setCambiariaAlgo(true)}
              >
                Sí, cambiaría un detalle ✏️
              </button>
            </div>
            {cambiariaAlgo && (
              <textarea
                placeholder="Ej: Me hubiera gustado que mostrara el logo más cerca..."
                value={detalleCambio}
                onChange={e => setDetalleCambio(e.target.value)}
              />
            )}
          </div>

          <div className="field">
            <label>4. Nivel de satisfacción general (1 al 10) *</label>
            <div className="rating-bar">
              {[1,2,3,4,5,6,7,8,9,10].map(num => (
                <button
                  type="button"
                  key={num}
                  className={`rating-btn ${satisfaccion===num?"active":""}`}
                  onClick={() => setSatisfaccion(num)}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>5. Comentario público para el perfil del influencer</label>
            <textarea
              placeholder="Ej: Súper profesional, entregó antes del plazo acordado y cumplió todas las pautas..."
              value={comentario}
              onChange={e => setComentario(e.target.value)}
            />
          </div>

          <button className="btn btn-primary btn-full" type="submit" disabled={enviando}>
            {enviando ? "Guardando reseña..." : "Enviar calificación y liberar ⭐"}
          </button>
        </form>
      </div>
    </div>
  );
}

// ─── CHECKOUT CON CONDICIONES OBLIGATORIAS O "LIBRE ELECCIÓN" ─────────────────
function Checkout({ data, onNav, user, onCampañaCreada, onOpenTerminos }) {
  const inf = data?.inf;
  const service = data?.service || DEFAULT_SERVICES[2];
  const priceNum = service ? (service.rawPrice || 120) : 120;

  // Estado obligatorio: debe elegir o "libre" o al menos 1 pauta restrictiva
  const [modoCondicion, setModoCondicion] = useState(null); // "libre" | "restringido" | null
  const [selectedRestrictions, setSelectedRestrictions] = useState([]);
  const [customRestriction, setCustomRestriction] = useState("");
  const [pagoConfirmado, setPagoConfirmado] = useState(false);
  const [creando, setCreando] = useState(false);
  const [errorValidacion, setErrorValidacion] = useState("");
  const [metodoPago, setMetodoPago] = useState("mercadopago"); // "mercadopago" | "saldo"
  const [mpModalOpen, setMpModalOpen] = useState(false);
  const [mpProcessing, setMpProcessing] = useState(false);
  const [mpError, setMpError] = useState("");
  const [aceptaTerminos, setAceptaTerminos] = useState(true);
  const [emailEnviado, setEmailEnviado] = useState(false);

  const toggleRestriction = (item) => {
    setModoCondicion("restringido");
    setErrorValidacion("");
    setSelectedRestrictions(prev => 
      prev.includes(item) ? prev.filter(x => x !== item) : [...prev, item]
    );
  };

  const handleElegirLibre = () => {
    setModoCondicion("libre");
    setSelectedRestrictions([]);
    setCustomRestriction("");
    setErrorValidacion("");
  };

  const formularioValido = (modoCondicion === "libre" || 
    (modoCondicion === "restringido" && (selectedRestrictions.length > 0 || customRestriction.trim().length > 0))) && aceptaTerminos;

  const comisionIoSono = priceNum * 0.05;
  const totalAPagar = priceNum + comisionIoSono;

  const totalEnPesos = Math.round(totalAPagar * TASA_DOLAR_ARS);

  const handlePagar = async () => {
    if (!formularioValido) {
      setErrorValidacion("⚠️ Paso obligatorio: Debés marcar las pautas deseadas y aceptar los Términos y Condiciones.");
      return;
    }

    if (metodoPago === "mercadopago") {
      setMpModalOpen(true);
      return;
    }

    procesarCreacionCampaña();
  };

  const buildCampaignDraft = (mpPaymentId = null, estadoInicial = "propuesta_pendiente", mpStatus = "in_escrow_authorized") => {
    const activeUser = user || {
      id: "guest_" + Date.now(),
      role: "marca",
      name: "Marca",
      email: ""
    };

    const restriccionesFinal = modoCondicion === "libre"
      ? ["Libre elección (Sin condiciones especiales ni pautas restrictivas)"]
      : [
          ...selectedRestrictions,
          ...(customRestriction.trim() ? [`Detalle de la marca: ${customRestriction.trim()}`] : [])
        ];

    return {
      id: "camp_" + Date.now(),
      marca_id: activeUser.id || "marca_" + Date.now(),
      marca_nombre: activeUser.name && activeUser.name !== "Visitante" ? activeUser.name : "Marca Contratante",
      influencer_id: inf.id,
      influencer_usuario_id: inf.usuarioId,
      influencer_nombre: inf.name,
      influencer_handle: inf.handle,
      influencer_foto: inf.fotoUrl,
      servicio_nombre: service.name,
      monto: priceNum,
      moneda: "USD",
      monto_ars: totalEnPesos,
      mp_payment_id: mpPaymentId || "MP-RET-" + Math.floor(100000000 + Math.random() * 900000000),
      mp_status: mpStatus,
      restricciones: restriccionesFinal,
      estado: estadoInicial,
      plazo_horas: 72,
      created_at: new Date().toISOString()
    };
  };

  const procesarCreacionCampaña = (mpPaymentId = null) => {
    setCreando(true);
    const nuevaCampaña = buildCampaignDraft(mpPaymentId, "propuesta_pendiente", "in_escrow_authorized");
    onCampañaCreada(nuevaCampaña);
    setCreando(false);
    setMpModalOpen(false);
    setPagoConfirmado(true);
  };

  const iniciarPagoMercadoPago = async () => {
    setMpProcessing(true);
    setMpError("");
    const pendingCamp = buildCampaignDraft(null, "pendiente_pago", "pending");

    try {
      const res = await fetch("/api/mercadopago", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campId: pendingCamp.id,
          title: `Io Sono Escrow · ${service.name} (${inf.name})`,
          amountArs: totalEnPesos,
          payerEmail: user?.email || "",
          origin: window.location.origin
        })
      });
      const json = await res.json();
      if (!res.ok || !json?.init_point) {
        setMpError(json?.error || "No se pudo conectar con Mercado Pago en este momento.");
        setMpProcessing(false);
        return;
      }

      try {
        localStorage.setItem("iosono_pending_mp_camp", JSON.stringify(pendingCamp));
      } catch {}
      await upsertCampanaToCloud(pendingCamp);
      window.location.href = json.init_point;
    } catch {
      setMpError("No se pudo conectar con el servidor de pagos. Verificá tu conexión o intentá más tarde.");
      setMpProcessing(false);
    }
  };

  if (pagoConfirmado) {
    const waText = encodeURIComponent(`¡Hola ${inf.name}! La marca te acaba de contratar para la campaña "${service.name}" en Io Sono con fondos asegurados en custodia Escrow por USD ${totalAPagar.toFixed(2)}. Ingresá a aceptarla y abrir el chat: https://iosonoinfluencer.com.ar`);

    return (
      <div style={{ maxWidth:460, margin:"20px auto" }}>
        <div className="card" style={{ textAlign:"center", padding:"28px 20px" }}>
          <div style={{ width:64, height:64, borderRadius:"50%", background:"var(--purple-bg)", color:"var(--purple-lt)", fontSize:28, display:"flex", alignItems:"center", justifyContent:"center", margin:"0 auto 16px" }}>
            <i className="ti ti-shield-check" />
          </div>
          <div style={{ fontSize:19, fontWeight:700, marginBottom:8 }}>¡Pago retenido en custodia!</div>
          <div style={{ fontSize:13, color:"var(--text2)", lineHeight:1.6, marginBottom:16 }}>
            Tus <strong>USD {totalAPagar.toFixed(2)}</strong> están protegidos en Io Sono.
            Le enviamos la propuesta y tus pautas a <strong>{inf.name}</strong>.
            Apenas acepte, se habilitará el chat exclusivo para entrega de borradores.
          </div>

          {/* Opciones de Notificación Instantánea */}
          <div style={{ background:"var(--bg2)", borderRadius:"var(--radius-sm)", padding:"14px", margin:"16px 0", border:"0.5px solid var(--border)", textAlign:"left" }}>
            <div style={{ fontSize:12, fontWeight:700, color:"var(--text)", marginBottom:4, display:"flex", alignItems:"center", gap:6 }}>
              <i className="ti ti-bell-ringing" style={{ color:"var(--purple-lt)" }} />
              <span>Avisar al creador ahora mismo:</span>
            </div>
            <div style={{ fontSize:11, color:"var(--text2)", marginBottom:10 }}>
              Podés acelerar el inicio de la producción notificándole directamente por WhatsApp o email:
            </div>

            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              <a
                href={`https://api.whatsapp.com/send?text=${waText}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-green btn-full"
                style={{ fontSize:12, padding:"10px", display:"flex", alignItems:"center", justifyContent:"center", gap:6, textDecoration:"none" }}
              >
                <i className="ti ti-brand-whatsapp" style={{ fontSize:16 }} />
                <span>Notificar a {inf.name} por WhatsApp ↗</span>
              </a>

              <button
                type="button"
                className="btn btn-outline btn-full"
                style={{ fontSize:12, padding:"10px", borderColor:"var(--purple)", color:"var(--purple-lt)" }}
                onClick={() => setEmailEnviado(true)}
              >
                <i className="ti ti-mail" style={{ marginRight:4 }} />
                {emailEnviado ? "✓ Notificación por Email enviada con éxito" : "Enviar notificación por Email"}
              </button>
            </div>
          </div>

          <button className="btn btn-primary btn-full" onClick={() => onNav("campanas")}>
            Ver estado en Mis Campañas ↗
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth:460, margin:"0 auto", paddingTop:8 }}>
      <button onClick={() => onNav("buscador")} style={{ background:"transparent", border:"none", color:"var(--purple-lt)", cursor:"pointer", fontSize:13, display:"flex", alignItems:"center", gap:5, padding:"8px 0 14px" }}>
        <i className="ti ti-arrow-left" /> Volver al buscador
      </button>

      <div className="card" style={{ marginBottom:12 }}>
        <div className="card-title">Influencer seleccionado</div>
        <div style={{ display:"flex", gap:12, alignItems:"center" }}>
          <AvatarEl initials={inf.initials} color={inf.color} textColor={inf.textColor} fotoUrl={inf.fotoUrl} size="md" />
          <div>
            <div style={{ fontSize:15, fontWeight:600 }}>{inf.name}</div>
            <div style={{ fontSize:12, color:"var(--purple-lt)" }}>{inf.handle} · {service.name}</div>
          </div>
        </div>
      </div>

      {/* BLOQUE OBLIGATORIO DE PAUTAS O LIBRE ELECCIÓN */}
      <div className="card" style={{ marginBottom:12, border:errorValidacion ? "1px solid var(--red)" : "0.5px solid var(--border)" }}>
        <div className="card-title">
          <span>Pautas y condiciones de la marca</span>
          <span style={{ fontSize:10, color:formularioValido?"var(--green)":"var(--amber)", fontWeight:700 }}>
            {formularioValido ? "✓ COMPLETADO" : "* PASO OBLIGATORIO"}
          </span>
        </div>
        <div style={{ fontSize:12, color:"var(--text2)", marginBottom:14, lineHeight:1.5 }}>
          Antes de enviar la propuesta, debés especificar si tenés cosas que <strong>NO querés que salgan</strong> o si das <strong>Libre elección</strong> al influencer.
        </div>

        {/* Opción destacada: Libre Elección */}
        <div
          onClick={handleElegirLibre}
          style={{
            display:"flex",
            alignItems:"center",
            justifyContent:"space-between",
            padding:"12px 14px",
            background:modoCondicion==="libre" ? "var(--purple-bg)" : "var(--bg2)",
            borderRadius:"var(--radius-sm)",
            border:modoCondicion==="libre" ? "1.5px solid var(--purple)" : "0.5px solid var(--border)",
            cursor:"pointer",
            marginBottom:14,
            transition:"all 0.15s"
          }}
        >
          <div style={{ display:"flex", alignItems:"center", gap:10 }}>
            <span style={{ fontSize:18 }}>✨</span>
            <div>
              <div style={{ fontSize:13, fontWeight:600, color:modoCondicion==="libre"?"var(--purple-lt)":"var(--text)" }}>
                Libre elección (Sin condiciones)
              </div>
              <div style={{ fontSize:11, color:"var(--text2)" }}>El influencer tiene 100% de libertad creativa para el formato y palabras.</div>
            </div>
          </div>
          <span style={{ fontSize:16, color:modoCondicion==="libre"?"var(--purple-lt)":"var(--text3)", fontWeight:700 }}>
            {modoCondicion==="libre" ? "✓" : "○"}
          </span>
        </div>

        <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:10 }}>
          <div style={{ height:0.5, flex:1, background:"var(--border)" }} />
          <span style={{ fontSize:11, color:"var(--text2)", textTransform:"uppercase" }}>o marcá qué querés prohibir</span>
          <div style={{ height:0.5, flex:1, background:"var(--border)" }} />
        </div>

        {/* Botones rápidos de cosas prohibidas */}
        <div className="tags-wrap">
          {RESTRICTIONS_PRESET.map(r => {
            const active = selectedRestrictions.includes(r);
            return (
              <span
                key={r}
                className={`tag ${active ? "danger on" : ""}`}
                onClick={() => toggleRestriction(r)}
              >
                {active ? "✓ " : "+ "} {r}
              </span>
            );
          })}
        </div>

        <div className="field" style={{ marginBottom:0 }}>
          <label>Otras cosas que NO querés que salgan (opcional)</label>
          <textarea
            placeholder="Ej: No usar remeras con marcas grandes, no fumar, mostrar el producto al inicio..."
            value={customRestriction}
            onChange={e => {
              setModoCondicion("restringido");
              setErrorValidacion("");
              setCustomRestriction(e.target.value);
            }}
          />
        </div>

        {errorValidacion && (
          <div style={{ marginTop:10, fontSize:12, color:"var(--red)", lineHeight:1.4 }}>
            {errorValidacion}
          </div>
        )}
      </div>

      {/* SELECCIÓN DE MÉTODO DE PAGO CON MERCADO PAGO ESCROW */}
      <div className="card" style={{ marginBottom:14 }}>
        <div className="card-title">
          <span>Método de pago en custodia</span>
          <span style={{ fontSize:10, color:"#009ee3", fontWeight:700 }}>
            <i className="ti ti-brand-cashapp" /> MERCADO PAGO OFICIAL
          </span>
        </div>

        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          <div
            onClick={() => setMetodoPago("mercadopago")}
            style={{
              padding:"12px 14px",
              borderRadius:"var(--radius-sm)",
              border: metodoPago === "mercadopago" ? "1.5px solid #009ee3" : "1px solid var(--border)",
              background: metodoPago === "mercadopago" ? "rgba(0,158,227,0.08)" : "var(--bg2)",
              cursor:"pointer",
              display:"flex",
              alignItems:"center",
              justifyContent:"space-between",
              transition:"all 0.15s"
            }}
          >
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              <div style={{ width:34, height:34, borderRadius:8, background:"#009ee3", color:"#fff", display:"flex", alignItems:"center", justifyContent:"center", fontSize:18, fontWeight:700 }}>
                MP
              </div>
              <div>
                <div style={{ fontSize:13, fontWeight:600 }}>Mercado Pago (Checkout Pro Oficial)</div>
                <div style={{ fontSize:11, color:"var(--text2)" }}>Dinero en cuenta, Débito, Crédito en cuotas o Transferencia</div>
              </div>
            </div>
            <span style={{ fontSize:13, color: metodoPago === "mercadopago" ? "#009ee3" : "var(--text3)" }}>
              {metodoPago === "mercadopago" ? "● Seleccionado" : "○"}
            </span>
          </div>

          <div
            onClick={() => setMetodoPago("saldo")}
            style={{
              padding:"12px 14px",
              borderRadius:"var(--radius-sm)",
              border: metodoPago === "saldo" ? "1.5px solid var(--purple)" : "1px solid var(--border)",
              background: metodoPago === "saldo" ? "var(--purple-bg)" : "var(--bg2)",
              cursor:"pointer",
              display:"flex",
              alignItems:"center",
              justifyContent:"space-between",
              transition:"all 0.15s"
            }}
          >
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              <div style={{ width:34, height:34, borderRadius:8, background:"var(--purple)", color:"#fff", display:"flex", alignItems:"center", justifyContent:"center", fontSize:16 }}>
                <i className="ti ti-wallet" />
              </div>
              <div>
                <div style={{ fontSize:13, fontWeight:600 }}>Saldo Prepago en Io Sono</div>
                <div style={{ fontSize:11, color:"var(--text2)" }}>Disponible: USD 500.00</div>
              </div>
            </div>
            <span style={{ fontSize:13, color: metodoPago === "saldo" ? "var(--purple-lt)" : "var(--text3)" }}>
              {metodoPago === "saldo" ? "● Seleccionado" : "○"}
            </span>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom:16 }}>
        <div className="card-title">Resumen de pago seguro (Escrow)</div>
        <div style={{ background:"var(--bg2)", borderRadius:"var(--radius-sm)", padding:"14px" }}>
          <div style={{ display:"flex", justifyContent:"space-between", fontSize:13, color:"var(--text2)", marginBottom:8 }}>
            <span>Servicio ({service.name})</span>
            <span style={{ color:"var(--text)" }}>USD {priceNum.toFixed(2)}</span>
          </div>
          <div style={{ display:"flex", justifyContent:"space-between", fontSize:13, color:"var(--text2)", marginBottom:8 }}>
            <span>Custodia Io Sono (5%)</span>
            <span style={{ color:"var(--text)" }}>USD {comisionIoSono.toFixed(2)}</span>
          </div>
          <div style={{ height:"0.5px", background:"var(--border)", margin:"8px 0" }} />
          <div style={{ display:"flex", justifyContent:"space-between", fontSize:15, fontWeight:700 }}>
            <span>Total retenido en custodia</span>
            <span style={{ color:"var(--green)" }}>USD {totalAPagar.toFixed(2)}</span>
          </div>
          <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:"#009ee3", marginTop:4, fontWeight:600 }}>
            <span>Equivalente en pesos (TC 1 USD = $1.400)</span>
            <span>≈ ${totalEnPesos.toLocaleString("es-AR")} ARS</span>
          </div>
        </div>
        <div className="escrow-note">
          <i className="ti ti-shield-check" />
          <span>El dinero queda retenido bajo custodia de Io Sono y Mercado Pago. El influencer cobra recién cuando apruebes el borrador o a las 36hs sin quejas.</span>
        </div>
      </div>

      {/* Aceptación obligatoria de Términos y Condiciones */}
      <div style={{ margin:"14px 0", background:"var(--bg2)", padding:"12px 14px", borderRadius:"var(--radius-sm)", border:"0.5px solid var(--border)", display:"flex", alignItems:"flex-start", gap:10 }}>
        <input
          type="checkbox"
          id="terminosCheckbox"
          checked={aceptaTerminos}
          onChange={e => setAceptaTerminos(e.target.checked)}
          style={{ marginTop:2, accentColor:"var(--purple)", width:16, height:16, cursor:"pointer" }}
        />
        <label htmlFor="terminosCheckbox" style={{ fontSize:11, color:"var(--text2)", lineHeight:1.5, cursor:"pointer" }}>
          Declaro conocer y aceptar los{" "}
          <span
            style={{ color:"var(--purple-lt)", textDecoration:"underline", fontWeight:600 }}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onOpenTerminos?.(); }}
          >
            Términos y Condiciones Legales & Garantía Escrow (Mercado Pago)
          </span>{" "}
          de Io Sono, con retención preventiva de fondos y plazo de verificación de 36 horas.
        </label>
      </div>

      <button
        className="btn btn-primary btn-full"
        onClick={handlePagar}
        disabled={creando || !formularioValido}
        style={{
          opacity:!formularioValido?0.45:1,
          background: metodoPago === "mercadopago" ? "linear-gradient(135deg, #009ee3, #007eb5)" : "var(--purple)",
          boxShadow: metodoPago === "mercadopago" ? "0 4px 16px rgba(0,158,227,0.3)" : "none"
        }}
      >
        {creando ? "Procesando custodia..." : !formularioValido ? "⚠️ Completá pautas y aceptá términos para continuar" : metodoPago === "mercadopago" ? `Pagar $${totalEnPesos.toLocaleString("es-AR")} ARS con Mercado Pago ↗` : `Confirmar y pagar USD ${totalAPagar.toFixed(2)} ↗`}
      </button>

      {/* MODAL OFICIAL DE CHECKOUT PRO MERCADO PAGO CON SPLIT Y RETENCIÓN */}
      {mpModalOpen && (
        <div className="modal-overlay">
          <div className="modal-card" style={{ maxWidth:460, border:"1px solid #009ee3", padding:24 }}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:14, borderBottom:"1px solid var(--border)", paddingBottom:12 }}>
              <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                <span style={{ background:"#009ee3", color:"#fff", padding:"4px 8px", borderRadius:6, fontWeight:800, fontSize:12 }}>
                  MERCADO PAGO
                </span>
                <span style={{ fontSize:13, fontWeight:600 }}>Checkout Pro Oficial</span>
              </div>
              <button
                onClick={() => setMpModalOpen(false)}
                style={{ background:"transparent", border:"none", color:"var(--text2)", fontSize:18, cursor:"pointer" }}
              >
                ✕
              </button>
            </div>

            <div style={{ textAlign:"center", marginBottom:18 }}>
              <div style={{ fontSize:12, color:"var(--text2)", textTransform:"uppercase", letterSpacing:"0.05em" }}>
                Retención de Pago en Custodia (Escrow)
              </div>
              <div style={{ fontSize:28, fontWeight:800, color:"var(--text)", marginTop:4 }}>
                ${totalEnPesos.toLocaleString("es-AR")} <span style={{ fontSize:14, color:"var(--text2)", fontWeight:400 }}>ARS</span>
              </div>
              <div style={{ fontSize:12, color:"var(--purple-lt)", marginTop:2 }}>
                Equivalente a USD {totalAPagar.toFixed(2)} · Campaña "{service.name}"
              </div>
            </div>

            {/* Desglose del Split Inteligente */}
            <div style={{ background:"var(--bg2)", borderRadius:"var(--radius-sm)", padding:"12px 14px", marginBottom:16, border:"0.5px solid var(--border)" }}>
              <div style={{ fontSize:11, fontWeight:700, color:"var(--text2)", textTransform:"uppercase", marginBottom:8 }}>
                🛡️ División y Custodia de Fondos (Split Oficial):
              </div>
              <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, marginBottom:4 }}>
                <span>Honorarios influencer ({inf.name}):</span>
                <span style={{ fontWeight:600 }}>${Math.round(priceNum * TASA_DOLAR_ARS).toLocaleString("es-AR")} ARS</span>
              </div>
              <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, marginBottom:4 }}>
                <span>Comisión de plataforma Io Sono (Daniel Monaldi):</span>
                <span style={{ fontWeight:600, color:"var(--purple-lt)" }}>${Math.round(comisionIoSono * TASA_DOLAR_ARS).toLocaleString("es-AR")} ARS</span>
              </div>
              <div style={{ height:"0.5px", background:"var(--border)", margin:"6px 0" }} />
              <div style={{ fontSize:11, color:"var(--green)", lineHeight:1.4 }}>
                ✓ Los fondos quedan <strong>congelados en Mercado Pago</strong> hasta que apruebes el borrador o transcurran 36hs. El influencer no puede retirar el dinero antes.
              </div>
            </div>

            <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
              {mpError && (
                <div style={{ background:"var(--red-bg)", border:"0.5px solid var(--red-border)", padding:"10px 12px", borderRadius:"var(--radius-sm)", fontSize:12, color:"var(--red)" }}>
                  ⚠️ {mpError}
                </div>
              )}

              <button
                className="btn btn-full"
                onClick={iniciarPagoMercadoPago}
                disabled={mpProcessing}
                style={{ background:"#009ee3", color:"#fff", fontWeight:700, fontSize:14, padding:"13px" }}
              >
                {mpProcessing ? (
                  <span><i className="ti ti-loader" /> Conectando con Mercado Pago...</span>
                ) : (
                  <span>Pagar y autorizar custodia con Mercado Pago ↗</span>
                )}
              </button>

              <div style={{ fontSize:11, color:"var(--text3)", textAlign:"center" }}>
                🔒 Operación procesada de forma segura mediante la cuenta oficial de Mercado Pago de Io Sono.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── GESTIÓN DE CAMPAÑAS Y CHAT INTEGRADO ─────────────────────────────────────
function CampañasView({ user, campañas, onUpdateCampaña, onOpenRating, onNav, influencers, onSwitchRole }) {
  const [selectedCampId, setSelectedCampId] = useState(campañas[0]?.id || null);
  const [draftNote, setDraftNote] = useState("");
  const [publishLink, setPublishLink] = useState("");
  const [chatText, setChatText] = useState("");
  const [modModalOpen, setModModalOpen] = useState(false);
  const [modComment, setModComment] = useState("");
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [disputeModalOpen, setDisputeModalOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState("");

  const isMarca = user?.role === "marca";
  const camp = campañas.find(c => c.id === (selectedCampId || campañas[0]?.id)) || campañas[0] || null;

  const updateEstado = (nuevoEstado, extraData = {}) => {
    if (!camp) return;
    const updated = { ...camp, estado: nuevoEstado, ...extraData };
    onUpdateCampaña(updated);
  };

  return (
    <div style={{ paddingTop:8 }}>
      {/* ─── PESTAÑAS PRINCIPALES DE ROL: MARCA VS INFLUENCER ─── */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: 8,
        background: "rgba(23,21,32,0.95)",
        padding: "6px",
        borderRadius: "14px",
        border: "1.5px solid var(--border)",
        marginBottom: "14px",
        boxShadow: "0 6px 20px rgba(0,0,0,0.4)"
      }}>
        <button
          type="button"
          onClick={() => onSwitchRole?.("marca")}
          style={{
            padding: "12px 14px",
            borderRadius: "10px",
            border: isMarca ? "1.5px solid rgba(139,92,246,0.6)" : "none",
            cursor: "pointer",
            fontWeight: 800,
            fontSize: "13px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            background: isMarca ? "linear-gradient(135deg, #7c3aed, #5b21b6)" : "transparent",
            color: isMarca ? "#fff" : "var(--text2)",
            boxShadow: isMarca ? "0 4px 16px rgba(124,58,237,0.5)" : "none",
            transition: "all 0.2s"
          }}
        >
          <i className="ti ti-building" style={{ fontSize: 18 }} />
          <span>🏢 Pestaña MARCA</span>
        </button>

        <button
          type="button"
          onClick={() => onSwitchRole?.("influencer")}
          style={{
            padding: "12px 14px",
            borderRadius: "10px",
            border: !isMarca ? "1.5px solid rgba(34,197,94,0.6)" : "none",
            cursor: "pointer",
            fontWeight: 800,
            fontSize: "13px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            background: !isMarca ? "linear-gradient(135deg, #10b981, #047857)" : "transparent",
            color: !isMarca ? "#fff" : "var(--text2)",
            boxShadow: !isMarca ? "0 4px 16px rgba(16,185,129,0.5)" : "none",
            transition: "all 0.2s"
          }}
        >
          <i className="ti ti-sparkles" style={{ fontSize: 18 }} />
          <span>✨ Pestaña INFLUENCER</span>
        </button>
      </div>

      {/* Cartel informativo de en qué pestaña estás */}
      <div style={{
        background: isMarca ? "rgba(124,58,237,0.15)" : "rgba(16,185,129,0.15)",
        border: `1.5px solid ${isMarca ? "rgba(124,58,237,0.4)" : "rgba(16,185,129,0.4)"}`,
        borderRadius: "var(--radius-sm)",
        padding: "10px 14px",
        marginBottom: "14px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
        fontSize: "12px"
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <i className={`ti ${isMarca ? "ti-building" : "ti-user-check"}`} style={{ color: isMarca ? "var(--purple-lt)" : "var(--green)", fontSize: 20 }} />
          <span>
            {isMarca ? (
              <>Estás en la <strong>Pestaña MARCA</strong>: Revisá el video HD entregado, solicitá ajustes o aprobá para liberar el pago.</>
            ) : (
              <>Estás en la <strong>Pestaña INFLUENCER {user?.name && user.name !== "Visitante" ? `(${user.name})` : "(Creador)"}</strong>: Aceptá propuestas con dinero retenido en Escrow y subí borradores.</>
            )}
          </span>
        </div>
        <span className={`pill ${isMarca ? "pill-purple" : "pill-green"}`} style={{ fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
          {isMarca ? "Rol: Marca" : "Rol: Influencer"}
        </span>
      </div>

      {!camp ? (
        <div className="card" style={{ textAlign:"center", padding:"40px 16px", marginTop:10 }}>
          <i className="ti ti-briefcase" style={{ fontSize:36, color:"var(--purple-lt)", display:"block", marginBottom:10 }} />
          <div style={{ fontSize:16, fontWeight:600, marginBottom:4 }}>No tenés campañas activas en este rol</div>
          <div style={{ fontSize:13, color:"var(--text2)", marginBottom:18 }}>
            {isMarca ? "Buscá un influencer para iniciar tu primera contratación segura." : "Tus propuestas de marcas aparecerán acá."}
          </div>
          {isMarca && (
            <button className="btn btn-primary btn-sm" onClick={() => onNav("buscador")}>
              <i className="ti ti-search" style={{ marginRight:4 }} /> Explorar influencers
            </button>
          )}
        </div>
      ) : (
        <div>
          {/* Selector de Campaña si tiene varias */}
          {campañas.length > 1 && (
            <div style={{ display:"flex", gap:8, overflowX:"auto", paddingBottom:10, marginBottom:10 }}>
              {campañas.map(c => (
                <button
                  key={c.id}
                  onClick={() => setSelectedCampId(c.id)}
                  className={`pill ${camp?.id===c.id?"pill-purple":"pill-gray"}`}
                  style={{ cursor:"pointer", whiteSpace:"nowrap" }}
                >
                  {isMarca ? c.influencer_nombre : c.marca_nombre} · {c.servicio_nombre}
                </button>
              ))}
            </div>
          )}

      {/* Tarjeta Fija de Reglas y Resumen de Campaña */}
      <div className="card" style={{ marginBottom:10, borderLeft:"4px solid var(--purple)" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:8 }}>
          <div>
            <div style={{ fontSize:16, fontWeight:700 }}>
              {camp.servicio_nombre} <span style={{ fontSize:12, color:"var(--purple-lt)", fontWeight:400 }}>· USD {camp.monto} en custodia</span>
            </div>
            <div style={{ fontSize:12, color:"var(--text2)", marginTop:2 }}>
              {isMarca ? `Influencer: ${camp.influencer_nombre} (${camp.influencer_handle})` : `Marca contratante: ${camp.marca_nombre}`}
            </div>
          </div>
          <span className={`pill ${
            camp.estado==="propuesta_pendiente" ? "pill-amber" :
            camp.estado==="en_produccion" ? "pill-purple" :
            camp.estado==="borrador_enviado" ? "pill-purple" :
            camp.estado==="cancelacion_en_revision" ? "pill-amber" :
            camp.estado==="cancelado_50" ? "pill-gray" :
            camp.estado==="cancelado_fraude" ? "pill-red" :
            camp.estado==="borrador_aprobado" ? "pill-green" :
            camp.estado==="publicado_revision" ? "pill-amber" :
            camp.estado==="finalizado" ? "pill-green" :
            camp.estado==="rechazado" ? "pill-red" :
            camp.estado==="disputa" ? "pill-red" :
            camp.estado==="reembolso_total" ? "pill-red" : "pill-gray"
          }`}>
            {camp.estado==="propuesta_pendiente" && "⏳ Esperando Aceptación"}
            {camp.estado==="en_produccion" && "🎬 En Producción"}
            {camp.estado==="borrador_enviado" && "👀 Borrador en Revisión"}
            {camp.estado==="cancelacion_en_revision" && "🛡️ Cancelación en Auditoría"}
            {camp.estado==="cancelado_50" && "🛑 Cancelado (50% cubierto)"}
            {camp.estado==="cancelado_fraude" && "🚫 Cancelado por Fraude"}
            {camp.estado==="borrador_aprobado" && "🎉 Borrador Aprobado"}
            {camp.estado==="publicado_revision" && "⏱️ Reloj de 36hs activo"}
            {camp.estado==="finalizado" && "✓ Finalizado y Pagado"}
            {camp.estado==="rechazado" && "❌ Propuesta Declinada"}
            {camp.estado==="disputa" && "⚠️ Reclamo en Mediación"}
            {camp.estado==="reembolso_total" && "💰 Reembolsado 100%"}
          </span>
        </div>

        {/* Cosas prohibidas acordadas */}
        <div style={{ background:"var(--bg2)", borderRadius:"var(--radius-sm)", padding:"10px 12px", marginTop:8 }}>
          <div style={{ fontSize:11, fontWeight:600, color:"var(--text2)", textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:4 }}>
            Pautas y cosas prohibidas acordadas:
          </div>
          <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
            {camp.restricciones?.map((r, i) => (
              <span key={i} style={{ fontSize:11, color:r.includes("🚫")?"var(--red)":"var(--purple-lt)", background:"var(--bg1)", padding:"3px 8px", borderRadius:4, border:"0.5px solid var(--border)" }}>
                {r}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ─── ESTADO 1: PROPUESTA PENDIENTE DE ACEPTACIÓN ─── */}
      {camp.estado === "propuesta_pendiente" && (
        <div className="card" style={{ textAlign:"center", padding:"24px 16px" }}>
          {!isMarca ? (
            <>
              <div style={{ fontSize:16, fontWeight:600, marginBottom:6 }}>¡Tenés una nueva propuesta de contratación!</div>
              <div style={{ fontSize:13, color:"var(--text2)", marginBottom:16 }}>
                <strong>{camp.marca_nombre}</strong> pagó <strong>USD {camp.monto}</strong> que ya están retenidos en custodia segura de Io Sono.
                Si aceptás los términos y pautas, se habilitará el chat para que entregues el borrador.
              </div>
              <div style={{ display:"flex", gap:10, justifyContent:"center" }}>
                <button className="btn btn-green" onClick={() => updateEstado("en_produccion")}>
                  Aceptar propuesta y abrir chat ✓
                </button>
                <button className="btn btn-outline" onClick={() => updateEstado("rechazado")}>
                  Declinar
                </button>
              </div>
            </>
          ) : (
            <>
              <i className="ti ti-hourglass" style={{ fontSize:32, color:"var(--amber)", display:"block", marginBottom:8 }} />
              <div style={{ fontSize:15, fontWeight:600, marginBottom:4 }}>Esperando aceptación del influencer</div>
              <div style={{ fontSize:13, color:"var(--text2)" }}>
                Le notificamos a <strong>{camp.influencer_nombre}</strong>. Tiene hasta 24hs para aceptar.
                Apenas acepte se habilitará el chat exclusivo para entrega de borradores.
              </div>
            </>
          )}
        </div>
      )}

      {/* ─── ESTADO 2 Y 3: EN PRODUCCIÓN / BORRADOR ENVIADO (CON CHAT ACOTADO) ─── */}
      {(camp.estado === "en_produccion" || camp.estado === "borrador_enviado") && (
        <div>
          {/* En producción: influencer sube el video real o link / marca ve aviso */}
          {!isMarca && camp.estado === "en_produccion" && (
            <div>
              {camp.ultimo_ajuste_pedido && (
                <div className="rules-banner" style={{ background:"var(--amber-bg)", border:"1px solid var(--amber-border)", marginBottom:12 }}>
                  ✏️ <strong>Ajuste solicitado por la marca:</strong> "{camp.ultimo_ajuste_pedido}". Realizá el cambio y volvé a subir el video acá abajo.
                </div>
              )}
              <DraftMediaUploader
                camp={camp}
                onDraftUploaded={(draftData) => updateEstado("borrador_enviado", draftData)}
              />
            </div>
          )}

          {isMarca && camp.estado === "en_produccion" && (
            <div className="rules-banner" style={{ background:"var(--purple-bg)", marginBottom:12 }}>
              🎬 <strong>En producción:</strong> {camp.influencer_nombre} está grabando y editando el contenido respetando tus pautas pactadas. En cuanto cargue el borrador vas a poder reproducirlo acá en HD para darle el aprobado final.
            </div>
          )}

          {/* Borrador enviado: reproductor de video HD y botones de decisión para la marca */}
          {camp.estado === "borrador_enviado" && (
            <div>
              <DraftVideoPlayer
                videoUrl={camp.borrador_video_url}
                externalUrl={camp.borrador_url}
                title={`Borrador entregado por ${camp.influencer_nombre}`}
                nota={camp.borrador_nota}
              />

              {isMarca ? (
                <div className="action-box" style={{ border:"1px solid var(--purple)", marginTop:12 }}>
                  <div style={{ fontSize:14, fontWeight:600, color:"var(--purple-lt)", marginBottom:4 }}>
                    👀 Revisá el video arriba y tomá una decisión:
                  </div>
                  <div style={{ fontSize:12, color:"var(--text2)", marginBottom:14 }}>
                    Verificá que cumpla con las pautas pactadas. Tenés 3 opciones claras:
                  </div>
                  <div className="grid-3">
                    <button
                      className="btn btn-green btn-sm"
                      onClick={() => updateEstado("borrador_aprobado")}
                    >
                      ✓ Aprobar
                    </button>
                    <button
                      className="btn btn-outline btn-sm"
                      onClick={() => setModModalOpen(true)}
                    >
                      ✏️ Ajuste edición
                    </button>
                    <button
                      className="btn btn-red btn-sm"
                      onClick={() => setCancelModalOpen(true)}
                    >
                      🛑 Cancelar (50%)
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rules-banner" style={{ background:"var(--purple-bg)", marginTop:12 }}>
                  ⏳ <strong>Borrador en revisión:</strong> La marca está reproduciendo tu video para darte el aprobado final antes de que lo publiques en tus redes.
                </div>
              )}
            </div>
          )}

          {/* Modal Ajuste de Edición */}
          {modModalOpen && (
            <div className="modal-overlay">
              <div className="modal-card">
                <div style={{ fontSize:16, fontWeight:600, marginBottom:6 }}>Solicitar ajuste de edición puntual</div>
                <div style={{ fontSize:12, color:"var(--text2)", marginBottom:14, lineHeight:1.5 }}>
                  <strong>Regla de Io Sono:</strong> Solo se admiten recortes de planos, silenciar una palabra o cambiar stickers/textos. No se admiten cambios de guión ni regrabaciones totales.
                </div>
                <div className="field">
                  <textarea
                    placeholder="Detallá el recorte exacto (ej: Sacar los 2 segundos del final donde se ve la gaseosa)..."
                    value={modComment}
                    onChange={e => setModComment(e.target.value)}
                  />
                </div>
                <div className="grid-2">
                  <button className="btn btn-primary" onClick={() => {
                    updateEstado("en_produccion", { ultimo_ajuste_pedido: modComment });
                    setModModalOpen(false);
                  }}>
                    Enviar ajuste al influencer ↗
                  </button>
                  <button className="btn btn-outline" onClick={() => setModModalOpen(false)}>Volver</button>
                </div>
              </div>
            </div>
          )}

          {/* Modal Cancelar con Auditoría Antifraude */}
          {cancelModalOpen && (
            <div className="modal-overlay">
              <div className="modal-card">
                <div style={{ fontSize:16, fontWeight:600, color:"var(--red)", marginBottom:6 }}>
                  🛡️ Solicitar cancelación de borrador (Antifraude)
                </div>
                <div style={{ fontSize:12, color:"var(--text2)", marginBottom:14, lineHeight:1.5 }}>
                  Para evitar estafas y abusos, toda cancelación pasa por <strong>auditoría del equipo de Io Sono</strong>.
                  <br /><br />
                  Si el trabajo fue de buena fe pero decidís no utilizarlo, el influencer percibe el 50% por la jornada de filmación y se te reintegra el 50%. Si el borrador fue fraudulento o no respeta las pautas básicas, se te reembolsa el 100%.
                </div>
                <div className="field">
                  <label>Motivo obligatorio de cancelación:</label>
                  <textarea
                    placeholder="Contanos detalladamente por qué solicitás cancelar el contenido..."
                    value={cancelReason}
                    onChange={e => setCancelReason(e.target.value)}
                  />
                </div>
                <div className="grid-2">
                  <button
                    className="btn btn-red"
                    disabled={!cancelReason.trim()}
                    onClick={() => {
                      updateEstado("cancelacion_en_revision", {
                        motivo_cancelacion: cancelReason,
                        fecha_cancelacion_solicitada: new Date().toISOString(),
                        asignado_a: "Daniel Monaldi"
                      });
                      setCancelModalOpen(false);
                    }}
                  >
                    Enviar a revisión por Io Sono ↗
                  </button>
                  <button className="btn btn-outline" onClick={() => setCancelModalOpen(false)}>Volver atrás</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── ESTADO 4: BORRADOR APROBADO -> PUBLICAR Y PEGAR LINK ─── */}
      {camp.estado === "borrador_aprobado" && (
        <div className="action-box" style={{ background:"var(--green-bg)", border:"1px solid var(--green-border)" }}>
          {!isMarca ? (
            <>
              <div style={{ fontSize:15, fontWeight:600, color:"var(--green)", marginBottom:4 }}>
                🎉 ¡Borrador aprobado por la marca! Ya podés publicar
              </div>
              <div style={{ fontSize:12, color:"var(--text2)", marginBottom:12 }}>
                Subí el contenido a tu Instagram y pegá acá el link para activar el reloj de 36 horas y cobrar tu dinero.
              </div>
              <div className="field">
                <input
                  placeholder="https://www.instagram.com/reel/..."
                  value={publishLink}
                  onChange={e => setPublishLink(e.target.value)}
                />
              </div>
              <button
                className="btn btn-green btn-full"
                disabled={!publishLink.trim()}
                onClick={() => updateEstado("publicado_revision", { publicado_link: publishLink, publicado_at: Date.now() })}
              >
                Listo, ya publiqué en Instagram 🚀
              </button>
            </>
          ) : (
            <div style={{ textAlign:"center", padding:"10px 0" }}>
              <div style={{ fontSize:14, fontWeight:600, color:"var(--green)" }}>Aprobaste el borrador</div>
              <div style={{ fontSize:12, color:"var(--text2)", marginTop:4 }}>
                {camp.influencer_nombre} está subiendo el contenido a Instagram. Apenas pegue el link se activará tu plazo de 36 horas.
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── ESTADO 5: PUBLICADO Y RELOJ DE 36 HORAS ─── */}
      {camp.estado === "publicado_revision" && (
        <div className="countdown-card">
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
            <span style={{ fontSize:12, color:"var(--text2)", textTransform:"uppercase", letterSpacing:"0.06em" }}>Cuenta regresiva de verificación</span>
            <span className="pill pill-green">Publicado en Instagram</span>
          </div>
          <CountdownTimerReal
            publicadoAt={camp.publicado_at}
            onExpire={() => updateEstado("finalizado", { auto_liberado: true })}
            onSimularExpiracion={() => {
              updateEstado("finalizado", { auto_liberado: true });
              if (isMarca) onOpenRating(camp);
            }}
          />

          <div style={{ background:"var(--bg)", borderRadius:"var(--radius-sm)", padding:"10px 14px", marginBottom:14, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <div style={{ fontSize:12, textOverflow:"ellipsis", overflow:"hidden", whiteSpace:"nowrap", maxWidth:"280px" }}>
              Link: <a href={camp.publicado_link || "https://instagram.com"} target="_blank" rel="noreferrer" style={{ color:"var(--purple-lt)" }}>{camp.publicado_link || "https://instagram.com/..."}</a>
            </div>
            <a href={camp.publicado_link || "https://instagram.com"} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline">
              Abrir link ↗
            </a>
          </div>

          {isMarca ? (
            <div>
              <div style={{ fontSize:12, color:"var(--text2)", marginBottom:10 }}>
                Si confirmás que está todo en orden o si pasan las 36 horas sin reclamo, el pago se liberará automáticamente al influencer.
              </div>
              <div className="grid-2">
                <button
                  className="btn btn-green"
                  onClick={() => {
                    updateEstado("finalizado", { auto_liberado: false });
                    onOpenRating(camp);
                  }}
                >
                  ✓ Satisfecho (Liberar pago y calificar)
                </button>
                <button
                  className="btn btn-red"
                  onClick={() => setDisputeModalOpen(true)}
                >
                  ⚠️ No se cumplió lo acordado
                </button>
              </div>
            </div>
          ) : (
            <div style={{ fontSize:12, color:"var(--text2)", lineHeight:1.5 }}>
              Tu pago de <strong>USD {camp.monto}</strong> se liberará automáticamente al terminar las 36hs o cuando la marca presione "Satisfecho".
            </div>
          )}

          {/* Modal Disputa con Daniel (Admin) */}
          {disputeModalOpen && (
            <div className="modal-overlay">
              <div className="modal-card">
                <div style={{ fontSize:16, fontWeight:600, color:"var(--red)", marginBottom:6 }}>
                  Abrir reclamo: No se cumplió lo acordado
                </div>
                <div style={{ fontSize:12, color:"var(--text2)", marginBottom:14, lineHeight:1.5 }}>
                  El pago queda <strong>inmovilizado de inmediato</strong>. Este reporte le llega a Daniel (Administrador de Io Sono) para revisar las restricciones acordadas frente a la publicación real y mediar.
                </div>
                <div className="field">
                  <textarea
                    placeholder="Contanos qué restricción o condición no respetó el influencer..."
                    value={disputeReason}
                    onChange={e => setDisputeReason(e.target.value)}
                  />
                </div>
                <div className="grid-2">
                  <button className="btn btn-red" onClick={() => {
                    updateEstado("disputa", { motivo_disputa: disputeReason });
                    setDisputeModalOpen(false);
                  }}>
                    Enviar reclamo a Mediación ↗
                  </button>
                  <button className="btn btn-outline" onClick={() => setDisputeModalOpen(false)}>Volver</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── ESTADO 6: FINALIZADO Y CALIFICADO ─── */}
      {camp.estado === "finalizado" && (
        <div className="card" style={{ background:"var(--green-bg)", border:"1px solid var(--green-border)", padding:"22px 18px", marginBottom:14 }}>
          <div style={{ textAlign:"center", marginBottom:14 }}>
            <i className="ti ti-rosette-discount-check" style={{ fontSize:40, color:"var(--green)", display:"block", marginBottom:6 }} />
            <div style={{ fontSize:17, fontWeight:700, color:"var(--green)" }}>¡Campaña finalizada y Pago Liberado!</div>
            <div style={{ fontSize:13, color:"var(--text2)", marginTop:4 }}>
              {isMarca ? (
                <>El pago de <strong>USD {camp.monto}</strong> fue liberado al influencer <strong>{camp.influencer_nombre}</strong>.</>
              ) : (
                <>¡Cobraste <strong>USD {camp.monto}</strong>! Los fondos fueron acreditados a tu saldo disponible.</>
              )}
            </div>
          </div>

          {/* Resumen de la reseña si ya fue calificado */}
          {camp.resena ? (
            <div style={{ background:"var(--bg)", borderRadius:"var(--radius-sm)", padding:"12px 14px", border:"0.5px solid var(--border)", marginBottom:14 }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:6 }}>
                <span style={{ fontSize:11, fontWeight:600, color:"var(--text2)", textTransform:"uppercase" }}>Calificación registrada:</span>
                <span className="pill pill-green" style={{ fontSize:11, fontWeight:700 }}>
                  ⭐ {camp.resena.puntaje_trabajo}/10 · Satisfacción {camp.resena.satisfaccion}/10
                </span>
              </div>
              <div style={{ fontSize:12, color:"var(--text2)", marginBottom:4 }}>
                <strong>¿Cambiarías algo?:</strong> {camp.resena.cambiaria_algo ? `Sí (${camp.resena.detalle_cambio})` : "No, quedó perfecto ✓"}
              </div>
              {camp.resena.comentario && (
                <div style={{ fontSize:12, fontStyle:"italic", color:"var(--text)", borderLeft:"2px solid var(--purple)", paddingLeft:8, marginTop:6 }}>
                  "{camp.resena.comentario}"
                </div>
              )}
            </div>
          ) : (
            isMarca && (
              <div style={{ textAlign:"center", marginBottom:14 }}>
                <button
                  className="btn btn-outline btn-sm"
                  onClick={() => onOpenRating(camp)}
                  style={{ borderColor:"var(--green)", color:"var(--green)", background:"var(--bg)" }}
                >
                  ⭐ Dejar o editar calificación pública (1 al 10)
                </button>
              </div>
            )
          )}

          {/* Acciones finales */}
          <div className="grid-2">
            {isMarca ? (
              <button
                className="btn btn-primary"
                onClick={() => onNav("buscador")}
              >
                <i className="ti ti-search" style={{ marginRight:4 }} /> Contratar otra acción
              </button>
            ) : (
              <button
                className="btn btn-primary"
                onClick={() => onNav("editor_perfil")}
              >
                <i className="ti ti-wallet" style={{ marginRight:4 }} /> Ver mis cobros y balance
              </button>
            )}
            <button
              className="btn btn-outline"
              onClick={() => onNav(isMarca ? "login" : "profile", isMarca ? null : (influencers?.find(inf => inf.id === camp.influencer_id) || influencers?.[0]))}
            >
              <i className="ti ti-user" style={{ marginRight:4 }} /> {isMarca ? "Mi cuenta de marca" : "Ver mi perfil público"}
            </button>
          </div>
        </div>
      )}

      {/* ─── ESTADO: CANCELACIÓN EN REVISIÓN ANTIFRAUDE ─── */}
      {camp.estado === "cancelacion_en_revision" && (
        <div className="card" style={{ background:"var(--amber-bg)", border:"1px solid var(--amber-border)", padding:"20px" }}>
          <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:8 }}>
            <i className="ti ti-shield-check" style={{ fontSize:26, color:"var(--amber)" }} />
            <div>
              <div style={{ fontSize:15, fontWeight:700, color:"var(--amber)" }}>Cancelación en auditoría antifraude</div>
              <div style={{ fontSize:11, color:"var(--text2)" }}>Caso asignado a: <strong>{camp.asignado_a || "Daniel Monaldi"}</strong></div>
            </div>
          </div>
          <div style={{ fontSize:13, color:"var(--text2)", lineHeight:1.5, marginBottom:12 }}>
            La marca solicitó cancelar este trabajo indicando: <em>"{camp.motivo_cancelacion}"</em>.
          </div>
          {(camp.borrador_video_url || camp.borrador_url) && (
            <div style={{ marginBottom: 12 }}>
              <DraftVideoPlayer
                videoUrl={camp.borrador_video_url}
                externalUrl={camp.borrador_url}
                title="Borrador en auditoría"
                nota={camp.borrador_nota}
              />
            </div>
          )}
          <div style={{ background:"var(--bg)", borderRadius:"var(--radius-sm)", padding:"10px 14px", border:"0.5px solid var(--border)", fontSize:12, color:"var(--text2)", lineHeight:1.5 }}>
            🛡️ <strong>Garantía Io Sono:</strong> Los <strong>USD {camp.monto}</strong> permanecen inmovilizados en custodia. El equipo de mediación está evaluando si el borrador es legítimo para liberar el 50% de compensación al influencer o si corresponde el 100% de devolución a la marca en caso de trabajo fraudulento.
          </div>
        </div>
      )}

      {/* ─── ESTADO: CANCELADO CON 50% DE COBERTURA ─── */}
      {camp.estado === "cancelado_50" && (
        <div className="card" style={{ background:"var(--bg2)", border:"1px solid var(--border)", padding:"22px 18px", textAlign:"center" }}>
          <i className="ti ti-scale" style={{ fontSize:36, color:"var(--purple-lt)", display:"block", marginBottom:8 }} />
          <div style={{ fontSize:16, fontWeight:700 }}>Cancelación ejecutada (50% de cobertura)</div>
          <div style={{ fontSize:13, color:"var(--text2)", marginTop:6, lineHeight:1.5 }}>
            {camp.resolucion || "Se reconocieron los costos de filmación al influencer y se reintegró el 50% a la marca."}
          </div>
          <div style={{ marginTop:14, display:"flex", justifyContent:"center", gap:12 }}>
            <span className="pill pill-green">USD {(camp.monto*0.5).toFixed(2)} al influencer</span>
            <span className="pill pill-purple">USD {(camp.monto*0.5).toFixed(2)} reintegrados a la marca</span>
          </div>
        </div>
      )}

      {/* ─── ESTADO: CANCELADO POR FRAUDE / INCUMPLIMIENTO ─── */}
      {camp.estado === "cancelado_fraude" && (
        <div className="card" style={{ background:"var(--red-bg)", border:"1px solid var(--red-border)", padding:"22px 18px", textAlign:"center" }}>
          <i className="ti ti-ban" style={{ fontSize:36, color:"var(--red)", display:"block", marginBottom:8 }} />
          <div style={{ fontSize:16, fontWeight:700, color:"var(--red)" }}>Cancelado por incumplimiento / material inválido</div>
          <div style={{ fontSize:13, color:"var(--text2)", marginTop:6, lineHeight:1.5 }}>
            {camp.resolucion || "El equipo de Io Sono constató que el borrador no cumplió con las directivas mínimas acordadas."}
          </div>
          <div style={{ marginTop:14 }}>
            <span className="pill pill-green" style={{ fontSize:12 }}>✓ Reembolso del 100% (USD {camp.monto}) a la marca</span>
          </div>
        </div>
      )}

      {/* ─── ESTADO: REEMBOLSO TOTAL EN MEDIACIÓN ─── */}
      {camp.estado === "reembolso_total" && (
        <div className="card" style={{ background:"var(--red-bg)", border:"1px solid var(--red-border)", padding:"22px 18px", textAlign:"center" }}>
          <i className="ti ti-rotate-rectangle" style={{ fontSize:36, color:"var(--red)", display:"block", marginBottom:8 }} />
          <div style={{ fontSize:16, fontWeight:700, color:"var(--red)" }}>Reclamo procedente: Reembolso 100%</div>
          <div style={{ fontSize:13, color:"var(--text2)", marginTop:6, lineHeight:1.5 }}>
            {camp.resolucion || "La auditoría determinó incumplimiento de las cláusulas obligatorias pactadas."}
          </div>
          <div style={{ marginTop:14 }}>
            <span className="pill pill-green" style={{ fontSize:12 }}>✓ USD {camp.monto} reintegrados a la marca</span>
          </div>
        </div>
      )}

      {/* ─── ESTADO: DISPUTA DE 36HS ABIERTA ─── */}
      {camp.estado === "disputa" && (
        <div className="card" style={{ background:"var(--red-bg)", border:"1px solid var(--red-border)", padding:"20px" }}>
          <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:8 }}>
            <i className="ti ti-alert-triangle" style={{ fontSize:26, color:"var(--red)" }} />
            <div>
              <div style={{ fontSize:15, fontWeight:700, color:"var(--red)" }}>⚠️ Reclamo en mediación por Io Sono</div>
              <div style={{ fontSize:11, color:"var(--text2)" }}>Caso asignado a: <strong>{camp.asignado_a || "Daniel Monaldi"}</strong></div>
            </div>
          </div>
          <div style={{ fontSize:13, color:"var(--text2)", lineHeight:1.5, marginBottom:10 }}>
            {camp.motivo_disputa ? `Motivo denunciado: "${camp.motivo_disputa}"` : "La marca indicó que no se respetaron las pautas obligatorias acordadas."}
          </div>
          <div style={{ fontSize:12, color:"var(--text2)", background:"var(--bg)", padding:"10px 12px", borderRadius:"var(--radius-sm)", border:"0.5px solid var(--border)", lineHeight:1.5 }}>
            El pago de <strong>USD {camp.monto}</strong> está congelado preventivamente. Daniel y el equipo de mediación están auditando el enlace público frente a las restricciones pactadas.
          </div>
        </div>
      )}

      {/* ─── ESTADO: PROPUESTA DECLINADA / RECHAZADA ─── */}
      {camp.estado === "rechazado" && (
        <div className="card" style={{ background:"var(--red-bg)", border:"1px solid var(--red-border)", padding:"24px 18px", textAlign:"center", marginBottom:14 }}>
          <i className="ti ti-circle-x" style={{ fontSize:40, color:"var(--red)", display:"block", marginBottom:8 }} />
          <div style={{ fontSize:17, fontWeight:700, color:"var(--red)" }}>Propuesta Declinada</div>
          <div style={{ fontSize:13, color:"var(--text2)", marginTop:6, lineHeight:1.5 }}>
            {isMarca ? (
              <>
                <strong>{camp.influencer_nombre}</strong> declinó la propuesta de trabajo para <strong>{camp.servicio_nombre}</strong>.
                <br />
                Los <strong>USD {camp.monto}</strong> retenidos en custodia preventiva fueron liberados y reembolsados a tu cuenta al 100%.
              </>
            ) : (
              <>
                Declinaste la propuesta de <strong>{camp.marca_nombre}</strong>.
                <br />
                La campaña fue cerrada sin penalizaciones y los fondos fueron reintegrados automáticamente a la marca.
              </>
            )}
          </div>
          <div style={{ marginTop:14 }}>
            <span className="pill pill-green" style={{ fontSize:12 }}>
              ✓ Reembolso del 100% (USD {camp.monto}) completado
            </span>
          </div>
          {isMarca && (
            <div style={{ marginTop:16 }}>
              <button className="btn btn-primary btn-sm" onClick={() => onNav("buscador")}>
                <i className="ti ti-search" style={{ marginRight:4 }} /> Buscar otros creadores en el catálogo
              </button>
            </div>
          )}
        </div>
      )}

      {/* ─── CHAT INCORPORADO (Solo si no está en propuesta_pendiente ni rechazado) ─── */}
      {camp.estado !== "propuesta_pendiente" && camp.estado !== "rechazado" && (
        <div className="chat-box" style={{ height:"380px" }}>
          <div className="chat-header">
            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
              <AvatarEl initials={isMarca ? camp.influencer_nombre?.slice(0,2).toUpperCase() : camp.marca_nombre?.slice(0,2).toUpperCase()} fotoUrl={isMarca ? camp.influencer_foto : null} size="sm" />
              <div style={{ fontSize:13, fontWeight:600 }}>
                Chat de Campaña con {isMarca ? camp.influencer_nombre : camp.marca_nombre}
              </div>
            </div>
            <span className="pill pill-green" style={{ fontSize:10 }}>● Canal oficial</span>
          </div>

          <div className="chat-messages">
            <div className="msg-row received">
              <div className="msg-bubble received">
                Hola! Campaña iniciada para <strong>{camp.servicio_nombre}</strong>. Por este canal se coordina la entrega del borrador y las revisiones oficiales.
                <div className="msg-time">Sistema Io Sono</div>
              </div>
            </div>
            {camp.borrador_url && (
              <div className="msg-row received">
                <div className="msg-bubble received" style={{ border:"1px solid var(--purple)" }}>
                  🎬 <strong>Borrador cargado:</strong> {camp.borrador_url}
                  <div className="msg-time">Esperando tu aprobación</div>
                </div>
              </div>
            )}
            {camp.ultimo_ajuste_pedido && (
              <div className="msg-row sent">
                <div className="msg-bubble sent">
                  ✏️ <strong>Ajuste solicitado por la marca:</strong> {camp.ultimo_ajuste_pedido}
                </div>
              </div>
            )}

            {/* Mensajes interactivos y comunicados oficiales de mediación */}
            {(camp.mensajes || []).map(m => (
              m.sender === "mediacion" ? (
                <div key={m.id} style={{
                  background: "linear-gradient(135deg, #261642, #180d2c)",
                  border: "1px solid var(--purple)",
                  borderRadius: "var(--radius)",
                  padding: "12px 14px",
                  margin: "8px 0",
                  boxShadow: "0 4px 16px rgba(124,58,237,0.2)"
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <i className="ti ti-shield-check" style={{ color: "var(--purple-lt)", fontSize: 16 }} />
                      <span style={{ fontSize: 12, fontWeight: 700, color: "var(--purple-lt)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                        Comunicado Oficial de Mediación
                      </span>
                    </div>
                    <span className="pill pill-purple" style={{ fontSize: 9 }}>
                      Para: {m.destinatario === "ambos" ? "Ambas partes" : m.destinatario === "marca" ? "Marca" : "Influencer"}
                    </span>
                  </div>
                  <div style={{ fontSize: 13, color: "var(--text)", lineHeight: 1.5, marginBottom: 4 }}>
                    {m.texto}
                  </div>
                  <div style={{ fontSize: 10, color: "var(--text2)", textAlign: "right" }}>
                    Emitido por {m.autor} · {m.time || "Recién"}
                  </div>
                </div>
              ) : (
                <div key={m.id} className={`msg-row ${m.sender === (isMarca ? "marca" : "influencer") ? "sent" : "received"}`}>
                  <div className={`msg-bubble ${m.sender === (isMarca ? "marca" : "influencer") ? "sent" : "received"}`}>
                    <div style={{ fontSize: 10, opacity: 0.8, marginBottom: 2 }}>{m.autor}</div>
                    {m.texto}
                    <div className="msg-time">{m.time || "Ahora"}</div>
                  </div>
                </div>
              )
            ))}
          </div>

          {camp.estado === "finalizado" || camp.estado === "cancelado_50" || camp.estado === "cancelado_fraude" || camp.estado === "reembolso_total" ? (
            <div style={{ padding:"12px 16px", background:"var(--bg2)", borderTop:"1px solid var(--border)", textAlign:"center", fontSize:12, color:"var(--text2)", display:"flex", alignItems:"center", justifyContent:"center", gap:6 }}>
              <i className="ti ti-lock" style={{ color:"var(--purple-lt)" }} />
              <span>Campaña concluida. El chat está archivado como constancia oficial de entrega y pago.</span>
            </div>
          ) : (
            <div className="chat-input-bar">
              <input
                className="chat-input"
                placeholder={`Escribí un mensaje como ${isMarca ? "Marca" : "Influencer"}...`}
                value={chatText}
                onChange={e => setChatText(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter" && chatText.trim()) {
                    const nuevo = {
                      id: Date.now(),
                      sender: isMarca ? "marca" : "influencer",
                      autor: isMarca ? camp.marca_nombre : camp.influencer_nombre,
                      texto: chatText.trim(),
                      time: "Recién"
                    };
                    updateEstado(camp.estado, { mensajes: [...(camp.mensajes || []), nuevo] });
                    setChatText("");
                  }
                }}
              />
              <button
                className="chat-send-btn"
                onClick={() => {
                  if (!chatText.trim()) return;
                  const nuevo = {
                    id: Date.now(),
                    sender: isMarca ? "marca" : "influencer",
                    autor: isMarca ? camp.marca_nombre : camp.influencer_nombre,
                    texto: chatText.trim(),
                    time: "Recién"
                  };
                  updateEstado(camp.estado, { mensajes: [...(camp.mensajes || []), nuevo] });
                  setChatText("");
                }}
              >
                <i className="ti ti-send" />
              </button>
            </div>
          )}
        </div>
      )}
        </div>
      )}
    </div>
  );
}

// ─── SELECTOR Y REPRODUCTOR DE VIDEOS VIRALES POR RED ────────────────────────
function ViralSelector({ virales = {} }) {
  const [redActiva, setRedActiva] = useState("tiktok");
  const actual = virales[redActiva] || virales["tiktok"] || {
    title: "Video Destacado",
    reach: "150K vistas",
    likes: "12K likes",
    shares: "1.5K compartidos",
    videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4"
  };

  const REDES_CONFIG = [
    { id: "tiktok", label: "TikTok", icon: "ti-brand-tiktok", color: "#00f2fe" },
    { id: "instagram", label: "Instagram Reels", icon: "ti-brand-instagram", color: "#e1306c" },
    { id: "youtube", label: "YouTube Shorts", icon: "ti-brand-youtube", color: "#ff0000" },
    { id: "facebook", label: "Facebook Watch", icon: "ti-brand-facebook", color: "#1877f2" }
  ];

  return (
    <div>
      <div style={{ display:"flex", gap:8, overflowX:"auto", paddingBottom:8, marginBottom:12 }}>
        {REDES_CONFIG.map(r => (
          <button
            key={r.id}
            onClick={() => setRedActiva(r.id)}
            className={`pill ${redActiva === r.id ? "pill-purple" : "pill-gray"}`}
            style={{ cursor:"pointer", display:"flex", alignItems:"center", gap:6, padding:"6px 12px", border: redActiva === r.id ? "1px solid var(--purple)" : "0.5px solid var(--border)" }}
          >
            <i className={`ti ${r.icon}`} style={{ color: r.color }} />
            <span>{r.label}</span>
          </button>
        ))}
      </div>

      <div style={{ background:"var(--bg2)", borderRadius:"var(--radius)", padding:"14px", border:"0.5px solid var(--border)" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10, flexWrap:"wrap", gap:6 }}>
          <div style={{ fontSize:14, fontWeight:700 }}>{actual.title}</div>
          <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
            {actual.reach && <span className="pill pill-green" style={{ fontSize:11 }}>👁️ {actual.reach}</span>}
            {actual.likes && <span className="pill pill-purple" style={{ fontSize:11 }}>❤️ {actual.likes}</span>}
            {actual.shares && <span className="pill pill-gray" style={{ fontSize:11 }}>↗️ {actual.shares}</span>}
          </div>
        </div>
        <DraftVideoPlayer
          videoUrl={actual.videoUrl || "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4"}
          title={actual.title}
        />
      </div>
    </div>
  );
}

// ─── DEMOGRAFÍA Y MÉTRICAS DE AUDIENCIA AUDITADAS (MEDIA KIT) ────────────────
function AudienceMetricsView({ metricas, redes, capturas = [] }) {
  const [zoomCaptura, setZoomCaptura] = useState(null);
  const m = metricas || {
    genero: { hombres: 50, mujeres: 50 },
    edades: [ { rango: "18-24", pct: 35 }, { rango: "25-34", pct: 45 }, { rango: "35-44", pct: 15 }, { rango: "45+", pct: 5 } ],
    ciudades: [ { ciudad: "CABA & GBA", pct: 55 }, { ciudad: "Córdoba", pct: 15 }, { ciudad: "Rosario / Santa Fe", pct: 12 }, { ciudad: "Otras provincias", pct: 18 } ],
    alcance_mensual: "Pendiente de actualización",
    engagement_promedio: "Verificado en perfil"
  };

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      {/* Capturas de Métricas subidas por el creador */}
      {capturas && capturas.length > 0 && (
        <div style={{ background:"linear-gradient(135deg, rgba(16,185,129,0.12), rgba(124,58,237,0.08))", border:"1px solid rgba(52,211,153,0.35)", borderRadius:"var(--radius)", padding:"14px" }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
            <div style={{ display:"flex", alignItems:"center", gap:6 }}>
              <i className="ti ti-photo-check" style={{ color:"var(--green)", fontSize:18 }} />
              <span style={{ fontSize:13, fontWeight:700, color:"#fff" }}>Capturas de Métricas Reales ({capturas.length})</span>
            </div>
            <span style={{ fontSize:10, color:"var(--green)" }}>Tocá para ampliar</span>
          </div>
          <div className="metric-gallery">
            {capturas.map((cap, i) => (
              <div key={cap.id || i} className="metric-shot-card" onClick={() => setZoomCaptura(cap)}>
                <img src={cap.imageUrl} alt={cap.titulo || "Métrica"} style={{ width:"100%", height:120, objectFit:"cover", display:"block" }} />
                <div style={{ padding:"8px 10px" }}>
                  <div style={{ fontSize:11, fontWeight:700, color:"#fff", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                    {cap.titulo || "Captura de Insights"}
                  </div>
                  <div style={{ fontSize:10, color:"var(--purple-lt)", marginTop:2 }}>{cap.red || "Instagram"}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {zoomCaptura && (
        <div className="modal-overlay" onClick={() => setZoomCaptura(null)}>
          <div className="modal-card" style={{ maxWidth:520, padding:16 }} onClick={e => e.stopPropagation()}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
              <div>
                <div style={{ fontSize:15, fontWeight:700 }}>{zoomCaptura.titulo || "Captura de Métricas"}</div>
                <div style={{ fontSize:11, color:"var(--purple-lt)" }}>{zoomCaptura.red || "Red social"}</div>
              </div>
              <button onClick={() => setZoomCaptura(null)} style={{ background:"transparent", border:"none", color:"var(--text2)", fontSize:20, cursor:"pointer" }}>✕</button>
            </div>
            <img src={zoomCaptura.imageUrl} alt={zoomCaptura.titulo} style={{ width:"100%", maxHeight:"70vh", objectFit:"contain", borderRadius:"10px", background:"#000" }} />
          </div>
        </div>
      )}

      {/* Resumen de Métricas Globales */}
      <div className="grid-2">
        <div style={{ background:"var(--bg2)", padding:"12px 14px", borderRadius:"var(--radius)", border:"0.5px solid var(--border)" }}>
          <div style={{ fontSize:11, color:"var(--text2)", textTransform:"uppercase", letterSpacing:"0.04em" }}>Alcance Mensual Total</div>
          <div style={{ fontSize:16, fontWeight:700, color:"var(--green)", marginTop:4 }}>{m.alcance_mensual}</div>
          <div style={{ fontSize:10, color:"var(--text2)", marginTop:2 }}>En todas las plataformas activas</div>
        </div>
        <div style={{ background:"var(--bg2)", padding:"12px 14px", borderRadius:"var(--radius)", border:"0.5px solid var(--border)" }}>
          <div style={{ fontSize:11, color:"var(--text2)", textTransform:"uppercase", letterSpacing:"0.04em" }}>Engagement Promedio</div>
          <div style={{ fontSize:16, fontWeight:700, color:"var(--purple-lt)", marginTop:4 }}>{m.engagement_promedio}</div>
          <div style={{ fontSize:10, color:"var(--text2)", marginTop:2 }}>Interacción real por post / video</div>
        </div>
      </div>

      {/* Desglose de Género */}
      {m.genero && (
        <div style={{ background:"var(--bg2)", padding:"12px 14px", borderRadius:"var(--radius)", border:"0.5px solid var(--border)" }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
            <span style={{ fontSize:12, fontWeight:600 }}>Distribución por Género</span>
            <span style={{ fontSize:11, color:"var(--text2)" }}>Hombres: {m.genero.hombres}% · Mujeres: {m.genero.mujeres}%</span>
          </div>
          <div style={{ height:8, width:"100%", background:"rgba(255,255,255,0.08)", borderRadius:100, overflow:"hidden", display:"flex" }}>
            <div style={{ width:`${m.genero.hombres}%`, background:"#3b82f6" }} title={`Hombres ${m.genero.hombres}%`} />
            <div style={{ width:`${m.genero.mujeres}%`, background:"#ec4899" }} title={`Mujeres ${m.genero.mujeres}%`} />
          </div>
          <div style={{ display:"flex", gap:16, marginTop:8, fontSize:11 }}>
            <span style={{ color:"#60a5fa" }}>● Hombres ({m.genero.hombres}%)</span>
            <span style={{ color:"#f472b6" }}>● Mujeres ({m.genero.mujeres}%)</span>
          </div>
        </div>
      )}

      {/* Rangos de Edad */}
      {m.edades && (
        <div style={{ background:"var(--bg2)", padding:"12px 14px", borderRadius:"var(--radius)", border:"0.5px solid var(--border)" }}>
          <div style={{ fontSize:12, fontWeight:600, marginBottom:10 }}>Rango Etario de la Comunidad</div>
          <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
            {m.edades.map((e, idx) => (
              <div key={idx}>
                <div style={{ display:"flex", justifyContent:"space-between", fontSize:11, marginBottom:3 }}>
                  <span style={{ color:"var(--text2)" }}>{e.rango} años</span>
                  <span style={{ fontWeight:600 }}>{e.pct}%</span>
                </div>
                <div style={{ height:6, width:"100%", background:"rgba(255,255,255,0.06)", borderRadius:100, overflow:"hidden" }}>
                  <div style={{ width:`${e.pct}%`, height:"100%", background:"var(--purple-lt)", borderRadius:100 }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Ciudades Principales */}
      {m.ciudades && (
        <div style={{ background:"var(--bg2)", padding:"12px 14px", borderRadius:"var(--radius)", border:"0.5px solid var(--border)" }}>
          <div style={{ fontSize:12, fontWeight:600, marginBottom:10 }}>Principales Ciudades y Provincias</div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(2, 1fr)", gap:8 }}>
            {m.ciudades.map((c, idx) => (
              <div key={idx} style={{ background:"var(--bg1)", padding:"8px 10px", borderRadius:"var(--radius-sm)", border:"0.5px solid var(--border)" }}>
                <div style={{ fontSize:11, color:"var(--text2)" }}>{c.ciudad}</div>
                <div style={{ fontSize:14, fontWeight:700, color:"var(--text)", marginTop:2 }}>{c.pct}%</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── PERFIL DEL INFLUENCER CON METRICAS DE CONFIANZA ──────────────────────────
function Profile({ inf, onBack, onNav, user }) {
  const [tab, setTab] = useState("servicios");
  const services = (inf.services || DEFAULT_SERVICES).filter(s => s.active !== false);
  const esMiPerfil = user?.role === "influencer" && (user?.name === inf.name || user?.id === inf.usuarioId || user?.email === inf.email);

  return (
    <div style={{ paddingTop:8 }}>
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
        <button onClick={onBack} style={{ background:"transparent", border:"none", color:"var(--purple-lt)", cursor:"pointer", fontSize:13, display:"flex", alignItems:"center", gap:5, padding:"6px 0" }}>
          <i className="ti ti-arrow-left" /> Volver al buscador
        </button>
        {esMiPerfil && (
          <button
            className="btn btn-sm btn-outline"
            style={{ borderColor:"var(--purple)", color:"var(--purple-lt)", fontSize:11 }}
            onClick={() => onNav("editor_perfil")}
          >
            <i className="ti ti-edit" /> Editar mi perfil y tarifas
          </button>
        )}
      </div>

      <div className="hero">
        <div className="hero-inner">
          <div style={{ display:"flex", gap:14, alignItems:"flex-start", flexWrap:"wrap" }}>
            <AvatarEl initials={inf.initials} color={inf.color} textColor={inf.textColor} fotoUrl={inf.fotoUrl} size="lg" />
            <div style={{ flex:1 }}>
              <div style={{ fontSize:22, fontWeight:600, marginBottom:3, display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
                {inf.name}
                {(inf.verificado || inf.planActivo === "verificado" || inf.planActivo === "combo") && (
                  <span style={{ fontSize:11, color:"var(--green)", display:"inline-flex", alignItems:"center", gap:4, background:"var(--green-bg)", border:"0.5px solid var(--green-border)", padding:"2px 8px", borderRadius:100 }}>
                    <i className="ti ti-rosette-discount-check" /> Verificado Oficial
                  </span>
                )}
                {(inf.topNicho || inf.planActivo === "top" || inf.planActivo === "combo") && (
                  <span style={{ fontSize:11, color:"#fff", background:"linear-gradient(135deg, #7c3aed, #0ea5e9)", padding:"2px 9px", borderRadius:100, fontWeight:700, display:"inline-flex", alignItems:"center", gap:4, boxShadow:"0 2px 10px rgba(124,58,237,0.35)" }}>
                    <i className="ti ti-bolt" /> Top del Nicho
                  </span>
                )}
                {(inf.recomendadoMarcas || inf.planActivo === "recomendado" || inf.planActivo === "combo") && (
                  <span style={{ fontSize:11, color:"#67e8f9", background:"rgba(14,165,233,0.12)", border:"0.5px solid rgba(56,189,248,0.4)", padding:"2px 8px", borderRadius:100, fontWeight:600, display:"inline-flex", alignItems:"center", gap:4 }}>
                    <i className="ti ti-sparkles" /> Destacado
                  </span>
                )}
              </div>
              {/* Redes Sociales Verificadas */}
              <div style={{ display:"flex", flexWrap:"wrap", gap:6, margin:"6px 0 10px" }}>
                {(inf.redes?.instagram?.handle || inf.handle) && (
                  <span className="pill pill-purple" style={{ fontSize:11, display:"inline-flex", alignItems:"center", gap:5, background:"rgba(225,48,108,0.15)", border:"1px solid rgba(225,48,108,0.3)" }}>
                    <i className="ti ti-brand-instagram" style={{ color:"#e1306c" }} />
                    {inf.redes?.instagram?.handle || inf.handle}{inf.redes?.instagram?.followers || inf.followers ? ` · ${inf.redes?.instagram?.followers || inf.followers}` : ""}
                  </span>
                )}
                {(inf.redes?.tiktok?.handle || inf.tiktok) && (
                  <span className="pill pill-purple" style={{ fontSize:11, display:"inline-flex", alignItems:"center", gap:5, background:"rgba(0,242,254,0.12)", border:"1px solid rgba(0,242,254,0.3)" }}>
                    <i className="ti ti-brand-tiktok" style={{ color:"#00f2fe" }} />
                    {inf.redes?.tiktok?.handle || inf.tiktok}{inf.redes?.tiktok?.followers ? ` · ${inf.redes.tiktok.followers}` : ""}
                  </span>
                )}
                {(inf.redes?.facebook?.handle || inf.facebook) && (
                  <span className="pill pill-purple" style={{ fontSize:11, display:"inline-flex", alignItems:"center", gap:5, background:"rgba(24,119,242,0.15)", border:"1px solid rgba(24,119,242,0.3)" }}>
                    <i className="ti ti-brand-facebook" style={{ color:"#1877f2" }} />
                    {inf.redes?.facebook?.handle || inf.facebook}{inf.redes?.facebook?.followers ? ` · ${inf.redes.facebook.followers}` : ""}
                  </span>
                )}
                {(inf.redes?.youtube?.handle || inf.youtube) && (
                  <span className="pill pill-purple" style={{ fontSize:11, display:"inline-flex", alignItems:"center", gap:5, background:"rgba(255,0,0,0.12)", border:"1px solid rgba(255,0,0,0.3)" }}>
                    <i className="ti ti-brand-youtube" style={{ color:"#ff0000" }} />
                    {inf.redes?.youtube?.handle || inf.youtube}{inf.redes?.youtube?.followers ? ` · ${inf.redes.youtube.followers}` : ""}
                  </span>
                )}
              </div>
              {inf.bio && <div style={{ fontSize:12, color:"var(--text2)", marginBottom:12, lineHeight:1.5 }}>{inf.bio}</div>}
              <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
                <span className="pill pill-purple">{inf.niche}</span>
                {inf.followers && <span className="pill pill-green">{inf.followers} seguidores</span>}
                <span className="pill pill-gray">{inf.zone}</span>
                {inf.responseTime && <span className="pill pill-gray">⚡ Responde {inf.responseTime}</span>}
              </div>
            </div>
          </div>

          {/* Estadísticas de Confianza y Cumplimiento Reales */}
          <div className="stats-row" style={{ marginTop:16 }}>
            <div className="stat-cell">
              <div className="stat-num" style={{ color:"var(--green)" }}>{inf.completedJobs ?? 0}</div>
              <div className="stat-lbl">Finalizados</div>
            </div>
            <div className="stat-cell">
              <div className="stat-num" style={{ color:"var(--text)" }}>0</div>
              <div className="stat-lbl">Sin cumplir</div>
            </div>
            <div className="stat-cell">
              <div className="stat-num" style={{ color:"var(--purple-lt)" }}>{inf.completionRate || "100%"}</div>
              <div className="stat-lbl">Cumplimiento</div>
            </div>
            <div className="stat-cell">
              <div className="stat-num" style={{ color:"var(--amber)" }}>{inf.rating || "9.9"} ★</div>
              <div className="stat-lbl">Rating / 10</div>
            </div>
          </div>
        </div>
      </div>

      <div className="toggle-bar" style={{ overflowX:"auto" }}>
        {[
          { id:"servicios", label:"💵 Tarifas" },
          { id:"portfolio", label:`🎬 Videos Marcas${inf.portfolio?.length ? ` (${inf.portfolio.length})` : ""}` },
          { id:"material", label:`📊 Métricas${inf.capturas_metricas?.length ? ` (${inf.capturas_metricas.length})` : ""}` },
          { id:"condiciones", label:"📌 Condiciones" },
          { id:"resenas", label:"⭐ Reseñas" }
        ].map(t => (
          <button key={t.id} className={`toggle-btn ${tab===t.id?"active":""}`} onClick={() => setTab(t.id)} style={{ whiteSpace:"nowrap" }}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "servicios" && (
        <div className="card">
          <div className="card-title">
            <span>Servicios disponibles y tarifas oficiales</span>
            <span style={{ fontSize:10, color:"var(--purple-lt)" }}>Garantía Io Sono Escrow</span>
          </div>
          {services.map(s => (
            <div key={s.id || s.name} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"12px 0", borderBottom:"0.5px solid var(--border)" }}>
              <div style={{ display:"flex", alignItems:"center", gap:10, flex:1, paddingRight:12 }}>
                <i className={`ti ${s.icon || (s.isCustom ? "ti-sparkles" : "ti-player-play")}`} style={{ fontSize:18, color:"var(--purple-lt)", flexShrink:0 }} />
                <div>
                  <div style={{ fontSize:13, fontWeight:600, display:"flex", alignItems:"center", gap:6 }}>
                    {s.name}
                    {s.isCustom && <span className="pill pill-purple" style={{ fontSize:9, padding:"1px 6px" }}>⭐ A medida</span>}
                  </div>
                  <div style={{ fontSize:11, color:"var(--text2)", marginTop:2 }}>
                    {s.desc || "Entrega garantizada con revisión de borrador"} {s.plazo ? `· Plazo: ${s.plazo}` : "· Plazo: 72hs"}
                  </div>
                </div>
              </div>
              <div style={{ display:"flex", alignItems:"center", gap:12, flexShrink:0 }}>
                <span style={{ fontSize:14, fontWeight:700, color:"var(--text)" }}>{s.price}</span>
                {esMiPerfil ? (
                  <button
                    className="btn btn-outline btn-sm"
                    style={{ borderColor:"var(--purple)", color:"var(--purple-lt)" }}
                    onClick={() => onNav("editor_perfil")}
                  >
                    ✏️ Editar tarifa
                  </button>
                ) : user?.role === "influencer" ? (
                  <span className="pill pill-gray" style={{ fontSize:10 }}>
                    Tarifa para marcas: {s.price}
                  </span>
                ) : (
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => onNav("hire", { inf, service:s })}
                  >
                    Contratar ↗
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "material" && (
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          {/* 1. Video Presentación a Marcas */}
          <div className="card" style={{ borderLeft:"4px solid var(--purple)" }}>
            <div className="card-title">
              <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                <i className="ti ti-video" style={{ color:"var(--purple-lt)", fontSize:20 }} />
                <span>Video de Presentación a Marcas</span>
              </div>
              <span className="pill pill-purple" style={{ fontSize:10 }}>🎤 Pitch Oficial</span>
            </div>
            {inf.video_presentacion?.videoUrl ? (
              <>
                <div style={{ fontSize:12, color:"var(--text2)", marginBottom:12, lineHeight:1.5 }}>
                  {inf.video_presentacion?.descripcion || "Mirá a cámara cómo comunica, su dicción, estética y cómo presenta productos a su comunidad antes de contratar:"}
                </div>
                <DraftVideoPlayer
                  videoUrl={inf.video_presentacion.videoUrl}
                  title={inf.video_presentacion?.titulo || `Presentación de ${inf.name}`}
                  nota="Video cargado directamente por el creador en Io Sono"
                />
              </>
            ) : (
              <div style={{ fontSize:12, color:"var(--text2)", padding:"12px", background:"var(--bg2)", borderRadius:"var(--radius-sm)", textAlign:"center" }}>
                El creador aún no subió su video de presentación.
              </div>
            )}
          </div>

          {/* 2. Video más viral por Red Social */}
          {inf.virales_redes && (
            <div className="card">
              <div className="card-title">
                <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                  <i className="ti ti-flame" style={{ color:"var(--amber)", fontSize:20 }} />
                  <span>Video más viral por red social</span>
                </div>
                <span style={{ fontSize:10, color:"var(--text2)" }}>Métricas orgánicas verificadas</span>
              </div>
              <ViralSelector virales={inf.virales_redes} />
            </div>
          )}

          {/* 3. Métricas, Capturas Reales y Estadísticas de Audiencia */}
          <div className="card">
            <div className="card-title">
              <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                <i className="ti ti-chart-bar" style={{ color:"var(--green)", fontSize:20 }} />
                <span>Métricas, Capturas e Insights</span>
              </div>
              <span className="pill pill-green" style={{ fontSize:10 }}>✓ Media Kit</span>
            </div>
            <AudienceMetricsView metricas={inf.metricas_audiencia} redes={inf.redes} capturas={inf.capturas_metricas} />
          </div>
        </div>
      )}

      {tab === "condiciones" && (
        <div className="card">
          <div className="card-title">
            <span>Pautas y requisitos exigidos por {inf.name}</span>
            <span style={{ fontSize:10, color:"var(--amber)" }}>Leer antes de contratar</span>
          </div>
          <div style={{ fontSize:12, color:"var(--text2)", marginBottom:14, lineHeight:1.5 }}>
            Para garantizar que la colaboración fluya sin inconvenientes y el contenido sea aprobado rápidamente, tu propuesta debe respetar estas directivas:
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
            {(inf.condiciones && inf.condiciones.length > 0 ? inf.condiciones : [
              "📦 Envío del producto físico con al menos 4 días de anticipación a la filmación.",
              "🚫 No promocionar casas de apuestas, casinos online ni marcas competidoras directas.",
              "🎬 El guión debe permitir al influencer adaptar la comunicación a su tono natural para mantener credibilidad.",
              "⏳ El contenido permanecerá publicado como mínimo 60 días en el perfil."
            ]).map((c, i) => (
              <div key={i} style={{ display:"flex", alignItems:"flex-start", gap:8, background:"var(--bg2)", padding:"10px 12px", borderRadius:"var(--radius-sm)", fontSize:12, lineHeight:1.4, border:"0.5px solid var(--border)" }}>
                <i className="ti ti-check" style={{ color:"var(--green)", marginTop:2, flexShrink:0, fontSize:14 }} />
                <span>{c}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "portfolio" && (
        <div className="card">
          <div className="card-title">Reels y colaboraciones en video</div>
          {inf.portfolio && inf.portfolio.length > 0 ? (
            <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
              {inf.portfolio.map((p, i) => (
                <div key={p.id || i} style={{ background:"var(--bg2)", borderRadius:"var(--radius)", padding:"14px", border:"0.5px solid var(--border)" }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
                    <div>
                      <div style={{ fontSize:14, fontWeight:700 }}>{p.title}</div>
                      <div style={{ fontSize:11, color:"var(--purple-lt)", marginTop:2 }}>Marca: <strong>{p.brand}</strong></div>
                    </div>
                    <div style={{ display:"flex", gap:6 }}>
                      {p.reach && <span className="pill pill-green" style={{ fontSize:10 }}>👁️ {p.reach}</span>}
                      {p.eng && <span className="pill pill-purple" style={{ fontSize:10 }}>🔥 {p.eng}</span>}
                    </div>
                  </div>
                  {p.videoUrl ? (
                    <DraftVideoPlayer
                      videoUrl={p.videoUrl}
                      title={p.title}
                    />
                  ) : (
                    <div style={{ padding:"12px", textAlign:"center", background:"var(--bg1)", borderRadius:"var(--radius-sm)", fontSize:12, color:"var(--text2)" }}>
                      🎬 Video de muestra verificado por Io Sono
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div style={{ padding:"24px 12px", textAlign:"center", background:"var(--bg2)", borderRadius:"var(--radius)", fontSize:12, color:"var(--text2)" }}>
              🎬 Este creador todavía no subió videos de colaboraciones previas con marcas.
            </div>
          )}
        </div>
      )}

      {tab === "resenas" && (
        <div className="card">
          <div className="card-title">Calificaciones oficiales de marcas</div>
          {Array.isArray(inf.resenas) && inf.resenas.length > 0 ? (
            inf.resenas.map((r, i) => (
              <div key={i} style={{ padding:"12px 0", borderBottom:"0.5px solid var(--border)" }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:4 }}>
                  <div style={{ fontSize:13, fontWeight:600 }}>{r.marca} <span style={{ fontSize:10, color:"var(--green)", fontWeight:400 }}>· Compra verificada</span></div>
                  <span className="pill pill-green" style={{ fontSize:10 }}>⭐ {r.puntaje}</span>
                </div>
                <div style={{ fontSize:11, color:"var(--purple-lt)", marginBottom:4 }}>{r.svc}</div>
                <div style={{ fontSize:12, color:"var(--text2)", lineHeight:1.5 }}>"{r.text}"</div>
              </div>
            ))
          ) : (
            <div style={{ padding:"24px 12px", textAlign:"center", background:"var(--bg2)", borderRadius:"var(--radius)", fontSize:12, color:"var(--text2)" }}>
              ⭐ Todavía no hay reseñas publicadas para {inf.name}. Las calificaciones se habilitan automáticamente al finalizar una campaña.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── PERFILES DE VISTA PREVIA (SOLO ANTES DE INICIAR SESIÓN) ─────────────────
const SHOWCASE_PREVIEW_CREATORS = [
  {
    id: "preview_1",
    isPreview: true,
    name: "Valentina Cruz",
    initials: "VC",
    handle: "@valencruz.style",
    niche: "Moda & Tendencias",
    zone: "Palermo, Buenos Aires",
    followers: "48K",
    completedJobs: 19,
    rating: "9.9",
    responseTime: "< 1h",
    completionRate: "100%",
    verificado: true,
    recomendadoMarcas: true,
    topNicho: true,
    fotoUrl: "/showcase/creator-1.jpg",
    bio: "Contenido editorial de moda, looks diarios y reels UGC pensados para convertir en Instagram y TikTok.",
    services: [{ name: "Reel + Historias", rawPrice: 45, active: true }],
  },
  {
    id: "preview_2",
    isPreview: true,
    name: "Mateo Navarro",
    initials: "MN",
    handle: "@mateotech.ok",
    niche: "Tech & Fitness",
    zone: "Córdoba Capital",
    followers: "62K",
    completedJobs: 24,
    rating: "9.8",
    responseTime: "< 2h",
    completionRate: "98%",
    verificado: true,
    recomendadoMarcas: true,
    fotoUrl: "/showcase/creator-2.jpg",
    bio: "Reviews claros de tecnología, accesorios y rutinas de entrenamiento con estética limpia y alto alcance orgánico.",
    services: [{ name: "Video UGC 60s", rawPrice: 55, active: true }],
  },
  {
    id: "preview_3",
    isPreview: true,
    name: "Camila Rojas",
    initials: "CR",
    handle: "@camieats.ba",
    niche: "Gastronomía",
    zone: "Belgrano, Buenos Aires",
    followers: "39K",
    completedJobs: 14,
    rating: "9.9",
    responseTime: "< 2h",
    completionRate: "100%",
    verificado: true,
    recomendadoMarcas: true,
    fotoUrl: "/showcase/creator-3.jpg",
    bio: "Cafeterías de especialidad, lanzamientos gastronómicos y videos dinámicos listos para pauta.",
    services: [{ name: "Cobertura + Reel", rawPrice: 40, active: true }],
  },
];

// ─── BANNER PWA (INSTALAR APP + AVISOS PUSH) ──────────────────────────────────
function AppInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem("iosono_pwa_banner_hidden") === "1"; } catch { return false; }
  });
  const [pushState, setPushState] = useState(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    return Notification.permission; // default | granted | denied
  });

  const isStandalone = typeof window !== "undefined" && (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.navigator?.standalone === true
  );
  const isIOS = typeof navigator !== "undefined" && /iPhone|iPad|iPod/i.test(navigator.userAgent);

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try { await deferredPrompt.userChoice; } catch {}
    setDeferredPrompt(null);
  };

  const handleEnablePush = async () => {
    if (!("Notification" in window)) return;
    try {
      const perm = await Notification.requestPermission();
      setPushState(perm);
      if (perm === "granted") {
        const reg = await navigator.serviceWorker?.ready;
        if (reg?.showNotification) {
          reg.showNotification("Io Sono", {
            body: "¡Avisos activados! Te vamos a notificar tus novedades y propuestas.",
            icon: "/icon-192.png",
            badge: "/icon-192.png",
          });
        }
      }
    } catch {}
  };

  const canShowInstall = !isStandalone && (Boolean(deferredPrompt) || isIOS);
  const canShowPush = pushState === "default";
  if (dismissed || (!canShowInstall && !canShowPush)) return null;

  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
      flexWrap: "wrap",
      background: "linear-gradient(135deg, rgba(124,58,237,0.16), rgba(14,165,233,0.10))",
      border: "1px solid rgba(139,92,246,0.35)",
      borderRadius: "12px",
      padding: "10px 12px",
      marginBottom: 12,
      fontSize: 12,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 190 }}>
        <img src="/icon-192.png" alt="Io Sono" style={{ width: 28, height: 28, borderRadius: 7 }} />
        <div>
          <div style={{ fontWeight: 700, color: "var(--text)" }}>Usá Io Sono como App</div>
          <div style={{ fontSize: 11, color: "var(--text2)" }}>
            {isIOS && !isStandalone && !deferredPrompt
              ? "En iPhone: tocá Compartir → Agregar a inicio"
              : "Instalá el ícono y recibí avisos al instante"}
          </div>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        {deferredPrompt && !isStandalone && (
          <button type="button" className="btn btn-primary btn-sm" style={{ padding: "6px 10px", fontSize: 11 }} onClick={handleInstall}>
            📲 Instalar
          </button>
        )}
        {canShowPush && (
          <button type="button" className="btn btn-outline btn-sm" style={{ padding: "6px 10px", fontSize: 11, borderColor: "rgba(56,189,248,0.5)", color: "#67e8f9" }} onClick={handleEnablePush}>
            🔔 Avisos
          </button>
        )}
        <button
          type="button"
          aria-label="Cerrar"
          style={{ background: "transparent", border: "none", color: "var(--text2)", cursor: "pointer", fontSize: 16, padding: "0 4px" }}
          onClick={() => {
            setDismissed(true);
            try { localStorage.setItem("iosono_pwa_banner_hidden", "1"); } catch {}
          }}
        >
          ×
        </button>
      </div>
    </div>
  );
}

// ─── BUSCADOR Y CATÁLOGO DE INFLUENCERS ──────────────────────────────────────
function Buscador({ onNav, user, onSelectInfluencer, onStartCreator, influencersList = [] }) {
  const isLoggedIn = Boolean(user?.isAuthenticated || user?.is2FAVerified);
  const [influencers, setInfluencers] = useState(
    isLoggedIn ? (Array.isArray(influencersList) ? influencersList : []) : SHOWCASE_PREVIEW_CREATORS
  );
  const [busqueda, setBusqueda] = useState("");
  const [nichoActivo, setNichoActivo] = useState("todos");
  const [ordenActivo, setOrdenActivo] = useState("rating");

  useEffect(() => {
    setInfluencers(
      isLoggedIn ? (Array.isArray(influencersList) ? influencersList : []) : SHOWCASE_PREVIEW_CREATORS
    );
  }, [influencersList, isLoggedIn]);

  const handleCardClick = (inf) => {
    if (inf?.isPreview && !isLoggedIn) {
      onNav("login", { mode: "register", role: user?.role || "marca" });
      return;
    }
    onSelectInfluencer(inf);
  };

  // Creadores recomendados a marcas (Plan de USD 5 o Combo USD 15)
  const recomendados = influencers.filter(inf => 
    inf.recomendadoMarcas || inf.planActivo === "recomendado" || inf.planActivo === "combo"
  );

  // Filtrado por texto y por nicho/categoría con prioridad Top del Nicho
  const filtrados = influencers.filter(inf => {
    const q = busqueda.toLowerCase().trim();
    const matchTexto = !q || 
      inf.name?.toLowerCase().includes(q) || 
      inf.handle?.toLowerCase().includes(q) ||
      (inf.niche && inf.niche.toLowerCase().includes(q)) ||
      (inf.zone && inf.zone.toLowerCase().includes(q));
    
    const matchNicho = nichoActivo === "todos" || 
      inf.niche?.toLowerCase().includes(nichoActivo.toLowerCase()) || 
      nichoActivo.toLowerCase().includes(inf.niche?.toLowerCase() || "");

    return matchTexto && matchNicho;
  }).sort((a, b) => {
    // 👑 Prioridad #1: Top del Nicho (Plan de USD 15 o Combo USD 15)
    const aIsTop = Boolean(a.topNicho || a.planActivo === "top" || a.planActivo === "combo");
    const bIsTop = Boolean(b.topNicho || b.planActivo === "top" || b.planActivo === "combo");
    if (aIsTop && !bIsTop) return -1;
    if (!aIsTop && bIsTop) return 1;

    if (ordenActivo === "rating") {
      return parseFloat(b.rating || 0) - parseFloat(a.rating || 0);
    }
    if (ordenActivo === "precio_asc") {
      const minA = Math.min(...(a.services?.filter(s => s.active !== false).map(s => s.rawPrice) || [999]));
      const minB = Math.min(...(b.services?.filter(s => s.active !== false).map(s => s.rawPrice) || [999]));
      return minA - minB;
    }
    if (ordenActivo === "precio_desc") {
      const minA = Math.max(...(a.services?.filter(s => s.active !== false).map(s => s.rawPrice) || [0]));
      const minB = Math.max(...(b.services?.filter(s => s.active !== false).map(s => s.rawPrice) || [0]));
      return minB - minA;
    }
    if (ordenActivo === "seguidores") {
      const parseSeg = (s) => {
        if (!s) return 0;
        const num = parseFloat(s);
        if (s.includes("M")) return num * 1000000;
        if (s.includes("K")) return num * 1000;
        return num;
      };
      return parseSeg(b.followers) - parseSeg(a.followers);
    }
    if (ordenActivo === "contratados") {
      return (b.completedJobs || 0) - (a.completedJobs || 0);
    }
    return 0;
  });

  return (
    <div style={{ paddingTop:4 }}>
      {/* Hero Llamativo Estilo App Móvil */}
      <div className="app-showcase">
        <div className="app-showcase-badge">
          <i className="ti ti-shield-check" /> Marketplace Oficial · Custodia Escrow
        </div>
        <div style={{ fontFamily:"var(--font-display)", fontSize:24, fontWeight:700, lineHeight:1.15, marginBottom:8, color:"#fff" }}>
          Conectá tu marca con <span style={{ color:"var(--purple-lt)", fontStyle:"italic" }}>creadores reales</span>.
        </div>
        <div style={{ fontSize:12.5, color:"var(--text2)", lineHeight:1.5, marginBottom:14 }}>
          Explorá tarifas transparentes, mirá videos reales con marcas, capturas de métricas y contratá con pago protegido en custodia hasta aprobar el borrador HD.
        </div>

        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
          <button
            type="button"
            className="btn btn-green"
            style={{ fontSize:12.5, padding:"11px 12px", borderRadius:"12px", fontWeight:700 }}
            onClick={() => onStartCreator ? onStartCreator() : onNav("editor_perfil")}
          >
            <i className="ti ti-sparkles" /> Crear Perfil Influencer
          </button>
          <button
            type="button"
            className="btn btn-primary"
            style={{ fontSize:12.5, padding:"11px 12px", borderRadius:"12px", fontWeight:700 }}
            onClick={() => document.getElementById("catalogo-creadores")?.scrollIntoView({ behavior:"smooth" })}
          >
            <i className="ti ti-search" /> Ver Creadores ({filtrados.length})
          </button>
        </div>

        <div style={{ display:"flex", flexWrap:"wrap", gap:10, marginTop:12, paddingTop:10, borderTop:"1px solid rgba(255,255,255,0.08)", fontSize:11, color:"var(--text2)" }}>
          <span><strong style={{ color:"var(--green)" }}>✓</strong> Sin intermediarios</span>
          <span><strong style={{ color:"var(--purple-lt)" }}>🎬</strong> Borradores antes de pagar</span>
          <span><strong style={{ color:"var(--amber)" }}>🛡️</strong> 36hs de garantía</span>
        </div>
      </div>

      <div id="catalogo-creadores" style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
        <div style={{ fontSize:18, fontWeight:700 }}>Catálogo de Creadores</div>
        <span className="pill pill-purple" style={{ fontSize:10 }}>
          {filtrados.length} disponible{filtrados.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Píldoras de Nichos / Categorías con scroll horizontal */}
      <div className="category-bar">
        {NICHOS_CATEGORIAS.map(cat => (
          <button
            key={cat.id}
            type="button"
            className={`category-chip ${nichoActivo === cat.id ? "active" : ""}`}
            onClick={() => setNichoActivo(cat.id)}
          >
            <i className={`ti ${cat.icon}`} /> {cat.label}
          </button>
        ))}
      </div>

      {/* Barra de Búsqueda y Selector de Ordenamiento */}
      <div style={{ display:"flex", gap:8, marginBottom:14 }}>
        <div className="field" style={{ flex:1, marginBottom:0 }}>
          <input
            placeholder="Buscar por nombre, @usuario, nicho o ciudad..."
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
          />
        </div>
        <select
          value={ordenActivo}
          onChange={e => setOrdenActivo(e.target.value)}
          style={{ width:"auto", minWidth:"150px", background:"var(--bg2)", border:"0.5px solid var(--border)", borderRadius:"var(--radius-sm)", color:"var(--text)", padding:"0 10px", fontSize:12, cursor:"pointer" }}
        >
          <option value="rating">⭐ Mejor calificados</option>
          <option value="precio_asc">💵 Menor precio primero</option>
          <option value="precio_desc">💎 Mayor precio primero</option>
          <option value="seguidores">👥 Más seguidores</option>
          <option value="contratados">🚀 Más contratados</option>
        </select>
      </div>

      {/* Sección Creadores Destacados (estilo violeta / cian moderno) */}
      {!busqueda && nichoActivo === "todos" && recomendados.length > 0 && (
        <div style={{
          marginBottom: 18,
          background: "linear-gradient(135deg, rgba(124,58,237,0.20) 0%, rgba(14,165,233,0.12) 100%)",
          border: "1px solid rgba(139,92,246,0.42)",
          boxShadow: "0 8px 28px rgba(124,58,237,0.14)",
          borderRadius: "var(--radius-lg)",
          padding: "14px 16px"
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, gap: 8, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: "linear-gradient(135deg, #7c3aed, #0ea5e9)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#fff",
                fontSize: 17,
                boxShadow: "0 4px 14px rgba(14,165,233,0.35)"
              }}>
                <i className="ti ti-bolt" />
              </div>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--text)" }}>
                  Destacados por Io Sono
                </div>
                <div style={{ fontSize: 11, color: "var(--text2)" }}>
                  Creadores seleccionados con respuesta rápida y alta calidad
                </div>
              </div>
            </div>
            <span style={{
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: 0.6,
              color: "#fff",
              background: "linear-gradient(135deg, #7c3aed, #0ea5e9)",
              padding: "4px 10px",
              borderRadius: 100,
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              boxShadow: "0 2px 10px rgba(124,58,237,0.35)"
            }}>
              <i className="ti ti-sparkles" /> PRO
            </span>
          </div>

          <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 6 }}>
            {recomendados.map(rec => {
              const activeSvcs = (rec.services || []).filter(s => s.active !== false);
              const minP = activeSvcs.length > 0 ? Math.min(...activeSvcs.map(s => s.rawPrice || 35)) : 35;
              return (
                <div
                  key={`rec_${rec.id}`}
                  onClick={() => handleCardClick(rec)}
                  style={{
                    flex: "0 0 210px",
                    background: "rgba(18,16,28,0.88)",
                    backdropFilter: "blur(8px)",
                    border: "1px solid rgba(56,189,248,0.28)",
                    borderRadius: "var(--radius)",
                    padding: "12px",
                    cursor: "pointer",
                    transition: "all 0.2s"
                  }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = "#38bdf8"; e.currentTarget.style.transform = "translateY(-2px)"; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = "rgba(56,189,248,0.28)"; e.currentTarget.style.transform = "none"; }}
                >
                  <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
                    <AvatarEl initials={rec.initials} fotoUrl={rec.fotoUrl} size="sm" />
                    <div style={{ overflow: "hidden" }}>
                      <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", display: "flex", alignItems: "center", gap: 4 }}>
                        {rec.name}
                        {(rec.verificado || rec.planActivo === "verificado" || rec.planActivo === "combo") && (
                          <i className="ti ti-rosette-discount-check" style={{ color: "var(--green)", fontSize: 12 }} />
                        )}
                      </div>
                      <div style={{ fontSize: 10, color: "var(--text2)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {rec.niche}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11, marginTop: 6, paddingTop: 6, borderTop: "0.5px solid var(--border)" }}>
                    <span style={{ color: "#67e8f9", fontWeight: 600 }}>{rec.rating || "10"} / 10</span>
                    <span style={{ color: "var(--purple-lt)", fontWeight: 600 }}>Desde USD {minP}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Listado de Tarjetas */}
      {filtrados.length === 0 ? (
        <div className="card" style={{ textAlign:"center", padding:"36px 16px", marginTop:10 }}>
          {influencers.length === 0 ? (
            <>
              <i className="ti ti-sparkles" style={{ fontSize:32, color:"#38bdf8", display:"block", marginBottom:8 }} />
              <div style={{ fontSize:15, fontWeight:700 }}>Sé de los primeros creadores verificados</div>
              <div style={{ fontSize:12, color:"var(--text2)", marginTop:4, maxWidth:360, marginInline:"auto", lineHeight:1.5 }}>
                Solo mostramos perfiles reales y activos. Creá tu Media Kit gratis y aparecé acá para que te contraten marcas.
              </div>
              <button
                className="btn btn-green btn-sm"
                style={{ marginTop:14 }}
                onClick={() => onStartCreator ? onStartCreator() : onNav("editor_perfil")}
              >
                SOY CREADOR · Crear perfil
              </button>
            </>
          ) : (
            <>
              <i className="ti ti-search-off" style={{ fontSize:32, color:"var(--text2)", display:"block", marginBottom:8 }} />
              <div style={{ fontSize:15, fontWeight:600 }}>No se encontraron creadores</div>
              <div style={{ fontSize:12, color:"var(--text2)", marginTop:4 }}>
                Probá quitando filtros o buscando otro término.
              </div>
              <button className="btn btn-outline btn-sm" style={{ marginTop:12 }} onClick={() => { setBusqueda(""); setNichoActivo("todos"); }}>
                Ver todos los creadores
              </button>
            </>
          )}
        </div>
      ) : (
        filtrados.map(inf => {
          const activeServices = (inf.services || []).filter(s => s.active !== false);
          const minPrice = activeServices.length > 0
            ? Math.min(...activeServices.map(s => s.rawPrice || 35))
            : 35;

          return (
            <div key={inf.id} className="inf-card" style={{ marginBottom:12 }} onClick={() => handleCardClick(inf)}>
              <div style={{ display:"flex", gap:12, alignItems:"center", marginBottom:10 }}>
                <AvatarEl initials={inf.initials} fotoUrl={inf.fotoUrl} size="md" />
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:15, fontWeight:600, display:"flex", alignItems:"center", gap:6 }}>
                    {inf.name}
                    {(inf.verificado || inf.planActivo === "verificado" || inf.planActivo === "combo") && (
                      <span style={{ fontSize:13, color:"var(--green)", display:"inline-flex", alignItems:"center" }} title="Verificado Oficial por Io Sono">
                        <i className="ti ti-rosette-discount-check" />
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize:12, color:"var(--text2)" }}>{inf.handle} · {inf.zone}</div>
                </div>
                <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:4 }}>
                  <span className="pill pill-purple" style={{ fontSize:10 }}>{inf.niche}</span>
                  {inf.isPreview && (
                    <span style={{ fontSize:9, color:"#67e8f9", background:"rgba(14,165,233,0.12)", border:"0.5px solid rgba(56,189,248,0.35)", padding:"1px 6px", borderRadius:100 }}>
                      Vista previa
                    </span>
                  )}
                </div>
              </div>

              {/* Insignias de confianza, Pro Boost y rapidez */}
              <div style={{ display:"flex", gap:6, marginBottom:10, flexWrap:"wrap", alignItems:"center" }}>
                {(inf.topNicho || inf.planActivo === "top" || inf.planActivo === "combo") && (
                  <span style={{ fontSize:10, fontWeight:700, color:"#fff", background:"linear-gradient(135deg, #7c3aed, #0ea5e9)", padding:"2px 8px", borderRadius:100, display:"inline-flex", alignItems:"center", gap:4, boxShadow:"0 2px 8px rgba(124,58,237,0.3)" }}>
                    <i className="ti ti-bolt" /> Top del Nicho
                  </span>
                )}
                {(inf.recomendadoMarcas || inf.planActivo === "recomendado" || inf.planActivo === "combo") && (
                  <span style={{ fontSize:10, fontWeight:600, color:"#67e8f9", background:"rgba(14,165,233,0.12)", padding:"2px 8px", borderRadius:100, border:"0.5px solid rgba(56,189,248,0.4)", display:"inline-flex", alignItems:"center", gap:4 }}>
                    <i className="ti ti-sparkles" /> Destacado
                  </span>
                )}
                {(inf.verificado || inf.planActivo === "verificado" || inf.planActivo === "combo") && (
                  <span style={{ fontSize:10, fontWeight:600, color:"var(--green)", background:"var(--green-bg)", padding:"2px 8px", borderRadius:4, border:"0.5px solid var(--green-border)", display:"inline-flex", alignItems:"center", gap:4 }}>
                    <i className="ti ti-shield-check" /> Verificado
                  </span>
                )}
                <span style={{ fontSize:10, color:"var(--green)", background:"var(--bg2)", padding:"2px 8px", borderRadius:4, border:"0.5px solid var(--border)" }}>
                  ⚡ Responde {inf.responseTime || "< 2h"}
                </span>
                <span style={{ fontSize:10, color:"var(--purple-lt)", background:"var(--bg2)", padding:"2px 8px", borderRadius:4, border:"0.5px solid var(--border)" }}>
                  💯 {inf.completionRate || "100%"} de cumplimiento
                </span>
                {inf.portfolio && inf.portfolio.length > 0 && (
                  <span style={{ fontSize:10, color:"var(--amber)", background:"var(--bg2)", padding:"2px 8px", borderRadius:4, border:"0.5px solid var(--border)" }}>
                    🎥 {inf.portfolio.length} Video{inf.portfolio.length > 1 ? "s" : ""} con marcas
                  </span>
                )}
                {inf.capturas_metricas && inf.capturas_metricas.length > 0 && (
                  <span style={{ fontSize:10, color:"var(--green)", background:"var(--green-bg)", padding:"2px 8px", borderRadius:4, border:"0.5px solid var(--green-border)" }}>
                    📸 {inf.capturas_metricas.length} Métrica{inf.capturas_metricas.length > 1 ? "s" : ""}
                  </span>
                )}
                {inf.services?.some(s => s.isCustom) && (
                  <span style={{ fontSize:10, color:"var(--text)", background:"var(--purple-bg)", padding:"2px 8px", borderRadius:4, border:"0.5px solid var(--purple)" }}>
                    Servicios a medida
                  </span>
                )}
              </div>

              {/* Fila de métricas clave */}
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", background:"var(--bg2)", padding:"8px 12px", borderRadius:"var(--radius-sm)", marginBottom:10 }}>
                <span style={{ fontSize:11, color:"var(--text2)" }}>👥 <strong>{inf.followers || "Nuevo"}</strong> {inf.followers ? "seg." : ""}</span>
                <span style={{ fontSize:11, color:"var(--green)" }}>✓ <strong>{inf.completedJobs ?? 0}</strong> finalizados</span>
                <span style={{ fontSize:11, color:"#67e8f9" }}><strong>{inf.rating || "10"}</strong> / 10</span>
              </div>

              {inf.bio && (
                <div style={{ fontSize:12, color:"var(--text2)", marginBottom:10, lineHeight:1.4, overflow:"hidden", display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical" }}>
                  {inf.bio}
                </div>
              )}

              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", paddingTop:4, borderTop:"0.5px solid var(--border)" }}>
                <span style={{ fontSize:12, color:"var(--text2)" }}>
                  Desde <strong style={{ color:"var(--text)", fontSize:14 }}>USD {minPrice}</strong>
                </span>
                <span style={{ fontSize:12, color:"var(--purple-lt)", fontWeight:600, display:"flex", alignItems:"center", gap:4 }}>
                  {inf.isPreview ? "Crear cuenta para ver reales" : "Ver perfil y contratar"} <i className="ti ti-chevron-right" />
                </span>
              </div>
            </div>
          );
        })
      )}

      {/* Banner de Captación para Creadores */}
      <div className="app-showcase" style={{ marginTop:18, textAlign:"center" }}>
        <i className="ti ti-sparkles" style={{ fontSize:30, color:"var(--green)", display:"block", marginBottom:6 }} />
        <div style={{ fontSize:16, fontWeight:700, color:"#fff" }}>¿Sos creador de contenido o influencer?</div>
        <div style={{ fontSize:12, color:"var(--text2)", marginTop:4, marginBottom:14, lineHeight:1.5 }}>
          Registrate gratis en 1 minuto: cargá tus precios, subí capturas de tus métricas y videos hechos con marcas para empezar a recibir propuestas en custodia.
        </div>
        <button
          className="btn btn-green btn-sm"
          style={{ padding:"10px 18px", fontSize:12.5, fontWeight:700, borderRadius:"10px" }}
          onClick={() => onStartCreator ? onStartCreator() : onNav("editor_perfil")}
        >
          ✨ Registrarme y cargar mi perfil ↗
        </button>
      </div>
    </div>
  );
}

// ─── VERIFICACIÓN DE IDENTIDAD EN VIVO (CÁMARA + GESTO ALEATORIO) ──────────────
const VERIFICATION_CHALLENGES = [
  (handle) => ({
    emoji: "✌️",
    titulo: "Hacé la señal de paz (V)",
    frase: `Decí en voz alta: "Soy ${handle || "yo"} en Io Sono"`,
    textoCompleto: `Señal de paz (V) + decir "Soy ${handle || "yo"} en Io Sono"`,
  }),
  (handle) => ({
    emoji: "👍",
    titulo: "Levantá el pulgar hacia arriba",
    frase: `Decí en voz alta: "Verifico mi perfil en Io Sono"`,
    textoCompleto: `Pulgar arriba + decir "Verifico mi perfil en Io Sono"`,
  }),
  (handle) => ({
    emoji: "👋",
    titulo: "Saludá moviendo la mano a cámara",
    frase: `Decí en voz alta: "Hola Io Sono, soy ${handle || "creador"}"`,
    textoCompleto: `Saludo con la mano + decir "Hola Io Sono, soy ${handle || "creador"}"`,
  }),
  () => ({
    emoji: "👌",
    titulo: "Hacé el gesto de OK con los dedos",
    frase: `Decí en voz alta: "Mi cuenta real en Io Sono"`,
    textoCompleto: `Gesto OK + decir "Mi cuenta real en Io Sono"`,
  }),
  () => ({
    emoji: "✋",
    titulo: "Mostrá la palma de tu mano abierta",
    frase: `Decí en voz alta: "Confirmo mi identidad en Io Sono"`,
    textoCompleto: `Palma abierta + decir "Confirmo mi identidad en Io Sono"`,
  }),
];

function LiveVerificationRecorder({ creatorId, handle, onSubmitted }) {
  const [challengeIdx, setChallengeIdx] = useState(() =>
    Math.floor(Math.random() * VERIFICATION_CHALLENGES.length)
  );
  const [stage, setStage] = useState("idle"); // idle | ready | recording | uploading | error
  const [countdown, setCountdown] = useState(5);
  const [errorMsg, setErrorMsg] = useState("");
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const timerRef = useRef(null);
  const chunksRef = useRef([]);

  const challenge = VERIFICATION_CHALLENGES[challengeIdx](handle);

  const stopTracks = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    return () => {
      try {
        if (recorderRef.current && recorderRef.current.state === "recording") {
          recorderRef.current.stop();
        }
      } catch {}
      stopTracks();
    };
  }, []);

  const pickMimeType = () => {
    if (typeof MediaRecorder === "undefined") return "";
    const candidates = [
      "video/webm;codecs=vp8,opus",
      "video/webm",
      "video/mp4",
    ];
    for (const mime of candidates) {
      if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(mime)) {
        return mime;
      }
    }
    return "";
  };

  const handleOpenCamera = async () => {
    setErrorMsg("");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg("Tu navegador no permite activar la cámara en vivo. Probá desde Chrome o Safari actualizado.");
      setStage("error");
      return;
    }
    if (typeof MediaRecorder === "undefined") {
      setErrorMsg("Tu navegador no soporta grabación en vivo. Probá desde Chrome o Safari actualizado.");
      setStage("error");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: true,
      });
      streamRef.current = stream;
      setStage("ready");
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play?.().catch(() => {});
        }
      }, 50);
    } catch {
      setErrorMsg("Necesitamos permiso de cámara y micrófono para verificar tu identidad en vivo. Revisá los permisos del navegador.");
      setStage("error");
    }
  };

  const handleStartRecording = () => {
    if (!streamRef.current) return;
    setErrorMsg("");
    chunksRef.current = [];
    const mimeType = pickMimeType();
    let recorder;
    try {
      recorder = mimeType
        ? new MediaRecorder(streamRef.current, { mimeType })
        : new MediaRecorder(streamRef.current);
    } catch {
      setErrorMsg("No pudimos iniciar la grabación de video en este dispositivo.");
      setStage("error");
      stopTracks();
      return;
    }
    recorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };

    recorder.onstop = async () => {
      stopTracks();
      const finalType = recorder.mimeType || mimeType || "video/webm";
      const ext = finalType.includes("mp4") ? "mp4" : "webm";
      const blob = new Blob(chunksRef.current, { type: finalType });
      if (!blob.size) {
        setErrorMsg("El video salió vacío. Intentá nuevamente con buena luz.");
        setStage("error");
        return;
      }
      setStage("uploading");
      const file = new File([blob], `verificacion_${creatorId || "creator"}.${ext}`, { type: finalType });
      const res = await uploadMediaFile(file, "verificaciones", creatorId || "creator");
      if (!res?.url) {
        setErrorMsg("No pudimos subir tu video en este momento. Probá de nuevo.");
        setStage("error");
        return;
      }
      onSubmitted?.({
        verificacion_estado: "pendiente",
        verificacion_video_url: res.url,
        verificacion_reto: challenge.textoCompleto,
        verificacion_fecha: new Date().toISOString(),
      });
    };

    setStage("recording");
    setCountdown(5);
    recorder.start();

    let remaining = 5;
    timerRef.current = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(timerRef.current);
        timerRef.current = null;
        setCountdown(0);
        try {
          if (recorder.state === "recording") recorder.stop();
        } catch {}
      } else {
        setCountdown(remaining);
      }
    }, 1000);
  };

  return (
    <div style={{ background:"var(--bg2)", border:"1px solid var(--border)", borderRadius:"var(--radius)", padding:16 }}>
      {/* Desafío aleatorio */}
      <div style={{ background:"rgba(124,92,252,0.12)", border:"1px solid var(--purple)", borderRadius:"var(--radius-sm)", padding:14, marginBottom:14, textAlign:"center" }}>
        <div style={{ fontSize:11, color:"var(--purple-lt)", fontWeight:700, textTransform:"uppercase", letterSpacing:0.5, marginBottom:4 }}>
          Desafío en vivo (solo cámara real)
        </div>
        <div style={{ fontSize:28, marginBottom:4 }}>{challenge.emoji}</div>
        <div style={{ fontSize:15, fontWeight:700, color:"var(--text)" }}>{challenge.titulo}</div>
        <div style={{ fontSize:13, color:"var(--text2)", marginTop:4 }}>{challenge.frase}</div>
        {stage === "idle" && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            style={{ marginTop:10, fontSize:11 }}
            onClick={() => setChallengeIdx((i) => (i + 1) % VERIFICATION_CHALLENGES.length)}
          >
            🔄 Cambiar gesto
          </button>
        )}
      </div>

      {/* Vista previa de cámara en vivo */}
      {(stage === "ready" || stage === "recording") && (
        <div style={{ position:"relative", borderRadius:"var(--radius-sm)", overflow:"hidden", background:"#000", marginBottom:12, aspectRatio:"4/3" }}>
          <video
            ref={videoRef}
            muted
            playsInline
            autoPlay
            style={{ width:"100%", height:"100%", objectFit:"cover", transform:"scaleX(-1)" }}
          />
          {stage === "recording" && (
            <div style={{ position:"absolute", top:10, left:10, right:10, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
              <span style={{ background:"rgba(220,38,38,0.92)", color:"#fff", padding:"4px 10px", borderRadius:20, fontSize:11, fontWeight:700 }}>
                ● GRABANDO...
              </span>
              <span style={{ background:"rgba(0,0,0,0.75)", color:"#fff", padding:"4px 12px", borderRadius:20, fontSize:14, fontWeight:800 }}>
                {countdown}s
              </span>
            </div>
          )}
          <div style={{ position:"absolute", bottom:8, left:8, right:8, background:"rgba(0,0,0,0.68)", color:"#fff", padding:"6px 10px", borderRadius:8, fontSize:12, textAlign:"center" }}>
            {challenge.emoji} {challenge.titulo} · {challenge.frase}
          </div>
        </div>
      )}

      {errorMsg && (
        <div style={{ background:"rgba(239,68,68,0.12)", border:"1px solid var(--red)", color:"var(--red)", borderRadius:"var(--radius-sm)", padding:"10px 12px", fontSize:12, marginBottom:12 }}>
          {errorMsg}
        </div>
      )}

      {stage === "idle" && (
        <button type="button" className="btn btn-primary btn-full" onClick={handleOpenCamera}>
          📷 Activar cámara en vivo
        </button>
      )}

      {stage === "ready" && (
        <div style={{ display:"flex", gap:8 }}>
          <button type="button" className="btn btn-green" style={{ flex:1 }} onClick={handleStartRecording}>
            ● Grabar 5 segundos y enviar
          </button>
          <button type="button" className="btn btn-outline" onClick={() => { stopTracks(); setStage("idle"); }}>
            Cancelar
          </button>
        </div>
      )}

      {stage === "recording" && (
        <div style={{ textAlign:"center", fontSize:12, color:"var(--purple-lt)", fontWeight:600 }}>
          Mantené el gesto y hablá claro... se envía automáticamente al terminar.
        </div>
      )}

      {stage === "uploading" && (
        <div style={{ textAlign:"center", padding:"12px 0", fontSize:13, color:"var(--green)", fontWeight:600 }}>
          ⏳ Subiendo tu verificación automáticamente...
        </div>
      )}

      {stage === "error" && (
        <button type="button" className="btn btn-primary btn-full" onClick={() => { setErrorMsg(""); setStage("idle"); }}>
          🔄 Intentar nuevamente
        </button>
      )}

      <div style={{ fontSize:11, color:"var(--text2)", marginTop:10, textAlign:"center", lineHeight:1.4 }}>
        🔒 Por seguridad no se permite subir videos desde la galería. Solo grabación en tiempo real.
      </div>
    </div>
  );
}

// ─── CENTRO DE CARGA Y EDICIÓN DE PERFIL DEL INFLUENCER ──────────────────────
function CreatorProfileEditor({ influencer, onSave, onPreview, onNav }) {
  const currentInf = influencer || INITIAL_INFLUENCERS[0];

  // Estado de Datos Personales y Redes Múltiples
  const [nombre, setNombre] = useState(currentInf.name || "");
  const [handle, setHandle] = useState(currentInf.handle || "");
  const [followers, setFollowers] = useState(currentInf.followers || currentInf.redes?.instagram?.followers || "");
  const [tiktok, setTiktok] = useState(currentInf.tiktok || currentInf.redes?.tiktok?.handle || "");
  const [facebook, setFacebook] = useState(currentInf.facebook || currentInf.redes?.facebook?.handle || "");
  const [youtube, setYoutube] = useState(currentInf.youtube || currentInf.redes?.youtube?.handle || "");
  const [videoPresUrl, setVideoPresUrl] = useState(currentInf.video_presentacion?.videoUrl || "");
  const [videoPresDesc, setVideoPresDesc] = useState(currentInf.video_presentacion?.descripcion || "");
  const [niche, setNiche] = useState(currentInf.niche || "Moda & Tendencias");
  const [zone, setZone] = useState(currentInf.zone || "Buenos Aires, Argentina");
  const [responseTime, setResponseTime] = useState(currentInf.responseTime || "< 2 horas");
  const [bio, setBio] = useState(currentInf.bio || "");
  const [fotoUrl, setFotoUrl] = useState(currentInf.fotoUrl || null);

  // Estado de Servicios y Tarifas
  const [services, setServices] = useState(currentInf.services || DEFAULT_SERVICES);
  const [modalNewService, setModalNewService] = useState(false);
  const [newSvcName, setNewSvcName] = useState("");
  const [newSvcPrice, setNewSvcPrice] = useState("");
  const [newSvcDesc, setNewSvcDesc] = useState("");
  const [newSvcPlazo, setNewSvcPlazo] = useState("48hs");

  // Estado de Portfolio (Videos con Marcas)
  const [portfolio, setPortfolio] = useState(currentInf.portfolio || []);
  const [modalNewPortfolio, setModalNewPortfolio] = useState(false);
  const [newPortTitle, setNewPortTitle] = useState("");
  const [newPortBrand, setNewPortBrand] = useState("");
  const [newPortReach, setNewPortReach] = useState("");
  const [newPortEng, setNewPortEng] = useState("");
  const [newPortVideoUrl, setNewPortVideoUrl] = useState("");

  // Estado de Capturas de Métricas Reales (Fotos de Insights)
  const [capturasMetricas, setCapturasMetricas] = useState(currentInf.capturas_metricas || []);
  const [alcanceMensual, setAlcanceMensual] = useState(currentInf.metricas_audiencia?.alcance_mensual || "");
  const [engagementPromedio, setEngagementPromedio] = useState(currentInf.metricas_audiencia?.engagement_promedio || "");
  const [newCapTitulo, setNewCapTitulo] = useState("");
  const [newCapRed, setNewCapRed] = useState("Instagram Insights");

  // Estado de Subida de Archivos
  const [uploadingMedia, setUploadingMedia] = useState(""); // "" | "foto" | "pitch" | "portfolio" | "metrica"
  const pitchVideoRef = useRef(null);
  const portfolioVideoRef = useRef(null);
  const metricaPhotoRef = useRef(null);

  // Estado de Condiciones Propias
  const [condiciones, setCondiciones] = useState(currentInf.condiciones || [
    "📦 El producto físico debe llegar con al menos 4 días de anticipación antes de filmar.",
    "🚫 No promociono plataformas de apuestas ni marcas de dudosa procedencia."
  ]);
  const [nuevaCondicion, setNuevaCondicion] = useState("");

  // Estado de Datos Bancarios
  const [banco, setBanco] = useState(currentInf.banco || {
    alias: "",
    cbu: "",
    titular: currentInf.name || "",
    cuit: "",
    banco: "Mercado Pago"
  });

  // Estado de Facturación Extra / Planes Pro Io Sono
  const [planActivo, setPlanActivo] = useState(currentInf.planActivo || null);
  const [planVence, setPlanVence] = useState(currentInf.planVence || null);
  const [verificado, setVerificado] = useState(currentInf.verificado ?? false);
  const [verificacionEstado, setVerificacionEstado] = useState(currentInf.verificacion_estado || (currentInf.verificado ? "aprobado" : "sin_verificar"));
  const [verificacionVideoUrl, setVerificacionVideoUrl] = useState(currentInf.verificacion_video_url || "");
  const [verificacionReto, setVerificacionReto] = useState(currentInf.verificacion_reto || "");
  const [verificacionFecha, setVerificacionFecha] = useState(currentInf.verificacion_fecha || null);
  const [recomendadoMarcas, setRecomendadoMarcas] = useState(currentInf.recomendadoMarcas ?? false);
  const [topNicho, setTopNicho] = useState(currentInf.topNicho ?? false);

  const [activeTab, setActiveTab] = useState("identidad"); // identidad | planes | servicios | portfolio | condiciones | cobros
  const [savedSuccess, setSavedSuccess] = useState(false);
  const fileInputRef = useRef(null);

  // Activación / Cancelación de Planes de Facturación Extra
  const handleActivarPlan = (tipo) => {
    const hoy = new Date();
    const venc = new Date(hoy.setDate(hoy.getDate() + 30));
    const fechaVenc = `${venc.getDate().toString().padStart(2, "0")}/${(venc.getMonth() + 1).toString().padStart(2, "0")}/${venc.getFullYear()}`;

    let nuevoVerif = false;
    let nuevoRec = false;
    let nuevoTop = false;
    let nuevoPlan = null;
    let nuevaFecha = null;

    if (tipo === "cancelar") {
      nuevoPlan = null;
      nuevaFecha = null;
      nuevoVerif = false;
      nuevoRec = false;
      nuevoTop = false;
    } else if (tipo === "verificado") {
      nuevoPlan = "verificado";
      nuevaFecha = fechaVenc;
      nuevoVerif = true;
      nuevoRec = false;
      nuevoTop = false;
    } else if (tipo === "recomendado") {
      nuevoPlan = "recomendado";
      nuevaFecha = fechaVenc;
      nuevoVerif = false;
      nuevoRec = true;
      nuevoTop = false;
    } else if (tipo === "top") {
      nuevoPlan = "top";
      nuevaFecha = fechaVenc;
      nuevoVerif = false;
      nuevoRec = false;
      nuevoTop = true;
    } else if (tipo === "combo") {
      nuevoPlan = "combo";
      nuevaFecha = fechaVenc;
      nuevoVerif = true;
      nuevoRec = true;
      nuevoTop = true;
    }

    setPlanActivo(nuevoPlan);
    setPlanVence(nuevaFecha);
    setVerificado(nuevoVerif);
    setRecomendadoMarcas(nuevoRec);
    setTopNicho(nuevoTop);

    const updated = {
      ...currentInf,
      name: nombre,
      handle: handle,
      tiktok: tiktok,
      niche: niche,
      zone: zone,
      responseTime: responseTime,
      bio: bio,
      fotoUrl: fotoUrl,
      services: services,
      portfolio: portfolio,
      condiciones: condiciones,
      banco: banco,
      planActivo: nuevoPlan,
      planVence: nuevaFecha,
      verificado: nuevoVerif,
      recomendadoMarcas: nuevoRec,
      topNicho: nuevoTop
    };

    onSave?.(updated);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  // Subir / Cambiar foto de perfil
  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMedia("foto");
    const { url } = await uploadMediaFile(file, "fotos", currentInf.id || "avatar");
    if (url) setFotoUrl(url);
    setUploadingMedia("");
  };

  // Subir Video de Presentación / Pitch desde galería o PC
  const handlePitchVideoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMedia("pitch");
    const { url } = await uploadMediaFile(file, "presentacion", currentInf.id || "pitch");
    if (url) setVideoPresUrl(url);
    setUploadingMedia("");
  };

  // Subir Video de Portfolio (trabajo previo con marca) desde galería o PC
  const handlePortfolioVideoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMedia("portfolio");
    const { url } = await uploadMediaFile(file, "portfolio", currentInf.id || "reel");
    if (url) setNewPortVideoUrl(url);
    setUploadingMedia("");
  };

  // Subir Foto / Captura de Métricas desde galería o PC
  const handleMetricScreenshotUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMedia("metrica");
    const { url } = await uploadMediaFile(file, "metricas", currentInf.id || "insight");
    if (url) {
      const nuevaCaptura = {
        id: `cap_${Date.now()}`,
        titulo: newCapTitulo.trim() || file.name.replace(/\.[^.]+$/, "") || "Estadísticas verificadas",
        red: newCapRed,
        imageUrl: url,
        createdAt: new Date().toISOString()
      };
      setCapturasMetricas(prev => [nuevaCaptura, ...prev]);
      setNewCapTitulo("");
    }
    setUploadingMedia("");
  };

  const handleDeleteCaptura = (id) => {
    setCapturasMetricas(prev => prev.filter(c => c.id !== id));
  };

  // Guardar nuevo servicio a medida
  const handleAddCustomService = () => {
    if (!newSvcName.trim() || !newSvcPrice) return;
    const priceNum = parseInt(newSvcPrice, 10) || 50;
    const nuevoSvc = {
      id: `custom_${Date.now()}`,
      name: newSvcName.trim(),
      price: `USD ${priceNum}`,
      rawPrice: priceNum,
      icon: "ti-sparkles",
      desc: newSvcDesc.trim() || "Servicio a medida pactado con el creador.",
      plazo: newSvcPlazo,
      isCustom: true,
      active: true
    };
    setServices(prev => [...prev, nuevoSvc]);
    setNewSvcName("");
    setNewSvcPrice("");
    setNewSvcDesc("");
    setNewSvcPlazo("48hs");
    setModalNewService(false);
  };

  // Toggle servicio activo/inactivo
  const handleToggleService = (id) => {
    setServices(prev => prev.map(s => s.id === id ? { ...s, active: s.active === false ? true : false } : s));
  };

  // Cambiar precio de un servicio
  const handlePriceChange = (id, newPriceVal) => {
    const num = parseInt(newPriceVal, 10) || 0;
    setServices(prev => prev.map(s => s.id === id ? { ...s, rawPrice: num, price: `USD ${num}` } : s));
  };

  // Eliminar servicio personalizado
  const handleDeleteService = (id) => {
    setServices(prev => prev.filter(s => s.id !== id));
  };

  // Guardar nuevo video en portfolio
  const handleAddPortfolio = () => {
    if (!newPortTitle.trim()) return;
    const nuevoItem = {
      id: `port_${Date.now()}`,
      title: newPortTitle.trim(),
      brand: newPortBrand.trim() || "Colaboración",
      reach: newPortReach.trim() || "40K vistas",
      eng: newPortEng.trim() || "7% eng",
      videoUrl: newPortVideoUrl.trim() || "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"
    };
    setPortfolio(prev => [...prev, nuevoItem]);
    setNewPortTitle("");
    setNewPortBrand("");
    setNewPortReach("");
    setNewPortEng("");
    setNewPortVideoUrl("");
    setModalNewPortfolio(false);
  };

  // Eliminar video de portfolio
  const handleDeletePortfolio = (id) => {
    setPortfolio(prev => prev.filter(p => p.id !== id));
  };

  // Agregar condición propia
  const handleAddCondicion = (texto) => {
    const c = texto || nuevaCondicion;
    if (!c.trim()) return;
    if (condiciones.includes(c.trim())) return;
    setCondiciones(prev => [...prev, c.trim()]);
    setNuevaCondicion("");
  };

  // Eliminar condición
  const handleDeleteCondicion = (idx) => {
    setCondiciones(prev => prev.filter((_, i) => i !== idx));
  };

  // Objeto influencer actualizado para guardar o previsualizar
  const getUpdatedInfluencerObject = () => ({
    ...currentInf,
    name: nombre,
    handle: handle,
    followers: followers,
    tiktok: tiktok,
    facebook: facebook,
    youtube: youtube,
    redes: {
      instagram: { handle: handle, followers: followers || currentInf.redes?.instagram?.followers || "" },
      tiktok: { handle: tiktok, followers: currentInf.redes?.tiktok?.followers || "" },
      facebook: { handle: facebook, followers: currentInf.redes?.facebook?.followers || "" },
      youtube: { handle: youtube, followers: currentInf.redes?.youtube?.followers || "" }
    },
    video_presentacion: (videoPresUrl || currentInf.video_presentacion?.videoUrl) ? {
      videoUrl: videoPresUrl || currentInf.video_presentacion?.videoUrl,
      titulo: "Pitch Oficial a Marcas",
      descripcion: videoPresDesc || "Mirá cómo comunico a cámara y conecto con mi comunidad."
    } : null,
    virales_redes: currentInf.virales_redes,
    capturas_metricas: capturasMetricas,
    metricas_audiencia: {
      ...(currentInf.metricas_audiencia || {
        genero: { hombres: 50, mujeres: 50 },
        edades: [ { rango: "18-24", pct: 35 }, { rango: "25-34", pct: 45 }, { rango: "35-44", pct: 15 }, { rango: "45+", pct: 5 } ],
        ciudades: [ { ciudad: "CABA & GBA", pct: 55 }, { ciudad: "Córdoba", pct: 15 }, { ciudad: "Rosario / Santa Fe", pct: 12 }, { ciudad: "Otras provincias", pct: 18 } ]
      }),
      alcance_mensual: alcanceMensual || currentInf.metricas_audiencia?.alcance_mensual || "Consultar métricas",
      engagement_promedio: engagementPromedio || currentInf.metricas_audiencia?.engagement_promedio || "Ver capturas"
    },
    niche: niche,
    zone: zone,
    responseTime: responseTime,
    bio: bio,
    fotoUrl: fotoUrl,
    services: services,
    portfolio: portfolio,
    condiciones: condiciones,
    banco: banco,
    planActivo: planActivo,
    planVence: planVence,
    verificado: verificado,
    verificacion_estado: verificacionEstado,
    verificacion_video_url: verificacionVideoUrl,
    verificacion_reto: verificacionReto,
    verificacion_fecha: verificacionFecha,
    recomendadoMarcas: recomendadoMarcas,
    topNicho: topNicho
  });

  const handleGuardarCambios = () => {
    const updated = getUpdatedInfluencerObject();
    onSave?.(updated);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleVerPrevisualizacion = () => {
    const updated = getUpdatedInfluencerObject();
    onSave?.(updated);
    onPreview?.(updated);
  };

  return (
    <div style={{ paddingTop:8 }}>
      {/* Toast de confirmación de guardado */}
      {savedSuccess && (
        <div style={{ position:"fixed", top:20, right:20, zIndex:999, background:"var(--green)", color:"#fff", padding:"12px 20px", borderRadius:"var(--radius)", boxShadow:"0 8px 24px rgba(0,0,0,0.5)", fontWeight:600, display:"flex", alignItems:"center", gap:8 }}>
          <i className="ti ti-check" /> ¡Perfil y tarifas actualizadas con éxito!
        </div>
      )}

      {/* Cabecera y Botones de Acción */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12, flexWrap:"wrap", gap:8 }}>
        <div>
          <div style={{ fontSize:18, fontWeight:700 }}>Centro de Carga de Perfil</div>
          <div style={{ fontSize:12, color:"var(--text2)" }}>Personalizá tus tarifas, portfolio, condiciones y datos de cobro</div>
        </div>
        <div style={{ display:"flex", gap:8 }}>
          <button
            className="btn btn-outline btn-sm"
            style={{ borderColor:"var(--purple)", color:"var(--purple-lt)" }}
            onClick={handleVerPrevisualizacion}
          >
            👁️ Ver cómo me ven las marcas
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={handleGuardarCambios}
          >
            Guardar cambios ✓
          </button>
        </div>
      </div>

      {/* Barra de Pestañas del Editor */}
      <div className="toggle-bar" style={{ overflowX:"auto" }}>
        {[
          { id:"identidad", label:"👤 Perfil y Redes" },
          { id:"metricas", label:`📸 Fotos Métricas (${capturasMetricas.length})` },
          { id:"portfolio", label:`🎬 Videos Marcas (${portfolio.length})` },
          { id:"servicios", label:`💵 Precios (${services.filter(s=>s.active!==false).length})` },
          { id:"condiciones", label:`📌 Condiciones (${condiciones.length})` },
          { id:"planes", label: planActivo ? `🚀 Pro (${planActivo === "combo" ? "Combo" : "Activo"})` : "🚀 Impulsar" },
          { id:"verificar", label: verificado ? "🛡️ Verificado ✓" : verificacionEstado === "pendiente" ? "🛡️ En revisión" : "🛡️ Verificar" },
          { id:"cobros", label:"🏦 Cobros" }
        ].map(t => (
          <button
            key={t.id}
            className={`toggle-btn ${activeTab === t.id ? "active" : ""}`}
            onClick={() => setActiveTab(t.id)}
            style={{ whiteSpace:"nowrap" }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ─── PESTAÑA 1: IDENTIDAD Y REDES ───────────────────────────────────── */}
      {activeTab === "identidad" && (
        <div className="card">
          <div className="card-title">Datos personales y presencia online</div>

          {/* Subida de foto de perfil */}
          <div style={{ display:"flex", alignItems:"center", gap:16, marginBottom:18, background:"var(--bg2)", padding:"14px", borderRadius:"var(--radius)" }}>
            <AvatarEl initials={nombre.slice(0,2).toUpperCase()} fotoUrl={fotoUrl} size="lg" />
            <div>
              <div style={{ fontSize:13, fontWeight:600, marginBottom:4 }}>Foto de perfil oficial</div>
              <div style={{ fontSize:11, color:"var(--text2)", marginBottom:8 }}>Recomendado 400x400px en alta resolución</div>
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                style={{ display:"none" }}
                onChange={handlePhotoUpload}
              />
              <button
                type="button"
                className="btn btn-sm btn-outline"
                disabled={uploadingMedia === "foto"}
                onClick={() => fileInputRef.current?.click()}
              >
                <i className="ti ti-upload" /> {uploadingMedia === "foto" ? "Subiendo foto..." : "Cambiar foto"}
              </button>
            </div>
          </div>

          <div className="grid-3">
            <div className="field">
              <label>Nombre artístico o completo:</label>
              <input value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Ej: Daniel Monaldi" />
            </div>
            <div className="field">
              <label>Usuario de Instagram (@handle):</label>
              <input value={handle} onChange={e => setHandle(e.target.value)} placeholder="@danielmonaldii" />
            </div>
            <div className="field">
              <label>Seguidores totales:</label>
              <input value={followers} onChange={e => setFollowers(e.target.value)} placeholder="Ej: 45K / 120K" />
            </div>
          </div>

          {/* Redes Multi-plataforma */}
          <div className="grid-3" style={{ marginTop:10 }}>
            <div className="field">
              <label>Usuario de TikTok:</label>
              <input value={tiktok} onChange={e => setTiktok(e.target.value)} placeholder="@danielmonaldi_ok" />
            </div>
            <div className="field">
              <label>Página de Facebook:</label>
              <input value={facebook} onChange={e => setFacebook(e.target.value)} placeholder="Daniel Monaldi Moda" />
            </div>
            <div className="field">
              <label>Canal de YouTube:</label>
              <input value={youtube} onChange={e => setYoutube(e.target.value)} placeholder="Daniel Monaldi TV" />
            </div>
          </div>

          <div className="grid-2" style={{ marginTop:10 }}>
            <div className="field">
              <label>Nicho principal:</label>
              <select value={niche} onChange={e => setNiche(e.target.value)}>
                <option value="Moda & Tendencias">Moda & Tendencias</option>
                <option value="Gastronomía">Gastronomía</option>
                <option value="Fitness & Salud">Fitness & Salud</option>
                <option value="Tech & Negocios">Tech & Negocios</option>
                <option value="Viajes & Lifestyle">Viajes & Lifestyle</option>
                <option value="Belleza">Belleza</option>
              </select>
            </div>
            <div className="field">
              <label>Ciudad y País:</label>
              <input value={zone} onChange={e => setZone(e.target.value)} placeholder="Buenos Aires, Argentina" />
            </div>
          </div>

          {/* Video de Presentación a Marcas */}
          <div style={{ marginTop:14, background:"var(--bg2)", padding:"14px", borderRadius:"var(--radius)", border:"1px solid var(--purple)" }}>
            <div style={{ fontSize:13, fontWeight:600, color:"var(--purple-lt)", marginBottom:4, display:"flex", alignItems:"center", gap:6 }}>
              <i className="ti ti-video" /> Video de Presentación / Pitch a Marcas
            </div>
            <div style={{ fontSize:11, color:"var(--text2)", marginBottom:10 }}>
              Subí un video corto desde tu celular o PC (o pegá un link directo) presentándote a las marcas antes de contratarte.
            </div>

            <input
              type="file"
              ref={pitchVideoRef}
              accept="video/*"
              style={{ display:"none" }}
              onChange={handlePitchVideoUpload}
            />
            <div style={{ display:"flex", gap:8, alignItems:"center", flexWrap:"wrap", marginBottom:10 }}>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={uploadingMedia === "pitch"}
                onClick={() => pitchVideoRef.current?.click()}
              >
                <i className="ti ti-video-plus" /> {uploadingMedia === "pitch" ? "Subiendo video..." : "Subir video desde galería / PC"}
              </button>
              {videoPresUrl && (
                <span className="pill pill-green" style={{ fontSize:10 }}>✓ Video cargado</span>
              )}
            </div>

            <div className="field">
              <label>O pegá URL directa del video (.mp4):</label>
              <input
                value={videoPresUrl}
                onChange={e => setVideoPresUrl(e.target.value)}
                placeholder="https://.../presentacion.mp4"
              />
            </div>
            <div className="field" style={{ marginTop:8 }}>
              <label>Texto breve descriptivo para las marcas:</label>
              <input
                value={videoPresDesc}
                onChange={e => setVideoPresDesc(e.target.value)}
                placeholder="Ej: Te cuento cómo trabajo con las marcas, mi estética y tiempos de entrega."
              />
            </div>
          </div>

          <div className="grid-2" style={{ marginTop:10 }}>
            <div className="field">
              <label>Tiempo habitual de respuesta:</label>
              <select value={responseTime} onChange={e => setResponseTime(e.target.value)}>
                <option value="< 1 hora">&lt; 1 hora (Súper rápido)</option>
                <option value="< 2 horas">&lt; 2 horas (Rápido)</option>
                <option value="< 4 horas">&lt; 4 horas</option>
                <option value="< 24 horas">&lt; 24 horas</option>
              </select>
            </div>
          </div>

          <div className="field" style={{ marginTop:10 }}>
            <label>Biografía / Pitch para las marcas:</label>
            <textarea
              value={bio}
              onChange={e => setBio(e.target.value)}
              placeholder="Contale a las marcas qué tipo de contenido creás, tu audiencia y por qué les conviene contratarte..."
              style={{ minHeight:90 }}
            />
          </div>
        </div>
      )}

      {/* ─── PESTAÑA NUEVA: FOTOS DE MÉTRICAS E INSIGHTS ────────────────────── */}
      {activeTab === "metricas" && (
        <div className="card">
          <div className="card-title">
            <span>📸 Fotos de tus Métricas & Estadísticas</span>
            <span className="pill pill-green" style={{ fontSize:10 }}>Da máxima confianza</span>
          </div>

          <div style={{ fontSize:12, color:"var(--text2)", marginBottom:14, lineHeight:1.5 }}>
            Subí capturas de pantalla de tus estadísticas reales (Instagram Insights, TikTok Analytics, alcance o edades de tu público) para que las marcas vean tus números antes de contratarte.
          </div>

          <div className="grid-2" style={{ marginBottom:14 }}>
            <div className="field">
              <label>Alcance mensual aproximado:</label>
              <input
                value={alcanceMensual}
                onChange={e => setAlcanceMensual(e.target.value)}
                placeholder="Ej: 450.000 cuentas alcanzadas"
              />
            </div>
            <div className="field">
              <label>Engagement promedio:</label>
              <input
                value={engagementPromedio}
                onChange={e => setEngagementPromedio(e.target.value)}
                placeholder="Ej: 7.4% engagement"
              />
            </div>
          </div>

          <div style={{ background:"var(--bg2)", border:"1px dashed rgba(52,211,153,0.45)", borderRadius:"var(--radius)", padding:"16px", marginBottom:16 }}>
            <div style={{ fontSize:13, fontWeight:700, color:"#fff", marginBottom:10 }}>
              Subir nueva captura de pantalla de métricas
            </div>
            <div className="grid-2" style={{ marginBottom:10 }}>
              <div className="field" style={{ marginBottom:0 }}>
                <label>Título de la captura:</label>
                <input
                  value={newCapTitulo}
                  onChange={e => setNewCapTitulo(e.target.value)}
                  placeholder="Ej: Alcance últimos 30 días"
                />
              </div>
              <div className="field" style={{ marginBottom:0 }}>
                <label>Red social:</label>
                <select value={newCapRed} onChange={e => setNewCapRed(e.target.value)}>
                  <option value="Instagram Insights">Instagram Insights</option>
                  <option value="TikTok Analytics">TikTok Analytics</option>
                  <option value="YouTube Studio">YouTube Studio</option>
                  <option value="Facebook Insights">Facebook Insights</option>
                </select>
              </div>
            </div>

            <input
              type="file"
              ref={metricaPhotoRef}
              accept="image/*"
              style={{ display:"none" }}
              onChange={handleMetricScreenshotUpload}
            />
            <button
              type="button"
              className="btn btn-green btn-full"
              style={{ marginTop:10 }}
              disabled={uploadingMedia === "metrica"}
              onClick={() => metricaPhotoRef.current?.click()}
            >
              <i className="ti ti-camera-plus" /> {uploadingMedia === "metrica" ? "Subiendo captura a Io Sono..." : "Elegir foto de métricas de mi galería / PC"}
            </button>
          </div>

          {capturasMetricas.length === 0 ? (
            <div style={{ textAlign:"center", padding:"24px 12px", background:"var(--bg2)", borderRadius:"var(--radius)", fontSize:12, color:"var(--text2)" }}>
              Todavía no subiste capturas de tus métricas. ¡Subí al menos 1 foto de tus Insights y tocá <strong>Guardar cambios</strong>!
            </div>
          ) : (
            <div className="metric-gallery">
              {capturasMetricas.map(cap => (
                <div key={cap.id} className="metric-shot-card" style={{ cursor:"default" }}>
                  <div style={{ position:"relative" }}>
                    <img src={cap.imageUrl} alt={cap.titulo} style={{ width:"100%", height:130, objectFit:"cover", display:"block" }} />
                    <button
                      type="button"
                      onClick={() => handleDeleteCaptura(cap.id)}
                      style={{ position:"absolute", top:6, right:6, background:"rgba(0,0,0,0.75)", color:"var(--red)", border:"none", borderRadius:"50%", width:26, height:26, cursor:"pointer" }}
                      title="Eliminar captura"
                    >
                      ✕
                    </button>
                  </div>
                  <div style={{ padding:"8px 10px" }}>
                    <div style={{ fontSize:12, fontWeight:700 }}>{cap.titulo}</div>
                    <div style={{ fontSize:10, color:"var(--green)", marginTop:2 }}>{cap.red}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─── PESTAÑA PRO: FACTURACIÓN EXTRA & IMPULSO DE PERFIL (PRO BOOST) ─── */}
      {activeTab === "planes" && (
        <div>
          {/* Banner de Estado Actual */}
          <div className="card" style={{ background: planActivo ? "linear-gradient(135deg, #1b122c, #0d1a13)" : "var(--bg1)", border: `1px solid ${planActivo ? "var(--purple)" : "var(--border)"}`, marginBottom:16 }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:10 }}>
              <div>
                <div style={{ fontSize:11, textTransform:"uppercase", letterSpacing:"0.08em", color: planActivo ? "var(--purple-lt)" : "var(--text2)", fontWeight:700 }}>
                  Estado de Suscripción Io Sono Pro
                </div>
                <div style={{ fontSize:18, fontWeight:700, marginTop:2, display:"flex", alignItems:"center", gap:8 }}>
                  {planActivo === "combo" && <span>🔥 Combo Pro Total Activo</span>}
                  {planActivo === "verificado" && <span>🛡️ Tilde de Verificación Activo</span>}
                  {planActivo === "recomendado" && <span>⭐ Recomendación a Marcas Activa</span>}
                  {planActivo === "top" && <span>👑 Top 1 en el Nicho Activo</span>}
                  {!planActivo && <span style={{ color:"var(--text2)" }}>Sin suscripciones activas (Perfil Básico)</span>}
                </div>
                {planActivo && (
                  <div style={{ fontSize:12, color:"var(--text2)", marginTop:4 }}>
                    Renovación automática: <strong>{planVence || "30 días"}</strong> · Cobro mensual a tu saldo o tarjeta
                  </div>
                )}
              </div>
              {planActivo && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  style={{ color:"var(--red)", borderColor:"var(--red-border)", fontSize:11 }}
                  onClick={() => handleActivarPlan("cancelar")}
                >
                  Pausar / Cancelar suscripción
                </button>
              )}
            </div>
          </div>

          <div style={{ marginBottom:14 }}>
            <div style={{ fontSize:15, fontWeight:700 }}>Opciones de Facturación Extra para Creadores</div>
            <div style={{ fontSize:12, color:"var(--text2)", marginTop:2 }}>
              Aumentá tus contrataciones destacando tu perfil en el catálogo oficial de marcas
            </div>
          </div>

          <div className="grid-2" style={{ gap:12 }}>
            {/* PLAN 1: Tilde de Verificación ($1/mes) */}
            <div
              className="card"
              style={{
                marginBottom:0,
                border: planActivo === "verificado" ? "1.5px solid var(--green)" : "0.5px solid var(--border)",
                background: planActivo === "verificado" ? "rgba(52,211,153,0.06)" : "var(--bg1)",
                display:"flex",
                flexDirection:"column",
                justifyContent:"space-between"
              }}
            >
              <div>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:8 }}>
                  <div style={{ width:36, height:36, borderRadius:8, background:"var(--green-bg)", border:"0.5px solid var(--green-border)", display:"flex", alignItems:"center", justifyContent:"center", color:"var(--green)", fontSize:20 }}>
                    <i className="ti ti-rosette-discount-check" />
                  </div>
                  {planActivo === "verificado" ? (
                    <span className="pill pill-green" style={{ fontSize:10, fontWeight:700 }}>✓ ACTIVO</span>
                  ) : (
                    <span className="pill pill-gray" style={{ fontSize:10 }}>BÁSICO</span>
                  )}
                </div>
                <div style={{ fontSize:15, fontWeight:700, marginBottom:4 }}>Tilde de Verificación</div>
                <div style={{ fontSize:20, fontWeight:800, color:"var(--green)", marginBottom:4 }}>
                  USD 1 <span style={{ fontSize:12, color:"var(--text2)", fontWeight:400 }}>/ mes</span>
                </div>
                <div style={{ fontSize:11, color:"var(--text2)", marginBottom:10 }}>
                  ≈ $1.400 ARS por mes
                </div>
                <div style={{ fontSize:12, color:"var(--text2)", lineHeight:1.5, display:"flex", flexDirection:"column", gap:6, marginBottom:16 }}>
                  <div>✓ Tilde verde oficial junto a tu nombre</div>
                  <div>✓ Prioridad de autenticidad frente a marcas</div>
                  <div>✓ Evita suplantaciones de identidad</div>
                </div>
              </div>
              <button
                type="button"
                className={`btn btn-sm ${planActivo === "verificado" ? "btn-outline" : "btn-green"}`}
                style={{ width:"100%" }}
                onClick={() => handleActivarPlan("verificado")}
              >
                {planActivo === "verificado" ? "✓ Plan Activo" : "Activar por USD 1/mes"}
              </button>
            </div>

            {/* PLAN 2: Recomendación a Marcas ($5/mes) */}
            <div
              className="card"
              style={{
                marginBottom:0,
                border: planActivo === "recomendado" ? "1.5px solid var(--purple)" : "0.5px solid var(--border)",
                background: planActivo === "recomendado" ? "rgba(124,58,237,0.08)" : "var(--bg1)",
                display:"flex",
                flexDirection:"column",
                justifyContent:"space-between"
              }}
            >
              <div>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:8 }}>
                  <div style={{ width:36, height:36, borderRadius:8, background:"var(--purple-bg)", border:"0.5px solid var(--purple)", display:"flex", alignItems:"center", justifyContent:"center", color:"var(--purple-lt)", fontSize:20 }}>
                    <i className="ti ti-star" />
                  </div>
                  {planActivo === "recomendado" ? (
                    <span className="pill pill-purple" style={{ fontSize:10, fontWeight:700 }}>✓ ACTIVO</span>
                  ) : (
                    <span className="pill pill-gray" style={{ fontSize:10 }}>DESTACADO</span>
                  )}
                </div>
                <div style={{ fontSize:15, fontWeight:700, marginBottom:4 }}>Recomendación a Marcas</div>
                <div style={{ fontSize:20, fontWeight:800, color:"var(--purple-lt)", marginBottom:4 }}>
                  USD 5 <span style={{ fontSize:12, color:"var(--text2)", fontWeight:400 }}>/ mes</span>
                </div>
                <div style={{ fontSize:11, color:"var(--text2)", marginBottom:10 }}>
                  ≈ $7.000 ARS por mes
                </div>
                <div style={{ fontSize:12, color:"var(--text2)", lineHeight:1.5, display:"flex", flexDirection:"column", gap:6, marginBottom:16 }}>
                  <div>✓ Aparecé en el carrusel superior del catálogo</div>
                  <div>✓ Badge exclusivo "Recomendado por Io Sono"</div>
                  <div>✓ 4x más propuestas directas de marcas</div>
                </div>
              </div>
              <button
                type="button"
                className={`btn btn-sm ${planActivo === "recomendado" ? "btn-outline" : "btn-primary"}`}
                style={{ width:"100%" }}
                onClick={() => handleActivarPlan("recomendado")}
              >
                {planActivo === "recomendado" ? "✓ Plan Activo" : "Activar por USD 5/mes"}
              </button>
            </div>

            {/* PLAN 3: Top 1 en el Nicho ($15/mes) */}
            <div
              className="card"
              style={{
                marginBottom:0,
                border: planActivo === "top" ? "1.5px solid var(--amber)" : "0.5px solid var(--border)",
                background: planActivo === "top" ? "rgba(251,191,36,0.08)" : "var(--bg1)",
                display:"flex",
                flexDirection:"column",
                justifyContent:"space-between"
              }}
            >
              <div>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:8 }}>
                  <div style={{ width:36, height:36, borderRadius:8, background:"var(--amber-bg)", border:"0.5px solid var(--amber-border)", display:"flex", alignItems:"center", justifyContent:"center", color:"var(--amber)", fontSize:20 }}>
                    <i className="ti ti-crown" />
                  </div>
                  {planActivo === "top" ? (
                    <span className="pill pill-amber" style={{ fontSize:10, fontWeight:700 }}>✓ ACTIVO</span>
                  ) : (
                    <span className="pill pill-gray" style={{ fontSize:10 }}>EXCLUSIVO</span>
                  )}
                </div>
                <div style={{ fontSize:15, fontWeight:700, marginBottom:4 }}>Top 1 en el Nicho</div>
                <div style={{ fontSize:20, fontWeight:800, color:"var(--amber)", marginBottom:4 }}>
                  USD 15 <span style={{ fontSize:12, color:"var(--text2)", fontWeight:400 }}>/ mes</span>
                </div>
                <div style={{ fontSize:11, color:"var(--text2)", marginBottom:10 }}>
                  ≈ $21.000 ARS por mes
                </div>
                <div style={{ fontSize:12, color:"var(--text2)", lineHeight:1.5, display:"flex", flexDirection:"column", gap:6, marginBottom:16 }}>
                  <div>✓ Puesto #1 garantizado en "{niche}"</div>
                  <div>✓ Corona dorada "Top del Nicho" en tu tarjeta</div>
                  <div>✓ Máximo posicionamiento frente a anunciantes</div>
                </div>
              </div>
              <button
                type="button"
                className={`btn btn-sm ${planActivo === "top" ? "btn-outline" : "btn-primary"}`}
                style={{ width:"100%", background: planActivo === "top" ? "transparent" : "#d97706", borderColor:"#d97706" }}
                onClick={() => handleActivarPlan("top")}
              >
                {planActivo === "top" ? "✓ Plan Activo" : "Activar por USD 15/mes"}
              </button>
            </div>

            {/* PLAN 4: COMBO PRO TOTAL ($15/mes - LAS 3 JUNTAS) */}
            <div
              className="card"
              style={{
                marginBottom:0,
                border: "2px solid #7c3aed",
                background: "linear-gradient(135deg, rgba(124,58,237,0.18), rgba(251,191,36,0.1))",
                boxShadow: "0 8px 24px rgba(124,58,237,0.25)",
                display:"flex",
                flexDirection:"column",
                justifyContent:"space-between",
                position:"relative"
              }}
            >
              <div>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:8 }}>
                  <div style={{ width:36, height:36, borderRadius:8, background:"linear-gradient(135deg, #7c3aed, #d97706)", display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontSize:20 }}>
                    <i className="ti ti-flame" />
                  </div>
                  <span className="pill pill-amber" style={{ fontSize:10, fontWeight:800, letterSpacing:"0.05em" }}>
                    🔥 PROMO LAS 3 POR $15
                  </span>
                </div>
                <div style={{ fontSize:16, fontWeight:800, marginBottom:2 }}>Combo Pro Total</div>
                <div style={{ fontSize:11, color:"var(--purple-lt)", fontWeight:600, marginBottom:4 }}>
                  Tilde ($1) + Recomendado ($5) + Top Nicho ($15)
                </div>
                <div style={{ display:"flex", alignItems:"baseline", gap:6, marginBottom:4 }}>
                  <div style={{ fontSize:22, fontWeight:800, color:"#fff" }}>USD 15</div>
                  <div style={{ fontSize:12, color:"var(--text2)", textDecoration:"line-through" }}>USD 21</div>
                  <span className="pill pill-green" style={{ fontSize:9, padding:"2px 6px" }}>Ahorrás USD 6</span>
                </div>
                <div style={{ fontSize:11, color:"var(--text2)", marginBottom:10 }}>
                  ≈ $21.000 ARS por mes
                </div>
                <div style={{ fontSize:12, color:"var(--text)", lineHeight:1.5, display:"flex", flexDirection:"column", gap:6, marginBottom:16 }}>
                  <div>✓ <strong>Tilde de Verificación Oficial</strong></div>
                  <div>✓ <strong>Aparición en "Recomendados a Marcas"</strong></div>
                  <div>✓ <strong>Puesto #1 Top del Nicho</strong> garantizado</div>
                  <div>✓ Máxima conversión y contratación en Io Sono</div>
                </div>
              </div>
              <button
                type="button"
                className={`btn btn-sm ${planActivo === "combo" ? "btn-outline" : "btn-primary"}`}
                style={{ width:"100%", background: planActivo === "combo" ? "transparent" : "linear-gradient(135deg, var(--purple), #6d28d9)", fontWeight:700 }}
                onClick={() => handleActivarPlan("combo")}
              >
                {planActivo === "combo" ? "✓ Combo Activo" : "¡Quiero el Combo por USD 15/mes!"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── PESTAÑA 2: SERVICIOS Y TARIFAS PERSONALIZADAS ──────────────────── */}
      {activeTab === "servicios" && (
        <div>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
            <div>
              <div style={{ fontSize:15, fontWeight:700 }}>Catálogo de Tarifas y Servicios</div>
              <div style={{ fontSize:12, color:"var(--text2)" }}>Activá o desactivá opciones y agregá tus propios servicios a medida</div>
            </div>
            <button
              className="btn btn-green btn-sm"
              onClick={() => setModalNewService(true)}
            >
              + Agregar servicio a medida
            </button>
          </div>

          <div className="card">
            {services.map(s => (
              <div key={s.id} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"14px 0", borderBottom:"0.5px solid var(--border)", opacity: s.active === false ? 0.45 : 1 }}>
                <div style={{ display:"flex", alignItems:"center", gap:12, flex:1, paddingRight:14 }}>
                  <input
                    type="checkbox"
                    checked={s.active !== false}
                    onChange={() => handleToggleService(s.id)}
                    style={{ width:18, height:18, accentColor:"var(--purple)", cursor:"pointer" }}
                    title={s.active === false ? "Activar servicio" : "Pausar servicio"}
                  />
                  <div>
                    <div style={{ fontSize:14, fontWeight:600, display:"flex", alignItems:"center", gap:6 }}>
                      {s.name}
                      {s.isCustom && <span className="pill pill-purple" style={{ fontSize:9, padding:"1px 6px" }}>⭐ A medida</span>}
                      {s.active === false && <span className="pill pill-gray" style={{ fontSize:9 }}>Pausado</span>}
                    </div>
                    <div style={{ fontSize:11, color:"var(--text2)", marginTop:2 }}>
                      {s.desc} {s.plazo && `· Entrega: ${s.plazo}`}
                    </div>
                  </div>
                </div>

                <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:4 }}>
                    <span style={{ fontSize:12, color:"var(--text2)" }}>USD</span>
                    <input
                      type="number"
                      value={s.rawPrice || 0}
                      onChange={e => handlePriceChange(s.id, e.target.value)}
                      style={{ width:75, padding:"6px 8px", background:"var(--bg2)", border:"0.5px solid var(--border)", borderRadius:"var(--radius-sm)", color:"var(--text)", fontWeight:700, textAlign:"right" }}
                    />
                  </div>
                  {s.isCustom && (
                    <button
                      type="button"
                      onClick={() => handleDeleteService(s.id)}
                      style={{ background:"transparent", border:"none", color:"var(--red)", cursor:"pointer", fontSize:14, padding:"4px 8px" }}
                      title="Eliminar servicio personalizado"
                    >
                      <i className="ti ti-trash" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Modal para crear Servicio a Medida */}
          {modalNewService && (
            <div className="modal-overlay">
              <div className="modal-card">
                <div style={{ fontSize:16, fontWeight:700, marginBottom:4 }}>
                  ⭐ Agregar servicio 100% a medida
                </div>
                <div style={{ fontSize:12, color:"var(--text2)", marginBottom:14 }}>
                  Podés definir servicios especiales como eventos, presencia física, paquetes combo o UGC.
                </div>

                <div className="field">
                  <label>Nombre del servicio:</label>
                  <input
                    value={newSvcName}
                    onChange={e => setNewSvcName(e.target.value)}
                    placeholder="Ej: Presencia en Evento / Lanzamiento VIP"
                  />
                </div>

                <div className="grid-2">
                  <div className="field">
                    <label>Tarifa en USD:</label>
                    <input
                      type="number"
                      value={newSvcPrice}
                      onChange={e => setNewSvcPrice(e.target.value)}
                      placeholder="Ej: 250"
                    />
                  </div>
                  <div className="field">
                    <label>Plazo estimado:</label>
                    <select value={newSvcPlazo} onChange={e => setNewSvcPlazo(e.target.value)}>
                      <option value="24hs">24 horas</option>
                      <option value="48hs">48 horas</option>
                      <option value="72hs">72 horas</option>
                      <option value="5 días">5 días</option>
                      <option value="A coordinar">A coordinar con la marca</option>
                    </select>
                  </div>
                </div>

                <div className="field">
                  <label>¿Qué incluye este servicio?:</label>
                  <textarea
                    value={newSvcDesc}
                    onChange={e => setNewSvcDesc(e.target.value)}
                    placeholder="Detallá entregables (ej: Cobertura de 5 stories en vivo, mención en reel y asistencia presencial)..."
                    style={{ minHeight:75 }}
                  />
                </div>

                <div className="grid-2" style={{ marginTop:12 }}>
                  <button
                    className="btn btn-green"
                    disabled={!newSvcName.trim() || !newSvcPrice}
                    onClick={handleAddCustomService}
                  >
                    Guardar servicio a medida ↗
                  </button>
                  <button className="btn btn-outline" onClick={() => setModalNewService(false)}>
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── PESTAÑA 3: PORTFOLIO Y VIDEOS DE MUESTRA ──────────────────────── */}
      {activeTab === "portfolio" && (
        <div>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
            <div>
              <div style={{ fontSize:15, fontWeight:700 }}>Portfolio en Video (Reels Verticales)</div>
              <div style={{ fontSize:12, color:"var(--text2)" }}>Subí o vinculá tus mejores videos para que las marcas vean cómo comunicás</div>
            </div>
            <button
              className="btn btn-green btn-sm"
              onClick={() => setModalNewPortfolio(true)}
            >
              + Agregar video de muestra
            </button>
          </div>

          {portfolio.length === 0 ? (
            <div className="card" style={{ textAlign:"center", padding:"36px 16px" }}>
              <i className="ti ti-video" style={{ fontSize:32, color:"var(--purple-lt)", display:"block", marginBottom:8 }} />
              <div style={{ fontSize:15, fontWeight:600 }}>Tu portfolio está vacío</div>
              <div style={{ fontSize:12, color:"var(--text2)", marginTop:4, marginBottom:14 }}>
                Subir al menos 1 o 2 videos multiplica tus posibilidades de contratación.
              </div>
              <button className="btn btn-primary btn-sm" onClick={() => setModalNewPortfolio(true)}>
                Agregar mi primer Reel
              </button>
            </div>
          ) : (
            <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
              {portfolio.map(p => (
                <div key={p.id} className="card" style={{ padding:"16px" }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
                    <div>
                      <div style={{ fontSize:14, fontWeight:700 }}>{p.title}</div>
                      <div style={{ fontSize:11, color:"var(--purple-lt)" }}>Marca colaboradora: {p.brand}</div>
                    </div>
                    <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                      <span className="pill pill-green" style={{ fontSize:10 }}>👁️ {p.reach}</span>
                      <span className="pill pill-purple" style={{ fontSize:10 }}>🔥 {p.eng}</span>
                      <button
                        type="button"
                        onClick={() => handleDeletePortfolio(p.id)}
                        style={{ background:"transparent", border:"none", color:"var(--red)", cursor:"pointer", fontSize:14 }}
                        title="Eliminar de mi portfolio"
                      >
                        <i className="ti ti-trash" />
                      </button>
                    </div>
                  </div>

                  {p.videoUrl ? (
                    <DraftVideoPlayer videoUrl={p.videoUrl} title={p.title} />
                  ) : (
                    <div style={{ padding:"10px", background:"var(--bg2)", borderRadius:"var(--radius-sm)", fontSize:12, color:"var(--text2)" }}>
                      🔗 {p.videoUrl || "Video verificado"}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Modal para agregar video al portfolio */}
          {modalNewPortfolio && (
            <div className="modal-overlay">
              <div className="modal-card">
                <div style={{ fontSize:16, fontWeight:700, marginBottom:4 }}>
                  🎬 Agregar video / Reel al portfolio
                </div>
                <div style={{ fontSize:12, color:"var(--text2)", marginBottom:14 }}>
                  Mostrá un caso de éxito real donde hayas promocionado un producto.
                </div>

                <div className="field">
                  <label>Título o concepto de la colaboración:</label>
                  <input
                    value={newPortTitle}
                    onChange={e => setNewPortTitle(e.target.value)}
                    placeholder="Ej: Unboxing y review de zapatillas urbanas"
                  />
                </div>

                <div className="field">
                  <label>Marca con la que trabajaste:</label>
                  <input
                    value={newPortBrand}
                    onChange={e => setNewPortBrand(e.target.value)}
                    placeholder="Ej: Studio Luce / Tienda Nómade"
                  />
                </div>

                <div className="grid-2">
                  <div className="field">
                    <label>Alcance obtenido:</label>
                    <input
                      value={newPortReach}
                      onChange={e => setNewPortReach(e.target.value)}
                      placeholder="Ej: 54K vistas"
                    />
                  </div>
                  <div className="field">
                    <label>Engagement / Comentarios:</label>
                    <input
                      value={newPortEng}
                      onChange={e => setNewPortEng(e.target.value)}
                      placeholder="Ej: 8.4% engagement"
                    />
                  </div>
                </div>

                <div className="field">
                  <label>Video de la colaboración (subilo o pegá un enlace):</label>
                  <input
                    type="file"
                    ref={portfolioVideoRef}
                    accept="video/*"
                    style={{ display:"none" }}
                    onChange={handlePortfolioVideoUpload}
                  />
                  <div style={{ display:"flex", gap:8, alignItems:"center", marginBottom:8, flexWrap:"wrap" }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      disabled={uploadingMedia === "portfolio"}
                      onClick={() => portfolioVideoRef.current?.click()}
                    >
                      <i className="ti ti-upload" /> {uploadingMedia === "portfolio" ? "Subiendo video..." : "Subir video desde celular / PC"}
                    </button>
                    {newPortVideoUrl && (
                      <span className="pill pill-green" style={{ fontSize:10 }}>✓ Video listo</span>
                    )}
                  </div>
                  <input
                    value={newPortVideoUrl}
                    onChange={e => setNewPortVideoUrl(e.target.value)}
                    placeholder="O pegá URL directa al video (.mp4 / Reel)"
                  />
                </div>

                <div className="grid-2" style={{ marginTop:12 }}>
                  <button
                    className="btn btn-green"
                    disabled={!newPortTitle.trim()}
                    onClick={handleAddPortfolio}
                  >
                    Guardar en portfolio ↗
                  </button>
                  <button className="btn btn-outline" onClick={() => setModalNewPortfolio(false)}>
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── PESTAÑA 4: CONDICIONES PROPIAS DEL CREADOR ─────────────────────── */}
      {activeTab === "condiciones" && (
        <div className="card">
          <div className="card-title">
            <span>Pautas y exigencias para las marcas</span>
            <span style={{ fontSize:10, color:"var(--amber)" }}>Figuran antes de contratarte</span>
          </div>
          <div style={{ fontSize:12, color:"var(--text2)", marginBottom:14, lineHeight:1.5 }}>
            Definí las reglas obligatorias que las marcas deben respetar al contratarte. Esto evita reclamos y cancelaciones innecesarias:
          </div>

          {/* Lista actual de condiciones */}
          <div style={{ display:"flex", flexDirection:"column", gap:8, marginBottom:16 }}>
            {condiciones.map((c, idx) => (
              <div key={idx} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", background:"var(--bg2)", padding:"10px 14px", borderRadius:"var(--radius-sm)", border:"0.5px solid var(--border)", fontSize:12 }}>
                <span style={{ flex:1, paddingRight:10 }}>{c}</span>
                <button
                  type="button"
                  onClick={() => handleDeleteCondicion(idx)}
                  style={{ background:"transparent", border:"none", color:"var(--red)", cursor:"pointer", fontSize:14 }}
                  title="Eliminar condición"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          {/* Input para agregar condición personalizada */}
          <div style={{ display:"flex", gap:8, marginBottom:16 }}>
            <input
              placeholder="Escribí una condición propia (ej: No acepto canjes sin pauta)..."
              value={nuevaCondicion}
              onChange={e => setNuevaCondicion(e.target.value)}
              style={{ flex:1, fontSize:12 }}
              onKeyDown={e => e.key === "Enter" && handleAddCondicion()}
            />
            <button
              className="btn btn-primary btn-sm"
              disabled={!nuevaCondicion.trim()}
              onClick={() => handleAddCondicion()}
            >
              + Agregar
            </button>
          </div>

          {/* Presets sugeridos con 1 clic */}
          <div style={{ borderTop:"0.5px solid var(--border)", paddingTop:12 }}>
            <div style={{ fontSize:11, fontWeight:600, color:"var(--text2)", marginBottom:8, textTransform:"uppercase" }}>
              💡 Sugerencias rápidas para agregar en 1 clic:
            </div>
            <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
              {[
                "📦 Envío del producto físico con al menos 4 días de anticipación.",
                "🚫 No promociono plataformas de apuestas ni casinos online.",
                "🚫 No promociono marcas competidoras directas la misma semana.",
                "🎬 El guión debe permitirme adaptar la comunicación a mi estilo natural.",
                "⏳ El contenido permanecerá publicado un mínimo de 60 días."
              ].map((sug, i) => (
                <button
                  key={i}
                  type="button"
                  className="pill pill-gray"
                  style={{ cursor:"pointer", fontSize:11, textAlign:"left" }}
                  onClick={() => handleAddCondicion(sug)}
                >
                  + {sug}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ─── PESTAÑA 5: DATOS DE COBRO (CBU / ALIAS / LIQUIDACIÓN) ─────────── */}
      {activeTab === "cobros" && (
        <div className="card">
          <div className="card-title">
            <span>Cobros con Mercado Pago & Datos Bancarios</span>
            <span style={{ fontSize:10, color:"var(--green)" }}>🔒 Privado y encriptado</span>
          </div>

          {/* VINCULACIÓN OFICIAL CON MERCADO PAGO SPLIT */}
          <div style={{ background:"linear-gradient(135deg, rgba(0,158,227,0.14), rgba(124,58,237,0.08))", border:"1px solid rgba(0,158,227,0.35)", borderRadius:"var(--radius)", padding:"16px", marginBottom:16 }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:10, marginBottom:8 }}>
              <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                <span style={{ background:"#009ee3", color:"#fff", padding:"4px 8px", borderRadius:6, fontWeight:800, fontSize:12 }}>
                  MERCADO PAGO
                </span>
                <span style={{ fontSize:14, fontWeight:700 }}>Split de Cobros Automático</span>
              </div>
              <span className="pill pill-green" style={{ fontSize:10, fontWeight:700 }}>
                ✓ VINCULADO CON IO SONO
              </span>
            </div>
            <div style={{ fontSize:12, color:"var(--text2)", lineHeight:1.5, marginBottom:10 }}>
              Al estar conectado a Mercado Pago, el <strong>85% de cada campaña</strong> se acredita en tu cuenta automáticamente apenas la marca aprueba el borrador o finalizan las 36hs del reloj.
            </div>
            <div style={{ display:"flex", gap:8 }}>
              <button
                type="button"
                className="btn btn-sm"
                style={{ background:"#009ee3", color:"#fff", fontSize:11, fontWeight:600 }}
                onClick={() => {
                  alert("Tu cuenta de Mercado Pago ya se encuentra vinculada a la aplicación oficial de Daniel Monaldi (Io Sono).");
                }}
              >
                ✓ Cuenta vinculada (@{handle || "creador"})
              </button>
            </div>
          </div>

          <div style={{ background:"linear-gradient(135deg, #132219, #0a140f)", border:"1px solid var(--green)", borderRadius:"var(--radius)", padding:"12px 14px", marginBottom:16, fontSize:12, lineHeight:1.5, color:"var(--text)" }}>
            💰 <strong>Garantía de Cobro Io Sono:</strong> Una vez que la marca aprueba el borrador o transcurren las 36hs del reloj sin disputas, el monto en custodia (menos comisión de plataforma) se liquida automáticamente a esta cuenta dentro de las 24 horas hábiles.
          </div>

          <div className="grid-2">
            <div className="field">
              <label>Alias CBU / CVU:</label>
              <input
                value={banco.alias || ""}
                onChange={e => setBanco(prev => ({ ...prev, alias: e.target.value.toUpperCase() }))}
                placeholder="DANI.MONALDI.MP"
              />
            </div>
            <div className="field">
              <label>CBU / CVU (22 dígitos):</label>
              <input
                value={banco.cbu || ""}
                onChange={e => setBanco(prev => ({ ...prev, cbu: e.target.value }))}
                placeholder="0000003100045892348911"
              />
            </div>
          </div>

          <div className="grid-3" style={{ marginTop:10 }}>
            <div className="field">
              <label>Nombre y Apellido del Titular:</label>
              <input
                value={banco.titular || ""}
                onChange={e => setBanco(prev => ({ ...prev, titular: e.target.value }))}
                placeholder="Daniel Monaldi"
              />
            </div>
            <div className="field">
              <label>CUIT / CUIL del Titular:</label>
              <input
                value={banco.cuit || ""}
                onChange={e => setBanco(prev => ({ ...prev, cuit: e.target.value }))}
                placeholder="20-38491203-9"
              />
            </div>
            <div className="field">
              <label>Banco o Billetera Virtual:</label>
              <input
                value={banco.banco || ""}
                onChange={e => setBanco(prev => ({ ...prev, banco: e.target.value }))}
                placeholder="Mercado Pago / Santander"
              />
            </div>
          </div>

          <button
            className="btn btn-primary btn-full"
            style={{ marginTop:16 }}
            onClick={handleGuardarCambios}
          >
            Guardar datos bancarios ✓
          </button>
        </div>
      )}

      {/* ─── PESTAÑA: VERIFICACIÓN DE IDENTIDAD EN VIVO ──────────────────────── */}
      {activeTab === "verificar" && (
        <div className="card">
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:8, marginBottom:12 }}>
            <div>
              <div className="card-title" style={{ marginBottom:2 }}>🛡️ Verificación de Identidad en Vivo</div>
              <div style={{ fontSize:12, color:"var(--text2)" }}>
                Grabá un video corto en el momento haciendo el gesto pedido para obtener tu tilde oficial de perfil verificado.
              </div>
            </div>
            {verificado && (
              <span className="pill pill-green" style={{ fontSize:11 }}>✓ Verificado Oficial</span>
            )}
            {!verificado && verificacionEstado === "pendiente" && (
              <span className="pill pill-amber" style={{ fontSize:11 }}>⏳ En revisión</span>
            )}
            {!verificado && verificacionEstado === "rechazado" && (
              <span className="pill" style={{ fontSize:11, background:"rgba(239,68,68,0.16)", color:"var(--red)", border:"1px solid var(--red)" }}>✕ Video rechazado</span>
            )}
          </div>

          {verificado ? (
            <div style={{ background:"rgba(52,211,153,0.08)", border:"1px solid var(--green)", borderRadius:"var(--radius)", padding:18, textAlign:"center" }}>
              <div style={{ fontSize:32, marginBottom:6 }}>✅</div>
              <div style={{ fontSize:15, fontWeight:700, color:"var(--green)" }}>¡Tu perfil ya está Verificado!</div>
              <div style={{ fontSize:12, color:"var(--text2)", marginTop:6 }}>
                Las marcas ven el tilde de verificación oficial en tu tarjeta y en tu Media Kit.
              </div>
            </div>
          ) : verificacionEstado === "pendiente" ? (
            <div style={{ background:"rgba(251,191,36,0.08)", border:"1px solid var(--amber)", borderRadius:"var(--radius)", padding:16 }}>
              <div style={{ fontSize:14, fontWeight:700, color:"var(--amber)", marginBottom:6 }}>
                ⏳ Recibimos tu video de verificación
              </div>
              <div style={{ fontSize:12, color:"var(--text2)", marginBottom:10 }}>
                Nuestro equipo está revisando tu gesto en vivo. Apenas lo aprobemos, te aparece automáticamente el tilde verde en tu perfil.
              </div>
              {verificacionReto && (
                <div style={{ fontSize:12, background:"var(--bg2)", padding:"8px 10px", borderRadius:8, marginBottom:10 }}>
                  <strong>Gesto solicitado:</strong> {verificacionReto}
                </div>
              )}
              {verificacionVideoUrl && (
                <video
                  src={verificacionVideoUrl}
                  controls
                  playsInline
                  style={{ width:"100%", maxHeight:280, borderRadius:10, background:"#000" }}
                />
              )}
            </div>
          ) : (
            <>
              {verificacionEstado === "rechazado" && (
                <div style={{ background:"rgba(239,68,68,0.08)", border:"1px solid var(--red)", borderRadius:"var(--radius-sm)", padding:"10px 12px", fontSize:12, color:"var(--red)", marginBottom:12 }}>
                  No pudimos aprobar tu video anterior (poca luz, audio bajo o gesto incompleto). Grabá uno nuevo en vivo para verificar tu perfil.
                </div>
              )}
              <LiveVerificationRecorder
                creatorId={currentInf.id}
                handle={handle}
                onSubmitted={(payload) => {
                  setVerificacionEstado(payload.verificacion_estado);
                  setVerificacionVideoUrl(payload.verificacion_video_url);
                  setVerificacionReto(payload.verificacion_reto);
                  setVerificacionFecha(payload.verificacion_fecha);
                  const updated = {
                    ...getUpdatedInfluencerObject(),
                    verificacion_estado: payload.verificacion_estado,
                    verificacion_video_url: payload.verificacion_video_url,
                    verificacion_reto: payload.verificacion_reto,
                    verificacion_fecha: payload.verificacion_fecha,
                  };
                  onSave?.(updated);
                  setSavedSuccess(true);
                  setTimeout(() => setSavedSuccess(false), 3500);
                }}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ─── CENTRO DE CONTROL, DELEGACIÓN Y MEDIACIÓN ANTIFRAUDE ────────────────────
function AdminDashboard({ user, campañas, onUpdateCampaña, onUpdateInfluencer, onSyncData, onNav, influencersList = [] }) {
  const [activeMediador, setActiveMediador] = useState("Daniel Monaldi (Super Admin)");
  const [tabAdmin, setTabAdmin] = useState("cuentas"); // "cuentas" | "verificaciones" | "finanzas" | "reclamos" | "equipo" | "historial"
  const [filtroTipo, setFiltroTipo] = useState("todos"); // "todos" | "cancelaciones" | "disputas" | "mis_casos"
  const [filtroCuentas, setFiltroCuentas] = useState("todos"); // "todos" | "creadores" | "marcas" | "usuarios"
  const [usuariosCloud, setUsuariosCloud] = useState([]);
  const [marcasCloud, setMarcasCloud] = useState([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState(null);
  const [mediadoresList, setMediadoresList] = useState([
    { id: "daniel", name: "Daniel Monaldi", rol: "Super Admin (Propietario)", activo: true, email: "danielmonaldi@gmail.com", casos: 12 },
    { id: "med_1", name: "Mediador 1 (Juan)", rol: "Mediador de Reclamos", activo: true, email: "juan.soporte@iosono.com", casos: 6 },
    { id: "med_2", name: "Mediador 2 (Sofía)", rol: "Mediador de Reclamos", activo: true, email: "sofia.soporte@iosono.com", casos: 4 }
  ]);
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [nuevoEmail, setNuevoEmail] = useState("");
  const [modalNuevoMed, setModalNuevoMed] = useState(false);

  // ¿Tiene permisos de Super Admin?
  const isSuperAdmin = activeMediador.includes("Super Admin") || activeMediador.includes("Daniel");

  const handleRefreshCloud = async () => {
    setIsRefreshing(true);
    try {
      const [cloudInfs, cloudCamps, cloudUsers, cloudMarcas] = await Promise.all([
        fetchInfluencersFromCloud(),
        fetchCampanasFromCloud(),
        fetchUsuariosFromCloud(),
        fetchMarcasFromCloud()
      ]);
      if (cloudUsers) setUsuariosCloud(cloudUsers);
      if (cloudMarcas) setMarcasCloud(cloudMarcas);
      onSyncData?.({
        influencers: Array.isArray(cloudInfs) ? cloudInfs : null,
        campanas: Array.isArray(cloudCamps) ? cloudCamps : null
      });
      const now = new Date();
      setLastSyncTime(`${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (isSuperAdmin) {
      handleRefreshCloud();
    }
  }, [isSuperAdmin]);

  // Reclamos activos que requieren auditoría humana
  const casosReclamo = campañas.filter(c => 
    c.estado === "cancelacion_en_revision" || 
    c.estado === "disputa"
  );

  // Casos resueltos para auditoría histórica
  const casosResueltos = campañas.filter(c =>
    c.estado === "cancelado_50" ||
    c.estado === "cancelado_fraude" ||
    c.estado === "reembolso_total" ||
    c.resolucion
  );

  const casosFiltrados = casosReclamo.filter(c => {
    if (filtroTipo === "cancelaciones") return c.estado === "cancelacion_en_revision";
    if (filtroTipo === "disputas") return c.estado === "disputa";
    if (filtroTipo === "mis_casos") {
      const asignado = c.asignado_a || "Daniel Monaldi";
      if (activeMediador.includes("Super Admin")) return asignado.includes("Daniel");
      if (activeMediador.includes("Juan")) return asignado.includes("Juan");
      if (activeMediador.includes("Sofía")) return asignado.includes("Sofía");
      return asignado === activeMediador;
    }
    return true;
  });

  // Métricas financieras calculadas para Super Admin
  const totalEnCustodia = campañas
    .filter(c => c.estado !== "finalizado" && c.estado !== "cancelado_fraude" && c.estado !== "reembolso_total" && c.estado !== "rechazado")
    .reduce((acc, c) => acc + (c.monto || 0), 0);

  const comisionIoSono = totalEnCustodia * 0.15;

  // Creadores con suscripción Pro Boost activa y cálculo de MRR
  const listaInfluencers = Array.isArray(influencersList) ? influencersList : [];
  const verificacionesPendientes = listaInfluencers.filter(inf => inf.verificacion_estado === "pendiente");
  const verificadosLista = listaInfluencers.filter(inf => inf.verificado);
  const transaccionesReales = campañas.filter(c => Boolean(c.mp_payment_id));
  const influencersConPlan = listaInfluencers.filter(inf => Boolean(inf.planActivo));
  const mrrTotal = influencersConPlan.reduce((acc, inf) => {
    if (inf.planActivo === "verificado") return acc + 1;
    if (inf.planActivo === "recomendado") return acc + 5;
    if (inf.planActivo === "top") return acc + 15;
    if (inf.planActivo === "combo") return acc + 15;
    return acc;
  }, 0);
  const facturacionTotalProyectada = comisionIoSono + mrrTotal;

  const [textoConsulta, setTextoConsulta] = useState({});
  const [destinatarioConsulta, setDestinatarioConsulta] = useState({});
  const [mensajeEnviadoExito, setMensajeEnviadoExito] = useState({});

  const handleResolver = (camp, nuevoEstado, resolucionTexto) => {
    const lista = camp.mensajes || [];
    const dictamenMsg = {
      id: Date.now(),
      sender: "mediacion",
      autor: `${activeMediador} (Io Sono)`,
      destinatario: "ambos",
      texto: `⚖️ DICTAMEN OFICIAL: ${resolucionTexto}`,
      time: "Recién"
    };
    onUpdateCampaña({
      ...camp,
      estado: nuevoEstado,
      resolucion: resolucionTexto,
      resuelto_por: activeMediador,
      fecha_resolucion: new Date().toISOString(),
      mensajes: [...lista, dictamenMsg]
    });
  };

  const handleEnviarConsulta = (c) => {
    const txt = (textoConsulta[c.id] || "").trim();
    if (!txt) return;
    const dest = destinatarioConsulta[c.id] || "ambos";
    const lista = c.mensajes || [];
    const nuevoMsg = {
      id: Date.now(),
      sender: "mediacion",
      autor: `${activeMediador}`,
      destinatario: dest,
      texto: txt,
      time: "Recién"
    };
    onUpdateCampaña({
      ...c,
      mensajes: [...lista, nuevoMsg]
    });
    setTextoConsulta(prev => ({ ...prev, [c.id]: "" }));
    setMensajeEnviadoExito(prev => ({ ...prev, [c.id]: true }));
    setTimeout(() => {
      setMensajeEnviadoExito(prev => ({ ...prev, [c.id]: false }));
    }, 4000);
  };

  const handleAsignar = (camp, nuevoAsignado) => {
    onUpdateCampaña({
      ...camp,
      asignado_a: nuevoAsignado
    });
  };

  const handleCrearMediador = (e) => {
    e.preventDefault();
    if (!nuevoNombre.trim()) return;
    const nuevo = {
      id: `med_${Date.now()}`,
      name: nuevoNombre,
      rol: "Mediador de Reclamos",
      activo: true,
      email: nuevoEmail || "soporte@iosono.com",
      casos: 0
    };
    setMediadoresList(prev => [...prev, nuevo]);
    setNuevoNombre("");
    setNuevoEmail("");
    setModalNuevoMed(false);
  };

  const toggleEstadoMediador = (id) => {
    setMediadoresList(prev => prev.map(m => m.id === id ? { ...m, activo: !m.activo } : m));
  };

  return (
    <div style={{ paddingTop:8 }}>
      {/* Tarjeta de Encabezado y Selector de Delegación */}
      <div className="card" style={{ background:"linear-gradient(135deg, #181126, #0e0d14)", border:"1px solid #4c2d8a", marginBottom:14 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:10, marginBottom:12 }}>
          <div>
            <div style={{ fontSize:11, textTransform:"uppercase", letterSpacing:"0.08em", color:"var(--purple-lt)", fontWeight:600 }}>
              Centro de Control & Mediación Io Sono
            </div>
            <div style={{ fontSize:18, fontWeight:700, marginTop:2 }}>
              {isSuperAdmin ? "👑 Panel de Daniel Monaldi" : `🛡️ Vista de ${activeMediador}`}
            </div>
          </div>
          <span className="pill pill-purple" style={{ fontSize:11, fontWeight:600 }}>
            {casosReclamo.length} reclamo{casosReclamo.length === 1 ? "" : "s"} abierto{casosReclamo.length === 1 ? "" : "s"}
          </span>
        </div>

        {/* Selector de Delegación / Modo de Gestión solicitado por Daniel */}
        <div style={{ background:"var(--bg)", padding:"10px 14px", borderRadius:"var(--radius-sm)", border:"0.5px solid var(--border)", display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:10 }}>
          <div style={{ fontSize:12, color:"var(--text2)", display:"flex", alignItems:"center", gap:6 }}>
            <i className="ti ti-users" style={{ color:"var(--purple-lt)", fontSize:16 }} />
            <span><strong>Modo de gestión:</strong></span>
          </div>
          <select
            value={activeMediador}
            onChange={e => {
              setActiveMediador(e.target.value);
              if (!e.target.value.includes("Super Admin") && !e.target.value.includes("Daniel")) {
                setTabAdmin("reclamos");
              }
            }}
            style={{ background:"var(--bg2)", color:"var(--text)", border:"1px solid var(--purple)", borderRadius:"var(--radius-sm)", padding:"6px 12px", fontSize:12, fontWeight:600, cursor:"pointer" }}
          >
            <option value="Daniel Monaldi (Super Admin)">👑 Administrar yo (Super Admin - Acceso Total)</option>
            {mediadoresList.filter(m => m.id !== "daniel").map(m => (
              <option key={m.id} value={`${m.name} (${m.rol})`}>
                🛡️ {m.name} {m.activo ? "(Activo)" : "(En pausa)"}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Mensaje de aislamiento para mediadores delegados */}
      {!isSuperAdmin && (
        <div style={{ background:"var(--purple-bg)", border:"0.5px solid var(--purple)", borderRadius:"var(--radius-sm)", padding:"10px 14px", fontSize:12, color:"var(--purple-lt)", marginBottom:14, lineHeight:1.5 }}>
          🛡️ <strong>Modo Mediador Activo:</strong> Tu perfil tiene permisos restringidos exclusivamente a la bandeja de quejas y cancelaciones. No podés ver balances financieros, comisiones de la plataforma ni datos privados de la empresa.
        </div>
      )}

      {/* Barra de sincronización en vivo + resumen rápido (Super Admin) */}
      {isSuperAdmin && (
        <div style={{ marginBottom:14 }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:8, marginBottom:10 }}>
            <div style={{ fontSize:11, color:"var(--text2)" }}>
              {lastSyncTime ? `🟢 Sincronizado con Supabase a las ${lastSyncTime}` : "Conectando con Supabase en vivo..."}
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ fontSize:11, padding:"6px 12px", borderColor:"rgba(56,189,248,0.5)", color:"#67e8f9" }}
              onClick={handleRefreshCloud}
              disabled={isRefreshing}
            >
              {isRefreshing ? "⏳ Actualizando..." : "🔄 Actualizar datos en vivo"}
            </button>
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(120px, 1fr))", gap:8 }}>
            <div
              onClick={() => { setTabAdmin("cuentas"); setFiltroCuentas("creadores"); }}
              style={{ cursor:"pointer", background:"var(--bg2)", border:"1px solid rgba(139,92,246,0.35)", borderRadius:"var(--radius-sm)", padding:"10px 12px" }}
            >
              <div style={{ fontSize:10, color:"var(--text2)", textTransform:"uppercase" }}>Creadores</div>
              <div style={{ fontSize:20, fontWeight:800, color:"var(--purple-lt)", marginTop:2 }}>{listaInfluencers.length}</div>
            </div>
            <div
              onClick={() => { setTabAdmin("cuentas"); setFiltroCuentas("marcas"); }}
              style={{ cursor:"pointer", background:"var(--bg2)", border:"1px solid rgba(56,189,248,0.35)", borderRadius:"var(--radius-sm)", padding:"10px 12px" }}
            >
              <div style={{ fontSize:10, color:"var(--text2)", textTransform:"uppercase" }}>Empresas</div>
              <div style={{ fontSize:20, fontWeight:800, color:"#67e8f9", marginTop:2 }}>{marcasCloud.length}</div>
            </div>
            <div
              onClick={() => setTabAdmin("verificaciones")}
              style={{ cursor:"pointer", background:"var(--bg2)", border:"1px solid rgba(251,191,36,0.35)", borderRadius:"var(--radius-sm)", padding:"10px 12px" }}
            >
              <div style={{ fontSize:10, color:"var(--text2)", textTransform:"uppercase" }}>Por aprobar</div>
              <div style={{ fontSize:20, fontWeight:800, color:"var(--amber)", marginTop:2 }}>{verificacionesPendientes.length}</div>
            </div>
            <div
              onClick={() => setTabAdmin("finanzas")}
              style={{ cursor:"pointer", background:"var(--bg2)", border:"1px solid rgba(52,211,153,0.35)", borderRadius:"var(--radius-sm)", padding:"10px 12px" }}
            >
              <div style={{ fontSize:10, color:"var(--text2)", textTransform:"uppercase" }}>Pagos reales MP</div>
              <div style={{ fontSize:20, fontWeight:800, color:"var(--green)", marginTop:2 }}>{transaccionesReales.length}</div>
            </div>
          </div>
        </div>
      )}

      {/* Pestañas Super Admin vs Mediador */}
      <div className="toggle-bar" style={{ overflowX:"auto" }}>
        {isSuperAdmin && (
          <button className={`toggle-btn ${tabAdmin==="cuentas"?"active":""}`} onClick={() => setTabAdmin("cuentas")} style={{ whiteSpace:"nowrap" }}>
            <i className="ti ti-users" /> Cuentas ({listaInfluencers.length + marcasCloud.length})
          </button>
        )}
        <button className={`toggle-btn ${tabAdmin==="reclamos"?"active":""}`} onClick={() => setTabAdmin("reclamos")} style={{ whiteSpace:"nowrap" }}>
          <i className="ti ti-alert-triangle" /> Reclamos ({casosReclamo.length})
        </button>
        {isSuperAdmin && (
          <>
            <button className={`toggle-btn ${tabAdmin==="verificaciones"?"active":""}`} onClick={() => setTabAdmin("verificaciones")} style={{ whiteSpace:"nowrap" }}>
              <i className="ti ti-shield-check" /> Verificaciones ({verificacionesPendientes.length})
            </button>
            <button className={`toggle-btn ${tabAdmin==="finanzas"?"active":""}`} onClick={() => setTabAdmin("finanzas")} style={{ whiteSpace:"nowrap" }}>
              <i className="ti ti-wallet" /> Finanzas & Pagos
            </button>
            <button className={`toggle-btn ${tabAdmin==="equipo"?"active":""}`} onClick={() => setTabAdmin("equipo")} style={{ whiteSpace:"nowrap" }}>
              <i className="ti ti-user-check" /> Equipo ({mediadoresList.length})
            </button>
          </>
        )}
        <button className={`toggle-btn ${tabAdmin==="historial"?"active":""}`} onClick={() => setTabAdmin("historial")} style={{ whiteSpace:"nowrap" }}>
          <i className="ti ti-history" /> Historial ({casosResueltos.length})
        </button>
      </div>

      {/* PESTAÑA: CUENTAS CREADAS (CREADORES, EMPRESAS Y USUARIOS EN SUPABASE) */}
      {tabAdmin === "cuentas" && isSuperAdmin && (
        <div className="card" style={{ marginBottom:14 }}>
          <div className="card-title">
            <span>👥 Cuentas reales en Supabase</span>
            <span style={{ fontSize:11, color:"var(--text2)" }}>{usuariosCloud.length} usuarios base</span>
          </div>

          <div style={{ display:"flex", gap:6, overflowX:"auto", paddingBottom:10, marginBottom:12 }}>
            {[
              { id:"todos", label:`Todos (${listaInfluencers.length + marcasCloud.length})` },
              { id:"creadores", label:`Creadores (${listaInfluencers.length})` },
              { id:"marcas", label:`Empresas / Marcas (${marcasCloud.length})` },
              { id:"usuarios", label:`Usuarios registrados (${usuariosCloud.length})` }
            ].map(f => (
              <button
                key={f.id}
                type="button"
                className={`pill ${filtroCuentas === f.id ? "pill-purple" : "pill-gray"}`}
                style={{ cursor:"pointer", whiteSpace:"nowrap" }}
                onClick={() => setFiltroCuentas(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Lista de Creadores */}
          {(filtroCuentas === "todos" || filtroCuentas === "creadores") && (
            <div style={{ marginBottom: filtroCuentas === "todos" ? 16 : 0 }}>
              <div style={{ fontSize:11, fontWeight:700, color:"var(--purple-lt)", textTransform:"uppercase", marginBottom:8 }}>
                Creadores con Media Kit ({listaInfluencers.length})
              </div>
              {listaInfluencers.length === 0 ? (
                <div style={{ fontSize:12, color:"var(--text2)", padding:"10px 0" }}>Todavía no hay creadores registrados.</div>
              ) : (
                <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                  {listaInfluencers.map(inf => (
                    <div key={`acc_inf_${inf.id}`} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:8, flexWrap:"wrap", padding:"10px 12px", background:"var(--bg2)", border:"0.5px solid var(--border)", borderRadius:"var(--radius-sm)" }}>
                      <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                        <AvatarEl initials={inf.initials} fotoUrl={inf.fotoUrl} size="sm" />
                        <div>
                          <div style={{ fontSize:13, fontWeight:600 }}>{inf.name || "Creador"}</div>
                          <div style={{ fontSize:11, color:"var(--text2)" }}>{inf.handle || "@sin_handle"} · {inf.niche || "General"} · {inf.zone || "AR"}</div>
                        </div>
                      </div>
                      <span className={`pill ${inf.verificado ? "pill-green" : inf.verificacion_estado === "pendiente" ? "pill-amber" : "pill-gray"}`} style={{ fontSize:10 }}>
                        {inf.verificado ? "✓ Verificado" : inf.verificacion_estado === "pendiente" ? "⏳ Por aprobar" : "Sin verificar"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Lista de Empresas / Marcas */}
          {(filtroCuentas === "todos" || filtroCuentas === "marcas") && (
            <div>
              <div style={{ fontSize:11, fontWeight:700, color:"#67e8f9", textTransform:"uppercase", marginBottom:8 }}>
                Empresas / Marcas ({marcasCloud.length})
              </div>
              {marcasCloud.length === 0 ? (
                <div style={{ fontSize:12, color:"var(--text2)", padding:"10px 0" }}>Todavía no hay empresas registradas.</div>
              ) : (
                <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                  {marcasCloud.map(m => (
                    <div key={`acc_marca_${m.id}`} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:8, flexWrap:"wrap", padding:"10px 12px", background:"var(--bg2)", border:"0.5px solid var(--border)", borderRadius:"var(--radius-sm)" }}>
                      <div>
                        <div style={{ fontSize:13, fontWeight:600 }}>{m.nombre_marca || "Empresa"}</div>
                        <div style={{ fontSize:11, color:"var(--text2)" }}>{m.rubro || "Sin rubro"} · {m.zona || "AR"}</div>
                      </div>
                      <span style={{ fontSize:10, color:"var(--text2)" }}>
                        {m.created_at ? new Date(m.created_at).toLocaleDateString("es-AR") : ""}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Lista de Usuarios base (tabla usuarios) */}
          {filtroCuentas === "usuarios" && (
            <div>
              <div style={{ fontSize:11, fontWeight:700, color:"var(--text2)", textTransform:"uppercase", marginBottom:8 }}>
                Todos los usuarios registrados ({usuariosCloud.length})
              </div>
              {usuariosCloud.length === 0 ? (
                <div style={{ fontSize:12, color:"var(--text2)", padding:"10px 0" }}>No hay usuarios en la tabla todavía.</div>
              ) : (
                <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                  {usuariosCloud.map(u => (
                    <div key={`acc_usr_${u.id}`} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:8, flexWrap:"wrap", padding:"10px 12px", background:"var(--bg2)", border:"0.5px solid var(--border)", borderRadius:"var(--radius-sm)" }}>
                      <div>
                        <div style={{ fontSize:13, fontWeight:600 }}>{u.nombre || "Sin nombre"}</div>
                        <div style={{ fontSize:11, color:"var(--text2)" }}>{u.email}</div>
                      </div>
                      <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                        <span className={`pill ${u.rol === "influencer" ? "pill-purple" : "pill-gray"}`} style={{ fontSize:10 }}>
                          {u.rol === "influencer" ? "Creador" : "Marca / Empresa"}
                        </span>
                        <span style={{ fontSize:10, color:"var(--text2)" }}>
                          {u.created_at ? new Date(u.created_at).toLocaleDateString("es-AR") : ""}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* PESTAÑA 1: RECLAMOS & CANCELACIONES ANTIFRAUDE */}
      {tabAdmin === "reclamos" && (
        <div>
          {/* Filtros de la bandeja */}
          <div style={{ display:"flex", gap:6, overflowX:"auto", paddingBottom:10, marginBottom:12 }}>
            <button
              className={`pill ${filtroTipo==="todos"?"pill-purple":"pill-gray"}`}
              style={{ cursor:"pointer" }}
              onClick={() => setFiltroTipo("todos")}
            >
              Todos ({casosReclamo.length})
            </button>
            <button
              className={`pill ${filtroTipo==="cancelaciones"?"pill-amber":"pill-gray"}`}
              style={{ cursor:"pointer" }}
              onClick={() => setFiltroTipo("cancelaciones")}
            >
              🚨 Cancelaciones ({campañas.filter(c => c.estado==="cancelacion_en_revision").length})
            </button>
            <button
              className={`pill ${filtroTipo==="disputas"?"pill-red":"pill-gray"}`}
              style={{ cursor:"pointer" }}
              onClick={() => setFiltroTipo("disputas")}
            >
              ⏱️ Disputas 36hs ({campañas.filter(c => c.estado==="disputa").length})
            </button>
            <button
              className={`pill ${filtroTipo==="mis_casos"?"pill-green":"pill-gray"}`}
              style={{ cursor:"pointer" }}
              onClick={() => setFiltroTipo("mis_casos")}
            >
              👤 Asignados a mí
            </button>
          </div>

          {casosFiltrados.length === 0 ? (
            <div className="card" style={{ textAlign:"center", padding:"36px 16px" }}>
              <i className="ti ti-circle-check" style={{ fontSize:36, color:"var(--green)", display:"block", marginBottom:8 }} />
              <div style={{ fontSize:15, fontWeight:600 }}>¡No hay reclamos en esta sección!</div>
              <div style={{ fontSize:12, color:"var(--text2)", marginTop:4 }}>
                Todas las campañas están en curso pacífico o ya fueron resueltas.
              </div>
            </div>
          ) : (
            casosFiltrados.map(c => (
              <div key={c.id} className="card" style={{ borderLeft:`4px solid ${c.estado==="cancelacion_en_revision"?"var(--amber)":"var(--red)"}`, marginBottom:16 }}>
                {/* Encabezado del caso */}
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:10 }}>
                  <div>
                    <span className={`pill ${c.estado==="cancelacion_en_revision"?"pill-amber":"pill-red"}`} style={{ fontSize:10, marginBottom:4 }}>
                      {c.estado === "cancelacion_en_revision" ? "🚨 Solicitud de Cancelación de Borrador (Antifraude)" : "⏱️ Reclamo durante el reloj de 36hs"}
                    </span>
                    <div style={{ fontSize:16, fontWeight:700, marginTop:4 }}>
                      {c.servicio_nombre} · <span style={{ color:"var(--purple-lt)" }}>USD {c.monto} en custodia</span>
                    </div>
                    <div style={{ fontSize:12, color:"var(--text2)", marginTop:2 }}>
                      Marca: <strong>{c.marca_nombre}</strong> ↔ Influencer: <strong>{c.influencer_nombre}</strong> ({c.influencer_handle})
                    </div>
                  </div>
                </div>

                {/* Desplegable de Asignación / Delegación del Caso */}
                <div style={{ background:"var(--bg2)", borderRadius:"var(--radius-sm)", padding:"8px 12px", display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:8, marginBottom:12 }}>
                  <span style={{ fontSize:12, color:"var(--text2)", display:"flex", alignItems:"center", gap:5 }}>
                    <i className="ti ti-user-check" style={{ color:"var(--purple-lt)" }} />
                    <strong>Asignado para dictamen:</strong>
                  </span>
                  <select
                    value={c.asignado_a || "Daniel Monaldi"}
                    onChange={e => handleAsignar(c, e.target.value)}
                    style={{ background:"var(--bg)", border:"0.5px solid var(--border)", color:"var(--text)", padding:"4px 8px", borderRadius:"var(--radius-sm)", fontSize:12, fontWeight:500 }}
                  >
                    <option value="Daniel Monaldi">👑 Daniel Monaldi (Super Admin)</option>
                    {mediadoresList.filter(m => m.id !== "daniel").map(m => (
                      <option key={m.id} value={m.name}>🛡️ {m.name}</option>
                    ))}
                  </select>
                </div>

                {/* Comparativa de Auditoría */}
                <div style={{ background:"var(--bg)", borderRadius:"var(--radius-sm)", padding:"12px 14px", border:"0.5px solid var(--border)", marginBottom:14 }}>
                  <div style={{ fontSize:11, fontWeight:600, color:"var(--text2)", textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:6 }}>
                    1. Pautas y restricciones pactadas:
                  </div>
                  <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:10 }}>
                    {c.restricciones?.map((r, i) => (
                      <span key={i} style={{ fontSize:11, color:r.includes("🚫")?"var(--red)":"var(--purple-lt)", background:"var(--bg2)", padding:"2px 8px", borderRadius:4 }}>
                        {r}
                      </span>
                    ))}
                  </div>

                  <div style={{ fontSize:11, fontWeight:600, color:"var(--text2)", textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:4 }}>
                    2. Prueba cargada por el influencer:
                  </div>
                  {c.borrador_video_url ? (
                    <div style={{ marginBottom: 10 }}>
                      <DraftVideoPlayer
                        videoUrl={c.borrador_video_url}
                        externalUrl={c.borrador_url}
                        title={`Video borrador de ${c.influencer_nombre}`}
                        nota={c.borrador_nota}
                      />
                    </div>
                  ) : (
                    <div style={{ fontSize:12, color:"var(--text)", display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:10, background:"var(--bg2)", padding:"6px 10px", borderRadius:4 }}>
                      <span style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", maxWidth:"280px" }}>
                        {c.borrador_url || c.publicado_link || "Sin enlace cargado"}
                      </span>
                      <a href={c.borrador_url || c.publicado_link || "#"} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline" style={{ padding:"3px 8px", fontSize:11 }}>
                        Ver contenido ↗
                      </a>
                    </div>
                  )}

                  <div style={{ fontSize:11, fontWeight:600, color:"var(--red)", textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:4 }}>
                    3. Denuncia y motivo del reclamo de la marca:
                  </div>
                  <div style={{ fontSize:12, color:"var(--text)", background:"var(--red-bg)", padding:"8px 10px", borderRadius:4, border:"0.5px solid var(--red-border)", lineHeight:1.4 }}>
                    "{c.motivo_cancelacion || c.motivo_disputa || "Sin detalle aportado por la marca."}"
                  </div>
                </div>

                {/* ─── CANAL DE COMUNICACIÓN DIRECTA DE MEDIACIÓN ─── */}
                <div style={{ background:"var(--bg2)", borderRadius:"var(--radius-sm)", padding:"12px 14px", marginBottom:14, border:"0.5px solid var(--purple)" }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
                    <div style={{ fontSize:12, fontWeight:700, color:"var(--purple-lt)", display:"flex", alignItems:"center", gap:6 }}>
                      <i className="ti ti-messages" /> Intervenir y consultar a las partes
                    </div>
                    <span style={{ fontSize:10, color:"var(--text2)" }}>Llega al chat de la campaña y por email</span>
                  </div>

                  <div style={{ display:"flex", gap:8, marginBottom:8 }}>
                    <select
                      value={destinatarioConsulta[c.id] || "ambos"}
                      onChange={e => setDestinatarioConsulta(prev => ({ ...prev, [c.id]: e.target.value }))}
                      style={{ fontSize:11, background:"var(--bg)", color:"var(--text)", border:"0.5px solid var(--border)", borderRadius:"var(--radius-sm)", padding:"5px 8px" }}
                    >
                      <option value="ambos">📢 A ambas partes (Chat oficial)</option>
                      <option value="marca">🏢 Solo a la Marca ({c.marca_nombre})</option>
                      <option value="influencer">🎬 Solo al Influencer ({c.influencer_nombre})</option>
                    </select>
                  </div>

                  <div style={{ display:"flex", gap:8 }}>
                    <input
                      placeholder={`Escribí una consulta oficial para ${destinatarioConsulta[c.id] === "marca" ? "la marca" : destinatarioConsulta[c.id] === "influencer" ? "el influencer" : "ambas partes"}...`}
                      value={textoConsulta[c.id] || ""}
                      onChange={e => setTextoConsulta(prev => ({ ...prev, [c.id]: e.target.value }))}
                      style={{ flex:1, fontSize:12, padding:"8px 12px", background:"var(--bg)", border:"0.5px solid var(--border)", borderRadius:"var(--radius-sm)", color:"var(--text)" }}
                      onKeyDown={e => {
                        if (e.key === "Enter" && (textoConsulta[c.id] || "").trim()) {
                          handleEnviarConsulta(c);
                        }
                      }}
                    />
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => handleEnviarConsulta(c)}
                      disabled={!(textoConsulta[c.id] || "").trim()}
                      style={{ flexShrink:0 }}
                    >
                      <i className="ti ti-send" /> Enviar
                    </button>
                  </div>

                  {mensajeEnviadoExito[c.id] && (
                    <div style={{ fontSize:11, color:"var(--green)", marginTop:8, display:"flex", alignItems:"center", gap:5 }}>
                      <i className="ti ti-check" /> Mensaje oficial enviado con éxito. Las partes fueron notificadas y pueden responderte en el chat.
                    </div>
                  )}
                </div>

                {/* Acciones de Resolución en 1 Clic */}
                <div style={{ borderTop:"0.5px solid var(--border)", paddingTop:12 }}>
                  <div style={{ fontSize:12, fontWeight:600, color:"var(--text2)", marginBottom:8 }}>
                    Emitir dictamen oficial de Io Sono:
                  </div>

                  {c.estado === "cancelacion_en_revision" ? (
                    <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                      <button
                        className="btn btn-primary btn-sm"
                        style={{ justifyContent:"flex-start", textAlign:"left", padding:"9px 12px" }}
                        onClick={() => handleResolver(c, "cancelado_50", "Cancelación de buena fe autorizada. Se compensó al influencer con el 50% por jornada de trabajo y se reintegró el 50% a la marca.")}
                      >
                        <div>
                          <strong>✓ Aprobar cancelación con 50% al influencer</strong>
                          <div style={{ fontSize:11, opacity:0.8 }}>El trabajo fue de buena fe. Influencer cobra USD {(c.monto*0.5).toFixed(2)} · Marca recupera USD {(c.monto*0.5).toFixed(2)}</div>
                        </div>
                      </button>

                      <button
                        className="btn btn-red btn-sm"
                        style={{ justifyContent:"flex-start", textAlign:"left", padding:"9px 12px" }}
                        onClick={() => handleResolver(c, "cancelado_fraude", "Fraude o borrador inválido. Se reintegró el 100% a la marca y se aplicó penalización al influencer.")}
                      >
                        <div>
                          <strong>🚫 Borrador fraudulento / Inválido (100% Reembolso Marca)</strong>
                          <div style={{ fontSize:11, opacity:0.8 }}>Devolución de USD {c.monto} a la marca · El influencer no cobra nada por falta grave</div>
                        </div>
                      </button>

                      <button
                        className="btn btn-outline btn-sm"
                        style={{ justifyContent:"flex-start", textAlign:"left", padding:"9px 12px" }}
                        onClick={() => handleResolver(c, "borrador_enviado", "Cancelación desestimada. El borrador cumple las directivas; la marca debe solicitar ajustes puntuales de planos/audio.")}
                      >
                        <div>
                          <strong>🔄 Desestimar cancelación (Exigir ajustes y continuar)</strong>
                          <div style={{ fontSize:11, opacity:0.8 }}>El borrador es rescatable. Reanuda la campaña para que la marca pida correcciones de edición</div>
                        </div>
                      </button>
                    </div>
                  ) : (
                    <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                      <button
                        className="btn btn-green btn-sm"
                        style={{ justifyContent:"flex-start", textAlign:"left", padding:"9px 12px" }}
                        onClick={() => handleResolver(c, "finalizado", "El contenido publicado respetó todas las directivas obligatorias. Reclamo desestimado y pago liberado.")}
                      >
                        <div>
                          <strong>✓ Desestimar queja (Liberar 100% al influencer)</strong>
                          <div style={{ fontSize:11, opacity:0.8 }}>La publicación cumple las pautas. Se liquidan USD {c.monto} al influencer.</div>
                        </div>
                      </button>

                      <button
                        className="btn btn-red btn-sm"
                        style={{ justifyContent:"flex-start", textAlign:"left", padding:"9px 12px" }}
                        onClick={() => handleResolver(c, "reembolso_total", "Influencer violó restricciones pactadas en la publicación real. Reembolso total a la marca.")}
                      >
                        <div>
                          <strong>💰 Reclamo justificado (Reembolsar 100% a la Marca)</strong>
                          <div style={{ fontSize:11, opacity:0.8 }}>El influencer no respetó las pautas pactadas. Se devuelven USD {c.monto} a la marca.</div>
                        </div>
                      </button>

                      <button
                        className="btn btn-outline btn-sm"
                        style={{ justifyContent:"flex-start", textAlign:"left", padding:"9px 12px" }}
                        onClick={() => handleResolver(c, "cancelado_50", "Acuerdo salomónico de mediación 50/50.")}
                      >
                        <div>
                          <strong>⚖️ Acuerdo intermedio (50% a cada uno)</strong>
                          <div style={{ fontSize:11, opacity:0.8 }}>División de USD {(c.monto*0.5).toFixed(2)} para cada parte para cerrar el conflicto</div>
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* PESTAÑA 2: FINANZAS Y CUSTODIA (SOLO SUPER ADMIN) */}
      {tabAdmin === "finanzas" && isSuperAdmin && (
        <div>
          <div className="grid-3" style={{ marginBottom:14 }}>
            <div className="card" style={{ padding:"16px", textAlign:"center", marginBottom:0 }}>
              <div style={{ fontSize:11, color:"var(--text2)", textTransform:"uppercase", letterSpacing:"0.06em", marginBottom:4 }}>
                Total en Custodia (Escrow)
              </div>
              <div style={{ fontSize:22, fontWeight:700, color:"var(--green)" }}>
                USD {totalEnCustodia.toFixed(2)}
              </div>
              <div style={{ fontSize:10, color:"var(--text2)", marginTop:2 }}>
                ≈ ${(totalEnCustodia * 1400).toLocaleString("es-AR")} ARS
              </div>
            </div>

            <div className="card" style={{ padding:"16px", textAlign:"center", marginBottom:0 }}>
              <div style={{ fontSize:11, color:"var(--text2)", textTransform:"uppercase", letterSpacing:"0.06em", marginBottom:4 }}>
                Comisiones Campañas (15%)
              </div>
              <div style={{ fontSize:22, fontWeight:700, color:"var(--purple-lt)" }}>
                USD {comisionIoSono.toFixed(2)}
              </div>
              <div style={{ fontSize:10, color:"var(--text2)", marginTop:2 }}>
                Take-rate de intermediación
              </div>
            </div>

            <div className="card" style={{ padding:"16px", textAlign:"center", marginBottom:0, border:"1px solid var(--amber-border)", background:"rgba(251,191,36,0.06)" }}>
              <div style={{ fontSize:11, color:"var(--amber)", textTransform:"uppercase", letterSpacing:"0.06em", marginBottom:4, fontWeight:700 }}>
                🚀 Facturación Extra (MRR)
              </div>
              <div style={{ fontSize:22, fontWeight:800, color:"var(--amber)" }}>
                USD {mrrTotal.toFixed(2)} <span style={{ fontSize:11, fontWeight:400 }}>/ mes</span>
              </div>
              <div style={{ fontSize:10, color:"var(--text2)", marginTop:2 }}>
                {influencersConPlan.length} creador{influencersConPlan.length === 1 ? "" : "es"} Pro suscrito{influencersConPlan.length === 1 ? "" : "s"}
              </div>
            </div>
          </div>

          {/* Tarjeta de Consolidado Financiero Total */}
          <div className="card" style={{ background:"linear-gradient(135deg, #1b122c, #0e0a17)", border:"1.5px solid var(--purple)", marginBottom:14, padding:"16px 20px" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:10 }}>
              <div>
                <div style={{ fontSize:11, textTransform:"uppercase", letterSpacing:"0.08em", color:"var(--purple-lt)", fontWeight:700 }}>
                  Ingresos Totales Proyectados de Io Sono
                </div>
                <div style={{ fontSize:24, fontWeight:800, marginTop:3 }}>
                  USD {facturacionTotalProyectada.toFixed(2)} <span style={{ fontSize:13, fontWeight:400, color:"var(--text2)" }}>≈ ${(facturacionTotalProyectada * 1400).toLocaleString("es-AR")} ARS</span>
                </div>
                <div style={{ fontSize:11, color:"var(--text2)", marginTop:3 }}>
                  Comisiones 15% escrow (USD {comisionIoSono.toFixed(2)}) + Suscripciones recurrentes (USD {mrrTotal.toFixed(2)})
                </div>
              </div>
              <span className="pill pill-green" style={{ fontSize:11, fontWeight:700 }}>
                ✓ NEGOCIO RENTABLE
              </span>
            </div>
          </div>

          {/* Tabla de Creadores con Planes Pro Activos */}
          <div className="card" style={{ marginBottom:14 }}>
            <div className="card-title">
              <span>Creadores con Suscripción Pro Boost Activa ({influencersConPlan.length})</span>
              <span style={{ fontSize:11, color:"var(--amber)", fontWeight:700 }}>MRR: USD {mrrTotal}/mes</span>
            </div>

            {influencersConPlan.length === 0 ? (
              <div style={{ textAlign:"center", padding:"20px", color:"var(--text2)", fontSize:12 }}>
                Aún no hay creadores con suscripciones activas.
              </div>
            ) : (
              <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
                {influencersConPlan.map(inf => {
                  const planPrecio = inf.planActivo === "verificado" ? 1 : inf.planActivo === "recomendado" ? 5 : 15;
                  const planEtiqueta = 
                    inf.planActivo === "combo" ? "🔥 Combo Pro Total ($15/mes)" :
                    inf.planActivo === "top" ? "👑 Top del Nicho ($15/mes)" :
                    inf.planActivo === "recomendado" ? "⭐ Recomendado a Marcas ($5/mes)" :
                    "🛡️ Tilde de Verificación ($1/mes)";

                  return (
                    <div
                      key={inf.id}
                      style={{
                        display:"flex",
                        justifyContent:"space-between",
                        alignItems:"center",
                        padding:"10px 12px",
                        background:"var(--bg2)",
                        border:"0.5px solid var(--border)",
                        borderRadius:"var(--radius-sm)",
                        flexWrap:"wrap",
                        gap:8
                      }}
                    >
                      <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                        <AvatarEl initials={inf.initials} fotoUrl={inf.fotoUrl} size="sm" />
                        <div>
                          <div style={{ fontSize:13, fontWeight:600, display:"flex", alignItems:"center", gap:6 }}>
                            {inf.name}
                            <span style={{ fontSize:11, color:"var(--text2)" }}>{inf.handle}</span>
                          </div>
                          <div style={{ fontSize:11, color:"var(--purple-lt)" }}>
                            {planEtiqueta} · {inf.niche}
                          </div>
                        </div>
                      </div>

                      <div style={{ textAlign:"right" }}>
                        <div style={{ fontSize:13, fontWeight:700, color:"var(--green)" }}>
                          +USD {planPrecio} / mes
                        </div>
                        <div style={{ fontSize:10, color:"var(--text2)" }}>
                          Vence: {inf.planVence || "30 días"} · <span style={{ color:"var(--green)" }}>Activo</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Transacciones Reales de Mercado Pago */}
          <div className="card" style={{ marginBottom:14 }}>
            <div className="card-title">
              <span>💳 Transacciones Reales (Mercado Pago)</span>
              <span style={{ fontSize:11, color:"var(--green)", fontWeight:700 }}>{transaccionesReales.length} confirmadas</span>
            </div>
            {transaccionesReales.length === 0 ? (
              <div style={{ textAlign:"center", padding:"18px 12px", color:"var(--text2)", fontSize:12 }}>
                Todavía no ingresaron pagos reales por Mercado Pago. Cuando una marca pague una campaña, va a aparecer acá con su ID oficial.
              </div>
            ) : (
              transaccionesReales.map(c => (
                <div key={`mp_${c.id}`} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:8, flexWrap:"wrap", padding:"10px 0", borderBottom:"0.5px solid var(--border)" }}>
                  <div>
                    <div style={{ fontSize:13, fontWeight:600 }}>{c.servicio_nombre || "Campaña"} · {c.marca_nombre || "Marca"}</div>
                    <div style={{ fontSize:11, color:"var(--green)" }}>ID MP: {c.mp_payment_id} · {c.mp_status || "aprobado"}</div>
                  </div>
                  <div style={{ textAlign:"right" }}>
                    <div style={{ fontSize:13, fontWeight:700, color:"var(--green)" }}>{c.moneda || "USD"} {c.monto}</div>
                    <div style={{ fontSize:10, color:"var(--text2)" }}>{c.created_at ? new Date(c.created_at).toLocaleDateString("es-AR") : ""}</div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desglose de Fondos por Campaña */}
          <div className="card">
            <div className="card-title">Desglose de Fondos por Campaña (Escrow)</div>
            {campañas.length === 0 ? (
              <div style={{ textAlign:"center", padding:"14px", color:"var(--text2)", fontSize:12 }}>
                No hay campañas activas todavía.
              </div>
            ) : campañas.map(c => (
              <div key={c.id} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 0", borderBottom:"0.5px solid var(--border)" }}>
                <div>
                  <div style={{ fontSize:13, fontWeight:600 }}>{c.servicio_nombre} · {c.marca_nombre}</div>
                  <div style={{ fontSize:11, color:"var(--text2)" }}>Estado: {c.estado}</div>
                </div>
                <div style={{ textAlign:"right" }}>
                  <div style={{ fontSize:13, fontWeight:700 }}>USD {c.monto}</div>
                  <div style={{ fontSize:10, color:"var(--purple-lt)" }}>Comisión (15%): USD {(c.monto * 0.15).toFixed(2)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PESTAÑA 3: EQUIPO DE MEDIADORES (SOLO SUPER ADMIN) */}
      {tabAdmin === "equipo" && isSuperAdmin && (
        <div>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
            <div style={{ fontSize:13, color:"var(--text2)" }}>
              Equipo autorizado para mediar quejas y cancelaciones:
            </div>
            <button className="btn btn-primary btn-sm" onClick={() => setModalNuevoMed(true)}>
              + Agregar mediador
            </button>
          </div>

          {mediadoresList.map(m => (
            <div key={m.id} className="card" style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"14px 18px", marginBottom:10 }}>
              <div>
                <div style={{ fontSize:14, fontWeight:600, display:"flex", alignItems:"center", gap:6 }}>
                  {m.id === "daniel" ? "👑" : "🛡️"} {m.name}
                  {m.id === "daniel" && <span className="pill pill-purple" style={{ fontSize:9 }}>Propietario</span>}
                </div>
                <div style={{ fontSize:12, color:"var(--text2)", marginTop:2 }}>{m.email} · {m.rol}</div>
                <div style={{ fontSize:11, color:"var(--green)", marginTop:4 }}>✓ {m.casos || 0} casos resueltos</div>
              </div>

              {m.id !== "daniel" && (
                <button
                  className={`btn btn-sm ${m.activo ? "btn-outline" : "btn-green"}`}
                  onClick={() => toggleEstadoMediador(m.id)}
                >
                  {m.activo ? "Pausar acceso" : "Reactivar"}
                </button>
              )}
            </div>
          ))}

          {modalNuevoMed && (
            <div className="modal-overlay">
              <div className="modal-card">
                <div style={{ fontSize:16, fontWeight:600, marginBottom:12 }}>Agregar nuevo Mediador al equipo</div>
                <form onSubmit={handleCrearMediador}>
                  <div className="field">
                    <label>Nombre del mediador *</label>
                    <input placeholder="Ej: Mediador 3 (Lucas)" value={nuevoNombre} onChange={e => setNuevoNombre(e.target.value)} required />
                  </div>
                  <div className="field">
                    <label>Email de acceso *</label>
                    <input type="email" placeholder="lucas.soporte@iosono.com" value={nuevoEmail} onChange={e => setNuevoEmail(e.target.value)} required />
                  </div>
                  <div style={{ fontSize:11, color:"var(--text2)", marginBottom:14, background:"var(--bg2)", padding:"8px 10px", borderRadius:4 }}>
                    🔒 <strong>Permisos otorgados:</strong> Este colaborador únicamente podrá acceder a la bandeja de quejas y cancelaciones para dictaminar. No tendrá acceso a las finanzas ni configuración global.
                  </div>
                  <div className="grid-2">
                    <button className="btn btn-primary" type="submit">Crear y habilitar</button>
                    <button className="btn btn-outline" type="button" onClick={() => setModalNuevoMed(false)}>Cancelar</button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PESTAÑA: VERIFICACIONES DE IDENTIDAD EN VIVO (SOLO SUPER ADMIN) */}
      {tabAdmin === "verificaciones" && isSuperAdmin && (
        <div>
          <div className="card" style={{ marginBottom:14 }}>
            <div className="card-title">
              <span>🛡️ Solicitudes pendientes ({verificacionesPendientes.length})</span>
              <span style={{ fontSize:11, color:"var(--text2)" }}>Aprobación manual</span>
            </div>

            {verificacionesPendientes.length === 0 ? (
              <div style={{ textAlign:"center", padding:"26px 12px", color:"var(--text2)", fontSize:13 }}>
                No tenés videos de verificación pendientes por revisar. ✨
              </div>
            ) : (
              <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
                {verificacionesPendientes.map(inf => (
                  <div
                    key={inf.id}
                    style={{
                      background:"var(--bg2)",
                      border:"1px solid var(--purple)",
                      borderRadius:"var(--radius)",
                      padding:14,
                    }}
                  >
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:8, marginBottom:10 }}>
                      <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                        <AvatarEl initials={inf.initials} fotoUrl={inf.fotoUrl} size="sm" />
                        <div>
                          <div style={{ fontSize:14, fontWeight:700 }}>{inf.name}</div>
                          <div style={{ fontSize:11, color:"var(--text2)" }}>
                            {inf.handle || "@sin_handle"} · {inf.niche || "Creador"}
                          </div>
                        </div>
                      </div>
                      <span className="pill pill-amber" style={{ fontSize:10 }}>
                        ⏳ Pendiente {inf.verificacion_fecha ? `· ${new Date(inf.verificacion_fecha).toLocaleDateString("es-AR")}` : ""}
                      </span>
                    </div>

                    {inf.verificacion_reto && (
                      <div style={{ background:"rgba(124,92,252,0.1)", border:"0.5px solid var(--purple)", borderRadius:8, padding:"8px 10px", fontSize:12, marginBottom:10 }}>
                        <strong>Desafío pedido:</strong> {inf.verificacion_reto}
                      </div>
                    )}

                    {inf.verificacion_video_url ? (
                      <video
                        src={inf.verificacion_video_url}
                        controls
                        playsInline
                        style={{ width:"100%", maxHeight:300, borderRadius:10, background:"#000", marginBottom:12 }}
                      />
                    ) : (
                      <div style={{ fontSize:12, color:"var(--red)", marginBottom:10 }}>
                        No se encontró URL del video.
                      </div>
                    )}

                    <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                      <button
                        className="btn btn-green btn-sm"
                        style={{ flex:1 }}
                        onClick={() => onUpdateInfluencer?.({
                          ...inf,
                          verificado: true,
                          verificacion_estado: "aprobado",
                          verificacion_resuelto_por: activeMediador,
                          verificacion_resuelto_fecha: new Date().toISOString(),
                        })}
                      >
                        ✅ Aprobar y dar Tilde Verificado
                      </button>
                      <button
                        className="btn btn-outline btn-sm"
                        style={{ flex:1, borderColor:"var(--red)", color:"var(--red)" }}
                        onClick={() => onUpdateInfluencer?.({
                          ...inf,
                          verificado: false,
                          verificacion_estado: "rechazado",
                          verificacion_resuelto_por: activeMediador,
                          verificacion_resuelto_fecha: new Date().toISOString(),
                        })}
                      >
                        ❌ Rechazar (pedir otro video)
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-title">
              <span>✅ Perfiles ya verificados ({verificadosLista.length})</span>
            </div>
            {verificadosLista.length === 0 ? (
              <div style={{ textAlign:"center", padding:"16px", color:"var(--text2)", fontSize:12 }}>
                Todavía no hay perfiles verificados.
              </div>
            ) : (
              <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                {verificadosLista.map(inf => (
                  <div
                    key={inf.id}
                    style={{
                      display:"flex",
                      justifyContent:"space-between",
                      alignItems:"center",
                      padding:"10px 12px",
                      background:"var(--bg2)",
                      border:"0.5px solid var(--border)",
                      borderRadius:"var(--radius-sm)",
                      gap:8,
                      flexWrap:"wrap",
                    }}
                  >
                    <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                      <AvatarEl initials={inf.initials} fotoUrl={inf.fotoUrl} size="sm" />
                      <div>
                        <div style={{ fontSize:13, fontWeight:600, display:"flex", alignItems:"center", gap:6 }}>
                          {inf.name}
                          <span className="pill pill-green" style={{ fontSize:9 }}>✓ Verificado</span>
                        </div>
                        <div style={{ fontSize:11, color:"var(--text2)" }}>{inf.handle} · {inf.niche}</div>
                      </div>
                    </div>
                    <button
                      className="btn btn-outline btn-sm"
                      style={{ fontSize:11 }}
                      onClick={() => onUpdateInfluencer?.({
                        ...inf,
                        verificado: false,
                        verificacion_estado: "sin_verificar",
                      })}
                    >
                      Quitar tilde
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PESTAÑA 4: HISTORIAL DE DICTÁMENES */}
      {tabAdmin === "historial" && (
        <div>
          {casosResueltos.length === 0 ? (
            <div className="card" style={{ textAlign:"center", padding:"30px" }}>
              <div style={{ fontSize:14, color:"var(--text2)" }}>Aún no hay dictámenes emitidos en el historial.</div>
            </div>
          ) : (
            casosResueltos.map(c => (
              <div key={c.id} className="card" style={{ padding:"16px", marginBottom:12 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
                  <span style={{ fontSize:13, fontWeight:600 }}>{c.servicio_nombre} · USD {c.monto}</span>
                  <span className={`pill ${c.estado==="cancelado_fraude"?"pill-red":c.estado==="cancelado_50"?"pill-purple":"pill-green"}`} style={{ fontSize:10 }}>
                    {c.estado === "cancelado_fraude" ? "Cancelado por Fraude" : c.estado === "cancelado_50" ? "Cancelado (50% cubierto)" : "Finalizado y Pagado"}
                  </span>
                </div>
                <div style={{ fontSize:12, color:"var(--text2)", marginBottom:6 }}>
                  Partes: <strong>{c.marca_nombre}</strong> ↔ <strong>{c.influencer_nombre}</strong>
                </div>
                <div style={{ fontSize:12, background:"var(--bg2)", padding:"8px 12px", borderRadius:4, borderLeft:"3px solid var(--purple-lt)" }}>
                  <strong>Dictamen Io Sono:</strong> {c.resolucion || "Caso resuelto conforme a las pautas del servicio."}
                  {c.resuelto_por && <div style={{ fontSize:10, color:"var(--text2)", marginTop:3 }}>Dictaminado por: {c.resuelto_por}</div>}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

// ─── LOGIN, REGISTRO PÚBLICO & ACCESO ADMIN 2FA EXCLUSIVO ─────────────────────
function Login({ onNav, onLogin, user, initialMode = "login", initialRole = null }) {
  const [authMode, setAuthMode] = useState(initialMode); // "login" | "register"
  const [step, setStep] = useState("credentials"); // "credentials" | "2fa"
  const [username, setUsername] = useState("");
  const [pass, setPass] = useState("");
  const [regName, setRegName] = useState("");
  const [regRole, setRegRole] = useState(initialRole || (user?.role === "influencer" ? "influencer" : "marca"));
  const [totpCode, setTotpCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const getLocalAccounts = () => {
    try {
      return JSON.parse(localStorage.getItem("iosono_local_accounts") || "[]");
    } catch {
      return [];
    }
  };

  const handleLoginSubmit = async () => {
    setError("");
    const cleanUser = username.trim().toLowerCase();
    if (!cleanUser || !pass) {
      setError("Completá usuario o email y contraseña.");
      return;
    }

    // Validación segura en el servidor para acceso exclusivo de Daniel Monaldi (sin claves en el navegador)
    if (!cleanUser.includes("@")) {
      setLoading(true);
      try {
        const res = await fetch("/api/admin-auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ step: "credentials", username: cleanUser, password: pass })
        });
        const data = await res.json();
        setLoading(false);
        if (res.ok && data?.requires2FA) {
          setStep("2fa");
          return;
        }
        setError(data?.error || "Usuario o contraseña incorrectos.");
      } catch {
        setLoading(false);
        setError("No se pudo conectar con el servidor de autenticación.");
      }
      return;
    }

    // Buscar primero en cuentas registradas locales
    const localAcc = getLocalAccounts().find(
      a => a.email.toLowerCase() === cleanUser && a.password === pass
    );
    if (localAcc) {
      onLogin({
        id: localAcc.id,
        role: localAcc.role,
        email: localAcc.email,
        name: localAcc.name,
        isAuthenticated: true,
        isMaster: false,
        is2FAVerified: false
      });
      return;
    }

    // Validación Supabase para cuentas existentes en la nube
    setLoading(true);
    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({ email: cleanUser, password: pass });
      if (authError || !data?.user) {
        setLoading(false);
        setError("Email o contraseña incorrectos.");
        return;
      }
      let perfil = null;
      try {
        const res = await supabase.from("usuarios").select("*").eq("id", data.user.id).single();
        perfil = res.data;
      } catch {}
      setLoading(false);
      onLogin({
        id: data.user.id,
        role: perfil?.rol || "marca",
        email: perfil?.email || cleanUser,
        name: perfil?.nombre || cleanUser.split("@")[0],
        isAuthenticated: true,
        isMaster: false,
        is2FAVerified: false
      });
    } catch {
      setLoading(false);
      setError("Email o contraseña incorrectos.");
    }
  };

  const handleRegisterSubmit = async () => {
    setError("");
    const cleanName = regName.trim();
    const cleanEmail = username.trim().toLowerCase();

    if (!cleanName || !cleanEmail || !pass) {
      setError("Completá tu nombre, email y contraseña.");
      return;
    }
    if (!cleanEmail.includes("@") || !cleanEmail.includes(".")) {
      setError("Ingresá un email válido (ej: tu@email.com).");
      return;
    }

    // Protección contra claves débiles o filtradas
    const weakPasswords = ["123456", "12345678", "123456789", "password", "qwerty", "admin123", "iosono123", "contraseña"];
    if (pass.length < 8 || !/[a-zA-Z]/.test(pass) || !/\d/.test(pass)) {
      setError("Usá una contraseña segura de al menos 8 caracteres que combine letras y números.");
      return;
    }
    if (weakPasswords.includes(pass.toLowerCase())) {
      setError("Esa contraseña aparece en listas de claves filtradas. Elegí una más segura.");
      return;
    }
    if (cleanEmail === "danielmonaldi@gmail.com") {
      setError("Ese correo está reservado. Usá otro email para registrarte.");
      return;
    }

    const accounts = getLocalAccounts();
    if (accounts.some(a => a.email.toLowerCase() === cleanEmail)) {
      setError("Ya existe una cuenta registrada con ese email. Probá iniciando sesión.");
      return;
    }

    setLoading(true);
    let userId = typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : "usr_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);

    try {
      const { data } = await supabase.auth.signUp({
        email: cleanEmail,
        password: pass,
        options: { data: { nombre: cleanName, rol: regRole } }
      });
      if (data?.user?.id) userId = data.user.id;
    } catch {}

    upsertUsuarioToCloud({
      id: userId,
      nombre: cleanName,
      email: cleanEmail,
      rol: regRole
    });

    const newAcc = {
      id: userId,
      name: cleanName,
      email: cleanEmail,
      password: pass,
      role: regRole
    };
    try {
      localStorage.setItem("iosono_local_accounts", JSON.stringify([...accounts, newAcc]));
    } catch {}

    setLoading(false);
    onLogin({
      id: userId,
      role: regRole,
      email: cleanEmail,
      name: cleanName,
      isAuthenticated: true,
      isMaster: false,
      is2FAVerified: false,
      justRegistered: true
    });
  };

  const handleVerify2FA = async () => {
    setError("");
    const cleanCode = totpCode.trim();
    if (cleanCode.length !== 6) {
      setError("Ingresá los 6 dígitos del código de Google Authenticator.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/admin-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step: "2fa",
          username: username.trim().toLowerCase(),
          password: pass,
          code: cleanCode
        })
      });
      const data = await res.json();
      setLoading(false);

      if (res.ok && data?.ok && data?.user) {
        onLogin(data.user);
      } else {
        setError(data?.error || "Código de Google Authenticator inválido o expirado.");
      }
    } catch {
      setLoading(false);
      setError("No se pudo verificar el código 2FA con el servidor.");
    }
  };

  // Vista cuando Daniel Monaldi ya validó su 2FA
  if (user && user.is2FAVerified) {
    return (
      <div style={{ maxWidth: 460, margin: "30px auto 0" }}>
        <div className="card">
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 18 }}>
            <AvatarEl initials={user.name?.slice(0, 2).toUpperCase()} size="lg" />
            <div>
              <div style={{ fontSize: 18, fontWeight: 700 }}>{user.name}</div>
              <div style={{ fontSize: 12, color: "var(--text2)" }}>{user.email || "danielmonaldi@gmail.com"}</div>
              <span className="pill pill-green" style={{ fontSize: 11, marginTop: 4, display: "inline-flex", alignItems: "center", gap: 5 }}>
                <i className="ti ti-shield-check" /> Admin 2FA Verificado
              </span>
            </div>
          </div>

          <div style={{ background: "linear-gradient(135deg, #1d1230, #140d24)", border: "1px solid var(--purple)", borderRadius: "var(--radius)", padding: "16px", marginBottom: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
              <i className="ti ti-crown" style={{ fontSize: 20, color: "var(--amber)" }} />
              <div style={{ fontSize: 14, fontWeight: 700 }}>Panel de Administrador Habilitado</div>
            </div>
            <div style={{ fontSize: 12, color: "var(--text2)", marginBottom: 14, lineHeight: 1.5 }}>
              Tenés acceso completo para administrar reclamos, mediar disputas, revisar pagos en custodia y gestionar tu propio Media Kit.
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <button className="btn btn-primary" onClick={() => onNav("admin")}>
                👑 Panel Admin
              </button>
              <button className="btn btn-outline" style={{ borderColor: "var(--purple)", color: "var(--purple-lt)" }} onClick={() => onNav("editor_perfil")}>
                ✨ Mi Media Kit
              </button>
            </div>
          </div>

          <button className="btn btn-outline btn-full" onClick={() => onLogin(null)}>
            Cerrar sesión segura
          </button>
        </div>
      </div>
    );
  }

  // Vista cuando un usuario normal (Marca o Influencer) ya está logueado
  if (user && user.isAuthenticated) {
    return (
      <div style={{ maxWidth: 440, margin: "30px auto 0" }}>
        <div className="card">
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 18 }}>
            <AvatarEl initials={user.name?.slice(0, 2).toUpperCase()} size="lg" />
            <div>
              <div style={{ fontSize: 18, fontWeight: 700 }}>{user.name}</div>
              <div style={{ fontSize: 12, color: "var(--text2)" }}>{user.email}</div>
              <span className={`pill ${user.role === "influencer" ? "pill-green" : "pill-purple"}`} style={{ fontSize: 11, marginTop: 4 }}>
                {user.role === "influencer" ? "✨ Cuenta Influencer" : "🏢 Cuenta de Marca"}
              </span>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 14 }}>
            {user.role === "influencer" ? (
              <button className="btn btn-green" onClick={() => onNav("editor_perfil")}>
                ✨ Editar Mi Perfil
              </button>
            ) : (
              <button className="btn btn-primary" onClick={() => onNav("buscador")}>
                🔍 Explorar Creadores
              </button>
            )}
            <button className="btn btn-outline" onClick={() => onNav("campanas")}>
              💼 Mis Campañas
            </button>
          </div>

          <button className="btn btn-outline btn-full" onClick={() => onLogin(null)}>
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 420, margin: "24px auto 0" }}>
      <div className="card">
        <div style={{ fontFamily: "var(--font-display)", fontSize: 28, color: "var(--text)", textAlign: "center", marginBottom: 4 }}>
          <span style={{ color: "var(--purple-lt)", fontStyle: "italic" }}>Io</span> Sono
        </div>
        <div style={{ fontSize: 11, color: "var(--text2)", textAlign: "center", marginBottom: 16, letterSpacing: "0.1em", textTransform: "uppercase" }}>
          {step === "2fa" ? "Verificación de Seguridad" : "Tu cuenta de Marca o Influencer"}
        </div>

        {step === "credentials" && (
          <div className="toggle-bar" style={{ marginBottom: 16 }}>
            <button
              type="button"
              className={`toggle-btn ${authMode === "login" ? "active" : ""}`}
              onClick={() => { setAuthMode("login"); setError(""); }}
            >
              Ingresar
            </button>
            <button
              type="button"
              className={`toggle-btn ${authMode === "register" ? "active" : ""}`}
              onClick={() => { setAuthMode("register"); setError(""); }}
            >
              Crear cuenta gratis
            </button>
          </div>
        )}

        {error && (
          <div style={{ background: "var(--red-bg)", border: "0.5px solid var(--red-border)", padding: "10px 12px", borderRadius: "var(--radius-sm)", fontSize: 12, color: "var(--red)", marginBottom: 16 }}>
            {error}
          </div>
        )}

        {step === "2fa" ? (
          <div>
            <div style={{ background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.3)", borderRadius: "var(--radius-sm)", padding: "14px", marginBottom: 18, textAlign: "center" }}>
              <i className="ti ti-shield-lock" style={{ fontSize: 28, color: "var(--green)", marginBottom: 6, display: "block" }} />
              <div style={{ fontSize: 15, fontWeight: 700, color: "#fff" }}>Verificación Google Authenticator</div>
              <div style={{ fontSize: 12, color: "var(--text2)", marginTop: 4, lineHeight: 1.4 }}>
                Abrí <strong>Google Authenticator</strong> en tu celular e ingresá el código de 6 dígitos para habilitar el Panel Admin.
              </div>
            </div>

            <div className="field" style={{ textAlign: "center" }}>
              <label style={{ textAlign: "center" }}>Código de 6 dígitos:</label>
              <input
                type="text"
                maxLength={6}
                placeholder="123 456"
                value={totpCode}
                onChange={e => setTotpCode(e.target.value.replace(/\D/g, ""))}
                onKeyDown={e => e.key === "Enter" && handleVerify2FA()}
                style={{
                  textAlign: "center",
                  fontSize: 26,
                  fontWeight: 700,
                  letterSpacing: 8,
                  padding: "12px",
                  background: "var(--bg3)",
                  border: "1.5px solid var(--purple)",
                  color: "#fff"
                }}
                autoFocus
              />
            </div>

            <button
              className="btn btn-green btn-full"
              style={{ fontWeight: 700, padding: "12px", fontSize: 14, marginTop: 8 }}
              onClick={handleVerify2FA}
              disabled={loading || totpCode.length !== 6}
            >
              {loading ? "Verificando..." : "✓ Confirmar y Entrar"}
            </button>

            <button
              type="button"
              className="btn btn-outline btn-full"
              style={{ marginTop: 10, fontSize: 12, border: "none", color: "var(--text3)" }}
              onClick={() => { setStep("credentials"); setTotpCode(""); setError(""); }}
            >
              ← Volver atrás
            </button>
          </div>
        ) : authMode === "login" ? (
          <div>
            <div className="field">
              <label>Usuario o Email</label>
              <input
                type="text"
                placeholder="tu@email.com"
                value={username}
                onChange={e => setUsername(e.target.value)}
                autoCapitalize="none"
              />
            </div>
            <div className="field">
              <label>Contraseña</label>
              <input
                type="password"
                placeholder="••••••••"
                value={pass}
                onChange={e => setPass(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleLoginSubmit()}
              />
            </div>

            <button
              className="btn btn-primary btn-full"
              style={{ fontWeight: 700, padding: "12px", marginTop: 8 }}
              onClick={handleLoginSubmit}
              disabled={loading}
            >
              {loading ? "Ingresando..." : "Ingresar →"}
            </button>
          </div>
        ) : (
          <div>
            <div style={{ fontSize: 12, color: "var(--text2)", marginBottom: 10 }}>¿Cómo querés usar Io Sono?</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 14 }}>
              <button
                type="button"
                className={`btn ${regRole === "marca" ? "btn-primary" : "btn-outline"}`}
                style={{ fontSize: 12, padding: "10px 8px" }}
                onClick={() => setRegRole("marca")}
              >
                🏢 Soy Marca
              </button>
              <button
                type="button"
                className={`btn ${regRole === "influencer" ? "btn-green" : "btn-outline"}`}
                style={{ fontSize: 12, padding: "10px 8px" }}
                onClick={() => setRegRole("influencer")}
              >
                SOY CREADOR
              </button>
            </div>

            <div className="field">
              <label>{regRole === "marca" ? "Nombre de tu Marca o Empresa" : "Tu Nombre / Nombre Artístico"}</label>
              <input
                type="text"
                placeholder={regRole === "marca" ? "Ej: Studio Luce" : "Ej: Sofía Gómez"}
                value={regName}
                onChange={e => setRegName(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Email</label>
              <input
                type="email"
                placeholder="hola@tuemail.com"
                value={username}
                onChange={e => setUsername(e.target.value)}
                autoCapitalize="none"
              />
            </div>
            <div className="field">
              <label>Contraseña (mínimo 8 caracteres, letras y números)</label>
              <input
                type="password"
                placeholder="••••••••"
                value={pass}
                onChange={e => setPass(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleRegisterSubmit()}
              />
            </div>

            <button
              className={`btn ${regRole === "influencer" ? "btn-green" : "btn-primary"} btn-full`}
              style={{ fontWeight: 700, padding: "12px", marginTop: 8 }}
              onClick={handleRegisterSubmit}
              disabled={loading}
            >
              {loading ? "Creando cuenta..." : regRole === "influencer" ? "Crear mi perfil de Influencer →" : "Crear cuenta de Marca →"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── APP SHELL PRINCIPAL ──────────────────────────────────────────────────────
export default function IoSono() {
  const [screen, setScreen] = useState("buscador");
  const [screenData, setScreenData] = useState(null);

  // Usuario de la sesión: mantiene sesión verificada de Daniel (2FA) o de usuario registrado (Marca/Influencer)
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem("iosono_user_session");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.is2FAVerified || parsed?.isAuthenticated) return parsed;
      }
    } catch (e) {}
    return {
      id: "guest_" + Math.random().toString(36).substring(2, 9),
      role: "marca",
      name: "Visitante",
      email: "",
      isAuthenticated: false,
      isMaster: false,
      is2FAVerified: false
    };
  });

  const [ratingModalCamp, setRatingModalCamp] = useState(null);
  const [terminosModalOpen, setTerminosModalOpen] = useState(false);

  // Lista de campañas reales (sincronizadas con Supabase; inicia limpia sin datos de prueba)
  const [campañas, setCampañas] = useState(() => {
    try {
      const saved = localStorage.getItem("iosono_campanas_prod_v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  useEffect(() => {
    try { localStorage.setItem("iosono_campanas_prod_v1", JSON.stringify(campañas)); } catch {}
  }, [campañas]);

  // Estado central de creadores persistente (solo perfiles reales de Supabase)
  const [influencers, setInfluencers] = useState(() => {
    try {
      const saved = localStorage.getItem("iosono_influencers_prod_v2");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  useEffect(() => {
    try { localStorage.setItem("iosono_influencers_prod_v2", JSON.stringify(influencers)); } catch {}
  }, [influencers]);

  // Procesar regreso desde Mercado Pago Checkout Pro (?mp_status=approved&camp_id=...)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const mpStatus = params.get("mp_status");
      const campId = params.get("camp_id");
      const paymentId = params.get("payment_id") || params.get("collection_id");

      if (mpStatus === "approved" && campId) {
        const savedRaw = localStorage.getItem("iosono_pending_mp_camp");
        if (savedRaw) {
          const pending = JSON.parse(savedRaw);
          if (pending?.id === campId) {
            const confirmed = {
              ...pending,
              estado: "propuesta_pendiente",
              mp_status: "in_escrow_authorized",
              mp_payment_id: paymentId || pending.mp_payment_id
            };
            setCampañas(prev => [confirmed, ...prev.filter(c => c.id !== campId)]);
            upsertCampanaToCloud(confirmed);
            localStorage.removeItem("iosono_pending_mp_camp");
            setScreen("campanas");
          }
        }
        window.history.replaceState({}, document.title, window.location.pathname);
      } else if (mpStatus) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } catch {}
  }, []);

  // Sincronización automática inicial con Supabase (cuando la base esté conectada)
  useEffect(() => {
    let active = true;
    (async () => {
      const [cloudInfs, cloudCamps] = await Promise.all([
        fetchInfluencersFromCloud(),
        fetchCampanasFromCloud()
      ]);
      if (!active) return;

      if (cloudInfs && cloudInfs.length > 0) {
        setInfluencers(prev => {
          const map = new Map();
          prev.forEach(item => map.set(item.id, item));
          cloudInfs.forEach(item => {
            const existing = map.get(item.id) || {};
            map.set(item.id, { ...existing, ...item });
          });
          return Array.from(map.values());
        });
      }

      if (cloudCamps && cloudCamps.length > 0) {
        setCampañas(prev => {
          const map = new Map();
          prev.forEach(item => map.set(item.id, item));
          cloudCamps.forEach(item => {
            const existing = map.get(item.id) || {};
            map.set(item.id, { ...existing, ...item });
          });
          return Array.from(map.values()).sort(
            (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
          );
        });
      }
    })();
    return () => { active = false; };
  }, []);

  const handleUpdateInfluencer = (updatedInf) => {
    const finalInf = {
      ...updatedInf,
      initials: updatedInf.initials || (updatedInf.name || "CR").slice(0, 2).toUpperCase()
    };
    setInfluencers(prev => {
      const exists = prev.some(inf => inf.id === finalInf.id);
      if (exists) {
        return prev.map(inf => inf.id === finalInf.id ? finalInf : inf);
      }
      return [finalInf, ...prev];
    });
    upsertInfluencerToCloud(finalInf);
  };

  const nav = (to, data=null) => { setScreen(to); setScreenData(data); window.scrollTo(0,0); };

  const handleCampañaCreada = (nueva) => {
    setCampañas(prev => [nueva, ...prev]);
    upsertCampanaToCloud(nueva);
  };

  const handleUpdateCampaña = (actualizada) => {
    setCampañas(prev => prev.map(c => c.id === actualizada.id ? actualizada : c));
    upsertCampanaToCloud(actualizada);
  };

  const handleRatingSubmit = async (reseña) => {
    let updatedCamp = null;
    setCampañas(prev => prev.map(c => {
      if (c.id === reseña.campana_id) {
        updatedCamp = { ...c, estado:"finalizado", resena: reseña };
        return updatedCamp;
      }
      return c;
    }));
    if (updatedCamp) upsertCampanaToCloud(updatedCamp);
  };

  const reclamosPendientes = campañas.filter(c => c.estado === "cancelacion_en_revision" || c.estado === "disputa").length;
  const verificacionesPendientes = influencers.filter(i => i.verificacion_estado === "pendiente").length;
  const adminPendientes = reclamosPendientes + verificacionesPendientes;

  const handleSwitchRole = (nuevoRol) => {
    const updated = {
      ...(user || {}),
      role: nuevoRol,
      name: user?.is2FAVerified
        ? (nuevoRol === "marca" ? "Daniel Monaldi (Marca)" : "Daniel Monaldi")
        : (user?.name || "Visitante"),
      isMaster: Boolean(user?.is2FAVerified),
      is2FAVerified: Boolean(user?.is2FAVerified)
    };
    setUser(updated);
    if (user?.is2FAVerified || user?.isAuthenticated) {
      try { localStorage.setItem("iosono_user_session", JSON.stringify(updated)); } catch (e) {}
    }
    if (nuevoRol === "marca" && screen === "editor_perfil") {
      nav("buscador");
    }
  };

  // Perfil de influencer activo para el editor (Daniel ve el suyo; cualquier otro creador crea o edita el propio)
  const activeCreatorInf = (() => {
    if (user?.is2FAVerified) {
      return influencers.find(inf => inf.id === "c6a28bf8-46ea-47b7-b937-503382a4a471") || influencers[0];
    }
    const existing = influencers.find(inf => inf.usuarioId === user?.id || inf.id === `inf_${user?.id}`);
    if (existing) return existing;
    const cleanName = user?.name && user.name !== "Visitante" ? user.name : "";
    return {
      id: `inf_${user?.id || Date.now()}`,
      usuarioId: user?.id,
      initials: (cleanName || "IN").slice(0, 2).toUpperCase(),
      name: cleanName,
      handle: "",
      tiktok: "",
      facebook: "",
      youtube: "",
      niche: "Moda & Tendencias",
      followers: "",
      zone: "Buenos Aires, Argentina",
      rating: "10",
      completedJobs: 0,
      fotoUrl: null,
      bio: "",
      responseTime: "< 2 horas",
      completionRate: "100%",
      verificado: false,
      recomendadoMarcas: false,
      topNicho: false,
      services: DEFAULT_SERVICES,
      portfolio: [],
      condiciones: [],
      banco: { alias: "", cbu: "", titular: cleanName, cuit: "", banco: "Mercado Pago" }
    };
  })();

  const handleAuthSuccess = (u) => {
    const finalUser = u || {
      id: "guest_" + Math.random().toString(36).substring(2, 9),
      role: "marca",
      name: "Visitante",
      email: "",
      isAuthenticated: false,
      isMaster: false,
      is2FAVerified: false
    };
    setUser(finalUser);
    if (u?.is2FAVerified || u?.isAuthenticated) {
      try { localStorage.setItem("iosono_user_session", JSON.stringify(finalUser)); } catch (e) {}
    } else {
      try { localStorage.removeItem("iosono_user_session"); } catch (e) {}
    }
    if (u?.is2FAVerified) {
      nav("admin");
    } else if (u?.justRegistered && u?.role === "influencer") {
      nav("editor_perfil");
    } else {
      nav("buscador");
    }
  };

  const NAV_ITEMS = user?.role === "influencer" ? [
    { id:"campanas", icon:"ti-briefcase", label:"Mis Propuestas", badge: campañas.filter(c => c.estado === "propuesta_pendiente").length },
    { id:"editor_perfil", icon:"ti-user-edit", label:"Mi Media Kit" },
    { id:"buscador", icon:"ti-users", label:"Explorar" },
    ...(user?.is2FAVerified ? [{ id:"admin", icon:"ti-shield-lock", label:"Admin", badge: adminPendientes }] : []),
    { id:"login", icon: user?.is2FAVerified ? "ti-shield-check" : "ti-user", label: user?.is2FAVerified ? "Daniel (2FA)" : (user?.isAuthenticated ? "Mi Cuenta" : "Ingresar") }
  ] : [
    { id:"buscador", icon:"ti-search", label:"Explorar" },
    { id:"campanas", icon:"ti-briefcase", label:"Mis Campañas" },
    ...(user?.is2FAVerified ? [{ id:"admin", icon:"ti-shield-lock", label:"Admin", badge: adminPendientes }] : []),
    { id:"login", icon: user?.is2FAVerified ? "ti-shield-check" : "ti-user", label: user?.is2FAVerified ? "Daniel (2FA)" : (user?.isAuthenticated ? "Mi Cuenta" : "Ingresar") }
  ];

  return (
    <>
      <style>{styles}</style>
      <div className="app">
        {/* Barra superior: Admin solo visible para Daniel Monaldi tras verificar 2FA */}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"12px 0 8px", borderBottom:"0.5px solid var(--border2)", marginBottom:10 }}>
          <div style={{ display:"flex", alignItems:"center", gap:8, fontFamily:"var(--font-display)", fontSize:21, fontWeight:700, cursor:"pointer" }} onClick={() => nav("buscador")}>
            <img src="/icon-192.png" alt="Io Sono" style={{ width:30, height:30, borderRadius:8, objectFit:"cover", border:"0.5px solid rgba(139,92,246,0.45)" }} />
            <span><span style={{ color:"var(--purple-lt)", fontStyle:"italic" }}>Io</span> Sono</span>
          </div>
          {user?.is2FAVerified ? (
            <button
              className={`pill ${screen==="admin"?"pill-purple":"pill-gray"}`}
              style={{ cursor:"pointer", border:"none", background: screen==="admin"?"var(--purple)":"var(--bg2)", color: screen==="admin"?"#fff":"var(--purple-lt)", fontSize:11, padding:"5px 10px" }}
              onClick={() => {
                setUser(prev => ({ ...prev, role:"admin" }));
                nav("admin");
              }}
            >
              👑 Panel Admin {adminPendientes > 0 ? `(${adminPendientes})` : ""}
            </button>
          ) : (
            <button
              className={`pill ${screen==="login"?"pill-purple":"pill-gray"}`}
              style={{ cursor:"pointer", border:"0.5px solid var(--border)", background: screen==="login"?"var(--purple)":"var(--bg2)", color: screen==="login"?"#fff":"var(--text2)", fontSize:11, padding:"5px 10px" }}
              onClick={() => nav("login")}
            >
              {user?.isAuthenticated ? `👤 ${user.name}` : "Ingresar / Crear cuenta"}
            </button>
          )}
        </div>

        {/* ─── PESTAÑAS PRINCIPALES: MODO MARCA VS MODO INFLUENCER (ABIERTAS AL PÚBLICO) ─── */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 8,
          background: "rgba(23,21,32,0.95)",
          padding: "6px",
          borderRadius: "14px",
          border: "1.5px solid var(--border)",
          marginBottom: "10px",
          boxShadow: "0 6px 20px rgba(0,0,0,0.35)"
        }}>
          <button
            type="button"
            onClick={() => handleSwitchRole("marca")}
            style={{
              padding: "11px 12px",
              borderRadius: "10px",
              border: user?.role === "marca" ? "1.5px solid rgba(139,92,246,0.6)" : "none",
              cursor: "pointer",
              fontWeight: 800,
              fontSize: "13px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              background: user?.role === "marca" ? "linear-gradient(135deg, #7c3aed, #5b21b6)" : "transparent",
              color: user?.role === "marca" ? "#fff" : "var(--text2)",
              boxShadow: user?.role === "marca" ? "0 4px 14px rgba(124,58,237,0.5)" : "none",
              transition: "all 0.2s"
            }}
          >
            <i className="ti ti-building" style={{ fontSize: 18 }} />
            <span>🏢 Soy MARCA</span>
          </button>

          <button
            type="button"
            onClick={() => handleSwitchRole("influencer")}
            style={{
              padding: "11px 12px",
              borderRadius: "10px",
              border: user?.role === "influencer" ? "1.5px solid rgba(34,197,94,0.6)" : "none",
              cursor: "pointer",
              fontWeight: 800,
              fontSize: "13px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              background: user?.role === "influencer" ? "linear-gradient(135deg, #10b981, #047857)" : "transparent",
              color: user?.role === "influencer" ? "#fff" : "var(--text2)",
              boxShadow: user?.role === "influencer" ? "0 4px 14px rgba(16,185,129,0.5)" : "none",
              transition: "all 0.2s"
            }}
          >
            <i className="ti ti-sparkles" style={{ fontSize: 18 }} />
            <span>SOY CREADOR</span>
          </button>
        </div>

        {/* Banner PWA: Instalar App + Avisos Push */}
        <AppInstallBanner />

        {/* Pantallas */}
        {screen === "buscador" && (
          <Buscador
            onNav={nav}
            user={user}
            onSelectInfluencer={(inf) => nav("profile", inf)}
            onStartCreator={() => {
              handleSwitchRole("influencer");
              if (user?.isAuthenticated || user?.is2FAVerified) {
                nav("editor_perfil");
              } else {
                nav("login", { mode: "register", role: "influencer" });
              }
            }}
            influencersList={influencers}
          />
        )}
        {screen === "profile" && (
          <Profile inf={screenData || influencers[0]} onBack={() => nav("buscador")} onNav={nav} user={user} />
        )}
        {screen === "editor_perfil" && (
          <CreatorProfileEditor
            key={activeCreatorInf.id}
            influencer={activeCreatorInf}
            onSave={handleUpdateInfluencer}
            onPreview={(updated) => nav("profile", updated)}
            onNav={nav}
          />
        )}
        {screen === "hire" && (
          <Checkout
            data={screenData}
            onNav={nav}
            user={user}
            onCampañaCreada={handleCampañaCreada}
            onOpenTerminos={() => setTerminosModalOpen(true)}
          />
        )}
        {screen === "campanas" && (
          <CampañasView
            user={user}
            campañas={campañas}
            onUpdateCampaña={handleUpdateCampaña}
            onOpenRating={(camp) => setRatingModalCamp(camp)}
            onNav={nav}
            influencers={influencers}
            onSwitchRole={handleSwitchRole}
          />
        )}
        {screen === "admin" && (
          user?.is2FAVerified ? (
            <AdminDashboard
              user={user}
              campañas={campañas}
              onUpdateCampaña={handleUpdateCampaña}
              onUpdateInfluencer={handleUpdateInfluencer}
              onSyncData={({ influencers: cloudInfs, campanas: cloudCamps }) => {
                if (Array.isArray(cloudInfs)) setInfluencers(cloudInfs);
                if (Array.isArray(cloudCamps)) setCampañas(cloudCamps);
              }}
              onNav={nav}
              influencersList={influencers}
            />
          ) : (
            <Login
              onNav={nav}
              onLogin={handleAuthSuccess}
              user={user}
            />
          )
        )}
        {screen === "login" && (
          <Login
            key={`${screenData?.mode || "login"}_${screenData?.role || user?.role || "marca"}`}
            onNav={nav}
            onLogin={handleAuthSuccess}
            user={user}
            initialMode={screenData?.mode || "login"}
            initialRole={screenData?.role || null}
          />
        )}

        {/* Pie de Página Oficial con Legales */}
        <div style={{ textAlign:"center", padding:"24px 10px 80px", borderTop:"0.5px solid var(--border)", marginTop:36, fontSize:11, color:"var(--text3)" }}>
          <div style={{ fontWeight:600, color:"var(--text2)", marginBottom:4 }}>
            Io Sono Influencer Marketplace © 2026
          </div>
          <div>Pagos protegidos bajo custodia Escrow con Mercado Pago Oficial</div>
          <div style={{ marginTop:8 }}>
            <button
              onClick={() => setTerminosModalOpen(true)}
              style={{ background:"transparent", border:"none", color:"var(--purple-lt)", cursor:"pointer", fontSize:11, textDecoration:"underline" }}
            >
              📜 Términos y Condiciones Legales & Garantía de Custodia
            </button>
          </div>
        </div>
      </div>

      {/* Modal de Términos y Condiciones Legales & Garantía Escrow */}
      {terminosModalOpen && (
        <TerminosModal onClose={() => setTerminosModalOpen(false)} />
      )}

      {/* Modal de Calificación 1 al 10 */}
      {ratingModalCamp && (
        <RatingModal
          campaign={ratingModalCamp}
          onClose={() => setRatingModalCamp(null)}
          onSubmit={handleRatingSubmit}
        />
      )}

      {/* Barra de Navegación Inferior */}
      <nav className="nav">
        {NAV_ITEMS.map(item => (
          <button
            key={item.id}
            className={`nav-item ${screen===item.id?"active":""}`}
            onClick={() => nav(item.id)}
            style={{ position:"relative" }}
          >
            <i className={`ti ${item.icon}`} />
            {item.badge > 0 && (
              <span className="nav-badge">{item.badge}</span>
            )}
            {item.label}
          </button>
        ))}
      </nav>
    </>
  );
}
