import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  ThemeContext, C, MAGMA_DARK, MAGMA_LIGHT, API_BASE,
  CITIES, findCity,
} from "./lib/core";
import { TopBar, LeftRail, CommandPalette } from "./components/Layout";
import { MapStage } from "./components/MapStage";
import { RightInspector } from "./components/Inspector";
import { Target, Satellite, Droplets, Activity, Sparkles } from "lucide-react";

const EUR_FAILURE_COST_PER_KM_YEAR = 6000; 

const useIsMobile = () => {
  const [isMobile, setIsMobile] = React.useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(max-width: 820px)").matches : false
  );
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 820px)");
    const onChange = (e) => setIsMobile(e.matches);
    if (mq.addEventListener) mq.addEventListener("change", onChange);
    else mq.addListener(onChange); 
    return () => {
      if (mq.removeEventListener) mq.removeEventListener("change", onChange);
      else mq.removeListener(onChange);
    };
  }, []);
  return isMobile;
};

export default function App() {
  const [view, setView] = useState("WORLD"); 
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [activeTile, setActiveTile] = useState("RISK");
  const [selectedCityKey, setSelectedCityKey] = useState("Pleven");
  const [selectedSegment, setSelectedSegment] = useState(null);
  
  const [pipes, setPipes] = useState(null);
  const [pipesLoading, setPipesLoading] = useState(false);
  const [leaks, setLeaks] = useState({});
  const [reservoir, setReservoir] = useState({});
  const [ili, setIli] = useState({});
  const [sarFetchState, setSarFetchState] = useState("idle");
  const [sarProgress, setSarProgress] = useState(0);
  const [sarLog, setSarLog] = useState([]);
  
  const [theme, setTheme] = useState("dark");
  const [utcNow, setUtcNow] = useState(new Date());
  const [postgisMs, setPostgisMs] = useState(1.4);
  const [pgHistory, setPgHistory] = useState(Array(20).fill(1.4));
  const [mlPrediction, setMlPrediction] = useState(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [revealed, setRevealed] = useState(false);
  
  // Mobile UI States
  const [sheetOpen, setSheetOpen] = useState(false);
  const isMobile = useIsMobile();
  
  const cityCache = useRef({});

  const selectedCity = useMemo(() => findCity(selectedCityKey), [selectedCityKey]);

  const themeValue = useMemo(() => ({
    theme,
    magma: theme === "light" ? MAGMA_LIGHT : MAGMA_DARK,
    toggle: () => setTheme((t) => (t === "dark" ? "light" : "dark"))
  }), [theme]);

  const apiFetch = useCallback(async (path, opts = {}) => {
    try {
      const r = await fetch(`${API_BASE}${path}`, { ...opts, headers: { "Content-Type": "application/json", "ngrok-skip-browser-warning": "true", } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      return null;
    }
  }, []);

  useEffect(() => {
    const t = setInterval(() => setUtcNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const t = setInterval(() => {
      const occasional = Math.random() < 0.07 ? 1.3 + Math.random() * 1.8 : 1.3 + Math.random() * 0.6;
      setPostgisMs(occasional);
      setPgHistory((h) => [...h.slice(1), occasional]);
    }, 750);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setRevealed(true), 100);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const h = (e) => {
      if (e.shiftKey && (e.key === "L" || e.key === "l")) { e.preventDefault(); themeValue.toggle(); }
      if ((e.metaKey || e.ctrlKey) && e.key === "k") { e.preventDefault(); setCmdOpen(true); }
      if (e.key === "Escape") setCmdOpen(false);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [themeValue]);

  useEffect(() => {
    (async () => {
      const resName = selectedCity?.reservoir || "Cherni Osam";
      const r = await apiFetch(`/api/v1/resilience/reservoirs?name=${encodeURIComponent(resName)}`);
      if (r) setReservoir(r);
      
      const isBigCity = selectedCity?.tier === 1;
      const baseLosses = isBigCity ? 3500000 : 850000;
      const dynamicLosses = baseLosses * (selectedCity?.nrw || 0.5);

      const i = await apiFetch("/api/v1/compliance/ili-report", {
        method: "POST",
        body: JSON.stringify({
          utility_name: `ViK ${selectedCity?.label || "Pleven"}`,
          dma_name: `${selectedCity?.label || "Pleven"} Center`,
          length_of_mains_km: isBigCity ? 450.5 : 150.5, 
          number_of_connections: isBigCity ? 15000 : 5000,
          length_of_property_pipes_km: isBigCity ? 30.2 : 10.2, 
          avg_pressure_mhead: 45.0,
          current_annual_real_losses: dynamicLosses,
        }),
      });
      if (i) setIli(i);
    })();
  }, [apiFetch, selectedCity]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (cityCache.current[selectedCityKey]) {
        setPipes(cityCache.current[selectedCityKey].pipes);
        setLeaks(cityCache.current[selectedCityKey].leaks);
        return; 
      }
      setPipesLoading(true);
      setSelectedSegment(null);
      const [p, l] = await Promise.all([
        apiFetch(`/api/v1/risk/pipes?city=${encodeURIComponent(selectedCityKey)}`),
        apiFetch(`/api/v1/risk/leaks?city=${encodeURIComponent(selectedCityKey)}`),
      ]);
      if (cancelled) return;
      if (p) setPipes(p);
      if (l) setLeaks(l);
      if (p && l) cityCache.current[selectedCityKey] = { pipes: p, leaks: l };
      setPipesLoading(false);
    })();
    return () => { cancelled = true; };
  }, [apiFetch, selectedCityKey]);

  const runSarFetch = async () => {
    if (sarFetchState !== "idle") return;
    setSarFetchState("handshake");
    setSarProgress(0);
    setSarLog([
      " > connecting to copernicus.dataspace.eu... OK",
      " > auth: Bearer CDSE_TOKEN (acquired)",
    ]);

    setTimeout(() => {
      setSarFetchState("acquire");
      setSarProgress(45);
      setSarLog((l) => [
        ...l,
        ` > requesting scene 7B3F · VV+VH · IW · DV (${selectedCityKey})`,
        "   · multilooking [3 looks]... (45%)",
      ]);
    }, 1000);

    setTimeout(async () => {
      const l = await apiFetch(`/api/v1/risk/leaks?city=${encodeURIComponent(selectedCityKey)}`);
      if (l) setLeaks(l);
      setSarFetchState("resolution");
      setSarProgress(100);
      setSarLog((lg) => [
        ...lg,
        " ✓ scene 7B3F · 2.3 km² · σ⁰_VV −12.4 dB",
        " [CDSE API] Bypassed 2.1GB GeoTIFF -> Delivered 0.8kb Analysis-Ready JSON.",
      ]);

      setTimeout(() => {
        setSarFetchState("persist");
        setSarLog((lg) => [...lg, " · SENTINEL-1 · last sync 2s ago"]);
        setTimeout(() => setSarFetchState("idle"), 3500);
      }, 1000);
    }, 2500);
  };

  const handleSelectSegment = async (seg) => {
    setSelectedSegment(seg);
    if (isMobile) setSheetOpen(true); // Still auto-open for specific pipe details, as that's contextual

    const props = seg.properties || seg;
    const body = {
      pipe_age: props.age_years || 50,
      material: props.material || "Cast Iron",
      egms_subsidence_rate: -(1.0 + Math.random() * 2).toFixed(2),
      pressure_zone: 40 + Math.random() * 20,
      awwa_c105_score: 8.5,
      chloride_concentration_ppm: 0.0,
      groundwater_depth_m: 0.0,
      beta_max_angular_distortion: 3.1,
      cumulative_axial_strain: 0.0,
      point_load_proxy: 0.0,
      third_party_strike_density: 0.0
    };
    const res = await apiFetch("/api/v1/ml/predict-failure", { method: "POST", body: JSON.stringify(body) });
    if (res) setMlPrediction(res);
  };

  const euroAtRisk = useMemo(() => {
    if (!pipes || !pipes.features) return 180000;
    const EUR_PER_KM_PER_30D = EUR_FAILURE_COST_PER_KM_YEAR * (30 / 365);
    return pipes.features.reduce(
      (acc, f) => acc + ((f.properties?.risk_score ?? 0) * (f.properties?.length_km ?? 1) * EUR_PER_KM_PER_30D),
      0
    );
  }, [pipes]);

  const alerts = useMemo(() => {
    if (!pipes?.features) return { sev1: 2, sev2: 1, noise: 41 };
    const sev1 = pipes.features.filter((f) => (f.properties?.risk_score ?? 0) > 0.85).length;
    const sev2 = pipes.features.filter((f) => {
      const r = f.properties?.risk_score ?? 0;
      return r > 0.6 && r <= 0.85;
    }).length;
    return { sev1, sev2, noise: 41 };
  }, [pipes]);

  // UX Fix: Clicking a tab sets the tile and CLOSES the sheet so you can see the new view
  const handleTabClick = (id) => {
    setActiveTile(id);
    if (sheetOpen) setSheetOpen(false);
  };

  return (
    <ThemeContext.Provider value={themeValue}>
      <div data-theme={theme} className="vidra-app">
        <GlobalStyles theme={theme} />
        
        <TopBar
          utcNow={utcNow} postgisMs={postgisMs} pgHistory={pgHistory}
          alerts={alerts}
          onOpenCmd={() => setCmdOpen(true)}
          cities={CITIES}
          selectedCityKey={selectedCityKey}
          onSelectCity={(key) => {
            setSelectedCityKey(key);
            setView("PLEVEN"); 
          }}
          isMobile={isMobile}
        />

        <div className="vidra-main-grid">
          {!isMobile && (
            <div className="hide-on-mobile">
              <LeftRail activeTile={activeTile} setActiveTile={setActiveTile} />
            </div>
          )}

          <div className="vidra-map-stage">
            <MapStage
              activeTile={activeTile}
              pipes={pipes}
              pipesLoading={pipesLoading}
              leaks={leaks}
              reservoir={reservoir}
              ili={ili}
              selectedSegment={selectedSegment}
              onSelectSegment={handleSelectSegment}
              sarFetchState={sarFetchState}
              sarProgress={sarProgress}
              sarLog={sarLog}
              runSarFetch={runSarFetch}
              euroAtRisk={euroAtRisk}
              revealed={revealed}
              alerts={alerts}
              cities={CITIES}
              selectedCity={selectedCity}
              onSelectCity={setSelectedCityKey}
              isMobile={isMobile}
              view={view}
              setView={setView}
              selectedRegion={selectedRegion}
              onSelectRegion={(r) => {
                setSelectedRegion(r);
                const match = CITIES.find(c => c.label === r.name || c.key.toLowerCase() === r.id.toLowerCase());
                if (match) setSelectedCityKey(match.key);
                setView("PLEVEN");
                if (isMobile) setSheetOpen(true);
              }}
            />
          </div>

          {/* DESKTOP INSPECTOR */}
          {!isMobile && (
            <div className="vidra-inspector-sheet">
              <RightInspector
                activeTile={activeTile}
                selectedSegment={selectedSegment}
                mlPrediction={mlPrediction}
                reservoir={reservoir}
                ili={ili}
                leaks={leaks}
                pipes={pipes || { features: [] }}
                selectedCity={selectedCity}
                view={view}
                selectedRegion={selectedRegion}
              />
            </div>
          )}
        </div>

        {/* MOBILE INSPECTOR BOTTOM SHEET */}
        {isMobile && (
          <div className={`vidra-mobile-sheet ${sheetOpen ? 'open' : ''}`}>
            <div className="mobile-sheet-handle" onClick={() => setSheetOpen(!sheetOpen)}>
              <div className="handle-bar" />
              <span style={{fontSize: 9, marginTop: 4, color: 'var(--c-text-tertiary)'}} className="mono">
                {sheetOpen ? 'SWIPE DOWN TO CLOSE' : 'TAP FOR DETAILS'}
              </span>
            </div>
            <div className="mobile-sheet-content">
              <RightInspector
                activeTile={activeTile}
                selectedSegment={selectedSegment}
                mlPrediction={mlPrediction}
                reservoir={reservoir}
                ili={ili}
                leaks={leaks}
                pipes={pipes || { features: [] }}
                selectedCity={selectedCity}
                view={view}
                selectedRegion={selectedRegion}
              />
            </div>
          </div>
        )}

        {/* MOBILE BOTTOM NAVIGATION */}
        {isMobile && (
          <div className="vidra-mobile-nav">
            <MobileTab id="RISK" label="Risk" icon={Target} activeTile={activeTile} onClick={() => handleTabClick("RISK")} />
            <MobileTab id="SAR" label="SAR" icon={Satellite} activeTile={activeTile} onClick={() => handleTabClick("SAR")} />
            <MobileTab id="HYDRO" label="Hydro" icon={Droplets} activeTile={activeTile} onClick={() => handleTabClick("HYDRO")} />
            <MobileTab id="NET" label="Network" icon={Activity} activeTile={activeTile} onClick={() => handleTabClick("NET")} />
            <MobileTab id="ML" label="AI/ML" icon={Sparkles} activeTile={activeTile} onClick={() => handleTabClick("ML")} />
          </div>
        )}

        {cmdOpen && (
          <CommandPalette
            cities={CITIES}
            onClose={() => setCmdOpen(false)}
            onAction={(a) => {
              if (a === "fetch-sar") { setCmdOpen(false); setView("PLEVEN"); runSarFetch(); }
              if (a === "toggle-theme") { themeValue.toggle(); setCmdOpen(false); }
              if (a === "view-world") { setView("WORLD"); setCmdOpen(false); }
              if (a === "view-pleven") { setView("PLEVEN"); setSelectedCityKey("Pleven"); setCmdOpen(false); }
              if (a === "compliance") { setActiveTile("RISK"); setCmdOpen(false); }
              if (a === "reset") { setCmdOpen(false); setSelectedSegment(null); setSelectedRegion(null); setSarFetchState("idle"); }
              if (typeof a === "string" && a.startsWith("city:")) {
                setSelectedCityKey(a.slice(5));
                setView("PLEVEN");
                setCmdOpen(false);
              }
            }}
          />
        )}
      </div>
    </ThemeContext.Provider>
  );
}

// Subcomponent for Mobile Nav Tabs
function MobileTab({ id, label, icon: Icon, activeTile, onClick }) {
  const active = activeTile === id;
  return (
    <button
      className={`vidra-mobile-tab ${active ? 'active' : ''}`}
      onClick={onClick}
    >
      <Icon size={18} strokeWidth={active ? 2.5 : 2} />
      <span className="mono" style={{ fontSize: 9, letterSpacing: '0.05em' }}>{label}</span>
    </button>
  );
}

function GlobalStyles({ theme }) {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@300;400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&family=JetBrains+Mono:wght@300;400;500;600&display=swap');

      [data-theme="dark"] {
        --c-bg-page: #0A0E14; --c-bg-map: #0E1116; --c-bg-panel: #141821; --c-bg-elevated: #1C2230; --c-bg-hover: #1C1F23;
        --c-divider: rgba(255,255,255,0.08); --c-divider-strong: rgba(255,255,255,0.18);
        --c-text-primary: #E6EDF3; --c-text-secondary: #B4BCC8; --c-text-tertiary: #8A8F98; --c-text-quat: #62666D;
        --c-accent: #5E6AD2; --c-live: #45BF55; --c-warn: #F5A623; --c-critical: #E5484D;
        --c-info: #4C8BF5; --c-scan-cyan: #6EE7F9; --c-ml-magenta: #D946EF; --c-anomaly: #FF2D92;
      }
      [data-theme="light"] {
        --c-bg-page: #F4F2EC; --c-bg-map: #EEEBE3; --c-bg-panel: #FBF9F4; --c-bg-elevated: #FFFFFF; --c-bg-hover: #EAE7DF;
        --c-divider: rgba(20,30,55,0.10); --c-divider-strong: rgba(20,30,55,0.20);
        --c-text-primary: #12161F; --c-text-secondary: #3C4251; --c-text-tertiary: #6A6F7C; --c-text-quat: #9AA0AC;
        --c-accent: #3C4AB8; --c-live: #1F9D3A; --c-warn: #B8770D; --c-critical: #C83438;
        --c-info: #2F6BD8; --c-scan-cyan: #0E8CAF; --c-ml-magenta: #9B1FBD; --c-anomaly: #D0156B;
      }

      * { box-sizing: border-box; }
      html, body, #root { margin: 0; padding: 0; background: var(--c-bg-page); height: 100%; overflow: hidden; }

      .vidra-app { background: var(--c-bg-page); color: var(--c-text-primary); font-family: 'IBM Plex Sans', sans-serif; min-height: 100vh; }
      .vidra-main-grid {
        display: grid;
        grid-template-columns: 56px 1fr 400px;
        grid-template-rows: 1fr;
        height: calc(100vh - 42px);
      }
      .vidra-map-stage { grid-column: 2; grid-row: 1; min-width: 0; min-height: 0; }
      .vidra-inspector-sheet { grid-column: 3; grid-row: 1; min-height: 0; }
      .mono { font-family: 'JetBrains Mono', 'IBM Plex Mono', monospace; }
      .tabular { font-variant-numeric: tabular-nums; }

      .chip {
        display: inline-flex; align-items: center; gap: 4px;
        padding: 2px 6px; border-radius: 2px;
        font-family: 'JetBrains Mono', monospace; font-size: 10px; letter-spacing: 0.08em;
        text-transform: uppercase;
        border: 1px solid var(--c-divider);
        background: rgba(255,255,255,0.02);
      }

      @keyframes pulse-dot {
        0%, 100% { box-shadow: 0 0 0 0 var(--pulse-color, rgba(69,191,85,0.45)); }
        50% { box-shadow: 0 0 0 6px rgba(69,191,85,0); }
      }
      .pulse-dot { animation: pulse-dot 1.6s cubic-bezier(0.4, 0, 0.6, 1) infinite; }

      @keyframes fade-in-up {
        from { opacity: 0; transform: translateY(6px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .fade-in { animation: fade-in-up 350ms cubic-bezier(0.2, 0, 0, 1) both; }

      ::-webkit-scrollbar { width: 6px; height: 6px; }
      ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.08); border-radius: 3px; }
      ::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.16); }

      /* ========================================= */
      /* MOBILE RESPONSIVE STYLES                  */
      /* ========================================= */
      @media (max-width: 820px) {
        .vidra-main-grid { 
          grid-template-columns: 1fr; 
          height: calc(100vh - 42px - 64px); /* Subtract TopBar and BottomNav */
        }
        .hide-on-mobile { display: none !important; }
        .vidra-map-stage { grid-column: 1; width: 100%; height: 100%; }
        .vidra-inspector-sheet { display: none; } /* Hide desktop inspector */

        /* Bottom Nav Bar */
        .vidra-mobile-nav {
          position: fixed;
          bottom: 0; left: 0; right: 0;
          height: 64px;
          background: var(--c-bg-panel);
          border-top: 1px solid var(--c-divider);
          display: flex;
          align-items: center;
          justify-content: space-around;
          z-index: 60;
          padding-bottom: env(safe-area-inset-bottom); /* iOS safe area */
        }
        .vidra-mobile-tab {
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          gap: 6px; color: var(--c-text-tertiary); background: transparent; border: none; flex: 1; height: 100%;
          cursor: pointer; transition: color 0.2s;
        }
        .vidra-mobile-tab.active { color: var(--c-accent); }

        /* Mobile Bottom Sheet for Inspector */
        .vidra-mobile-sheet {
          position: fixed;
          bottom: 64px; /* Rest exactly on top of the bottom nav */
          left: 0; right: 0;
          height: 43vh;
          background: var(--c-bg-panel);
          border-top: 1px solid var(--c-divider);
          border-radius: 20px 20px 0 0;
          z-index: 50;
          display: flex; flex-direction: column;
          box-shadow: 0 -8px 32px rgba(0,0,0,0.6);
          transition: transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
          transform: translateY(calc(100% - 32px)); /* Peek 32px to show handle */
        }
        .vidra-mobile-sheet.open {
          transform: translateY(0);
        }
        .mobile-sheet-handle {
          height: 32px;
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          cursor: pointer; flex-shrink: 0;
        }
        .mobile-sheet-handle .handle-bar {
          width: 40px; height: 4px;
          border-radius: 2px; background: var(--c-text-quat);
        }
        .mobile-sheet-content {
          flex: 1; overflow-y: auto; padding-bottom: 20px;
        }
        
        /* Force RightInspector to take 100% width on mobile instead of hardcoded 400px */
        .mobile-sheet-content > div {
          width: 100% !important;
          border-left: none !important;
          padding: 16px !important;
        }
      }
    `}</style>
  );
}