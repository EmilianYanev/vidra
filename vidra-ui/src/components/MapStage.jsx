import React, { useState, useRef, useEffect, useMemo } from "react";
import Map, { Source, Layer, Marker, Popup, NavigationControl } from 'react-map-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { C, FONTS, useTheme, magmaColor, fmt } from "../lib/core";
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from "recharts";
import { Satellite, Radar } from "lucide-react";

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;

const REGIONS = [
  { id: "pleven", name: "Pleven", country: "BG", flag: "🇧🇬", lat: 43.4170, lng: 24.6151, tier: 0, nrw: 0.61, risk: 0.92, sensors: ["S1", "S2", "EGMS"], rationale: "60%+ NRW. ILI 7.43 against EU threshold 2.0.", actions: "Sentinel-1 leak pre-localisation across Cast Iron + Asbestos Cement mains." },
  { id: "london", name: "London", country: "GB", flag: "🇬🇧", lat: 51.5074, lng: -0.1278, tier: 1, nrw: 0.24, risk: 0.71, sensors: ["S1-InSAR"], rationale: "Thames Water — Victorian-era cast iron.", actions: "Sentinel-1 InSAR for sub-pavement ground movement." },
  { id: "sicily", name: "Sicily", country: "IT", flag: "🇮🇹", lat: 37.5993, lng: 14.0154, tier: 1, nrw: 0.40, risk: 0.78, sensors: ["S2-NDVI", "S1"], rationale: "~40% NRW. Recurring drought.", actions: "Sentinel-2 NDVI to detect rural aqueduct leaks." },
  { id: "sofia", name: "Sofia", country: "BG", flag: "🇧🇬", lat: 42.6977, lng: 23.3219, tier: 0, nrw: 0.55, risk: 0.78, sensors: ["S1", "S2"], rationale: "Capital network.", actions: "Large transmission main monitoring." },
  { id: "andalusia", name: "Andalusia", country: "ES", flag: "🇪🇸", lat: 37.3891, lng: -5.9845, tier: 1, nrw: 0.25, risk: 0.82, sensors: ["S2"], rationale: "Historic drought.", actions: "Monitor reservoirs and large irrigation aqueducts." },
];

export function MapStage({
  activeTile, pipes, pipesLoading, leaks, reservoir, ili,
  selectedSegment, onSelectSegment,
  sarFetchState, sarProgress, sarLog, runSarFetch,
  euroAtRisk, revealed, selectedCity, onSelectCity,
  view, setView, selectedRegion, onSelectRegion, isMobile
}) {
  if (activeTile === "HYDRO") {
    return <HydroDashboard reservoir={reservoir} selectedCity={selectedCity} />;
  }
  if (activeTile === "NET") {
    return <NetworkDashboard pipes={pipes} pipesLoading={pipesLoading} selectedCity={selectedCity} />;
  }
  if (activeTile === "ML") {
    return <MLDashboard selectedSegment={selectedSegment} pipes={pipes} selectedCity={selectedCity} />;
  }

  const isWorld = view === "WORLD";

  return (
    <div style={{ position: "relative", background: C.bgMap, overflow: "hidden", borderBottom: `1px solid ${C.divider}`, height: '100%' }}>
      <ViewToggle view={view} setView={setView} isMobile={isMobile} />
      
      {/* Pass isMobile to responsive components */}
      {!isWorld && <SentinelFetchChip state={sarFetchState} progress={sarProgress} log={sarLog} onRun={runSarFetch} isMobile={isMobile} />}
      {!isWorld && <HeroKPIRow euroAtRisk={euroAtRisk} revealed={revealed} isMobile={isMobile} />}

      <div style={{ padding: "0px", position: "relative", height: "100%" }}>
        <NetworkCanvas
          view={view}
          activeTile={activeTile}
          pipes={pipes} pipesLoading={pipesLoading} leaks={leaks}
          onSelectSegment={onSelectSegment} selectedSegment={selectedSegment} 
          selectedCity={selectedCity}
          onSelectRegion={onSelectRegion}
          isMobile={isMobile}
        />
      </div>
    </div>
  );
}

function ViewToggle({ view, setView, isMobile }) {
  return (
    <div style={{
      position: "absolute", top: 16, right: 16, zIndex: 6,
      display: "flex", background: "rgba(20,24,33,0.6)", backdropFilter: "blur(8px)",
      border: `1px solid ${C.divider}`, borderRadius: 4, padding: 4, gap: 2,
    }}>
      {[{ id: "WORLD", label: "GLOBAL" }, { id: "PLEVEN", label: "METRO" }].map((v) => (
        <button
          key={v.id} onClick={() => setView(v.id)}
          style={{
            padding: isMobile ? "4px 10px" : "6px 12px", 
            fontSize: isMobile ? 10 : 11, 
            fontWeight: 500,
            background: view === v.id ? C.accent : "transparent",
            color: view === v.id ? "#fff" : C.textTertiary, borderRadius: 3,
            transition: "all 200ms", cursor: "pointer", border: "none"
          }}
        >
          {v.label}
        </button>
      ))}
    </div>
  );
}

function HeroKPIRow({ euroAtRisk, revealed, isMobile }) {
  return (
    <div className={revealed ? "reveal" : ""} style={{ position: "absolute", top: isMobile ? 16 : 48, left: isMobile ? 16 : 32, zIndex: 4 }}>
      <div style={{ 
        padding: isMobile ? '10px 14px' : '16px', 
        background: 'rgba(20, 24, 33, 0.85)', 
        backdropFilter: 'blur(8px)', 
        borderRadius: 8, 
        border: `1px solid ${C.divider}` 
      }}>
        <h4 
          title="Calculated as: Σ (Segment Risk × Length [km] × €180,000/km)"
          style={{ margin: "0 0 6px 0", fontSize: isMobile ? 11 : 13, color: C.textTertiary, fontWeight: 500, cursor: 'help' }}
        >
          30-day network exposure ⓘ
        </h4>
        <div className="tabular" style={{
          fontSize: isMobile ? 32 : 48, 
          fontFamily: FONTS.mono, 
          fontWeight: 400,
          color: C.textPrimary, lineHeight: 1, letterSpacing: '-0.02em',
        }}>
          {fmt.eu2(euroAtRisk)}
        </div>
      </div>
    </div>
  );
}

function SentinelFetchChip({ state, progress, log, onRun, isMobile }) {
  const bottomPos = isMobile ? 90 : 24; // Lift higher on mobile to clear the bottom sheet handle
  const leftPos = isMobile ? 16 : 32;

  if (state === "idle") {
    return (
      <button onClick={onRun} className="btn btn-primary" style={{ position: "absolute", bottom: bottomPos, left: leftPos, zIndex: 6 }}>
        <Satellite size={14} /> Fetch Sentinel-1 Scan
      </button>
    );
  }
  return (
    <div style={{
      position: "absolute", bottom: bottomPos, left: leftPos, right: isMobile ? 16 : 'auto', zIndex: 6,
      width: isMobile ? 'auto' : 400, background: C.bgElevated,
      border: `1px solid ${C.info}`, borderRadius: 6, padding: 16,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <Radar size={14} color={C.info} />
        <span style={{ fontSize: 12, color: C.info, fontWeight: 500 }}>COPERNICUS CDSE · {state.toUpperCase()}</span>
        <div style={{ flex: 1 }} />
        <span className="mono tabular" style={{ fontSize: 12, color: C.textPrimary }}>{progress}%</span>
      </div>
      <div style={{ height: 4, background: C.divider, borderRadius: 2, marginBottom: 16 }}>
        <div style={{ height: "100%", width: `${progress}%`, background: C.accent, transition: "width 300ms", borderRadius: 2 }} />
      </div>
      <div className="mono" style={{ fontSize: 11, lineHeight: 1.6, color: C.textSecondary, maxHeight: 80, overflow: "hidden" }}>
        {log.slice(-5).map((line, i) => <div key={i}>{line}</div>)}
      </div>
    </div>
  );
}

function NetworkCanvas({ view, activeTile, pipes, pipesLoading, leaks, onSelectSegment, selectedSegment, selectedCity, onSelectRegion, isMobile }) {
  const mapRef = useRef(null);
  const { theme, magma } = useTheme();
  const [mapReady, setMapReady] = useState(false);

  const [selectedAnomaly, setSelectedAnomaly] = useState(null);
  const [dispatchStatus, setDispatchStatus] = useState('idle'); 
  
  const initialView = useMemo(() => ({
    longitude: view === "WORLD" ? 10 : (selectedCity?.lng ?? 24.620),
    latitude: view === "WORLD" ? 40 : (selectedCity?.lat ?? 43.408),
    zoom: view === "WORLD" ? 1.8 : (selectedCity?.zoom ?? 13),
    pitch: view === "WORLD" ? 0 : 45,
    bearing: view === "WORLD" ? 0 : -17.6,
  }), []);

  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    const map = mapRef.current.getMap ? mapRef.current.getMap() : mapRef.current;
    
    map.resize();
    
    if (view === "WORLD") {
      map.flyTo({
        center: [10, 40], zoom: 1.8, pitch: 0, bearing: 0,
        duration: 2000, essential: true
      });
      setSelectedAnomaly(null); 
    } else if (selectedCity) {
      map.flyTo({
        center: [selectedCity.lng, selectedCity.lat], zoom: selectedCity.zoom ?? 13,
        pitch: 45, bearing: -17.6, duration: 2000, essential: true, curve: 1.4,
      });
    }
  }, [selectedCity, mapReady, view]);

  const handleSarDispatch = async (leak) => {
    setDispatchStatus('dispatching');
    try {
      const res = await fetch("http://127.0.0.1:8000/api/v1/dispatch-sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          segment_id: `SAR-${leak.lat.toFixed(2)}/${leak.lng.toFixed(2)}`,
          material: "Sentinel-1 Anomaly",
          risk_score: leak.confidence_score
        })
      });
      
      const data = await res.json();
      if (res.ok) {
        setDispatchStatus('success');
        setTimeout(() => {
          setSelectedAnomaly(null);
          setDispatchStatus('idle');
        }, 3000);
      } else {
        alert("SMS FAILED TO SEND:\n\n" + data.detail);
        setDispatchStatus('idle');
      }
    } catch (e) {
      alert("NETWORK ERROR: Python backend offline.");
      setDispatchStatus('idle');
    }
  };

  const pipeLayer = {
    id: 'pipe-lines', type: 'line',
    paint: {
      'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 14, 2.5, 17, 5],
      'line-color': ['interpolate', ['linear'], ['get', 'risk_score'], 0.0, '#45BF55', 0.3, '#7BBF45', 0.5, '#F5A623', 0.7, '#E5484D', 0.9, '#FF2D92'],
      'line-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.4, 14, activeTile === "SAR" ? 0.3 : 0.85],
    },
  };

  const pipeHitLayer = {
    id: 'pipe-lines-hit', type: 'line',
    paint: {
      'line-width': 20, 
      'line-color': 'rgba(0,0,0,0)'
    }
  };

  return (
    <div style={{ position: "relative", width: "100%", height: "100%", borderRadius: isMobile ? 0 : 6, overflow: "hidden", border: isMobile ? 'none' : `1px solid ${C.divider}` }}>
      
      <style>{`
        .mapboxgl-popup-content {
          background: transparent !important;
          padding: 0 !important;
          border-radius: 0 !important;
          box-shadow: none !important;
        }
        .mapboxgl-popup-anchor-bottom .mapboxgl-popup-tip {
          border-top-color: ${C.bgElevated || '#1a1d24'} !important;
        }
        .mapboxgl-popup-anchor-top .mapboxgl-popup-tip {
          border-bottom-color: ${C.bgElevated || '#1a1d24'} !important;
        }
        .mapboxgl-popup-anchor-left .mapboxgl-popup-tip {
          border-right-color: ${C.bgElevated || '#1a1d24'} !important;
        }
        .mapboxgl-popup-anchor-right .mapboxgl-popup-tip {
          border-left-color: ${C.bgElevated || '#1a1d24'} !important;
        }
      `}</style>

      {pipesLoading && view !== "WORLD" && (
        <div style={{
          position: "absolute", top: 16, right: 16, zIndex: 10,
          padding: "8px 12px", borderRadius: 4, background: "rgba(20, 24, 33, 0.9)",
          border: `1px solid ${C.info}`, color: C.info, fontSize: 12, fontWeight: 500,
        }}>
          Loading Network Geometry...
        </div>
      )}
      <Map
        ref={mapRef} 
        initialViewState={initialView} 
        onLoad={(e) => {
          setMapReady(true);
          setTimeout(() => { if (e.target) e.target.resize(); }, 150);
        }}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        mapStyle={theme === 'light' ? "mapbox://styles/mapbox/light-v11" : "mapbox://styles/mapbox/dark-v11"}
        mapboxAccessToken={MAPBOX_TOKEN} 
        interactiveLayerIds={['pipe-lines-hit']}
        onClick={(e) => { 
          if (e.features && e.features.length > 0) onSelectSegment(e.features[0]); 
          setSelectedAnomaly(null);
        }}
      >
        <NavigationControl position="bottom-right" showCompass={false} />
        
        {pipes && pipes.features?.length > 0 && (
          <Source id="postgis-pipes" type="geojson" data={pipes}>
            <Layer {...pipeHitLayer} />
            <Layer {...pipeLayer} />
          </Source>
        )}
        
        {view === "WORLD" && REGIONS.map((r) => (
          <Marker key={r.id} longitude={r.lng} latitude={r.lat} anchor="center">
            <div
              onClick={(e) => { e.stopPropagation(); onSelectRegion(r); }}
              style={{ cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}
            >
              <div style={{
                width: 12 + r.risk * 10, height: 12 + r.risk * 10,
                borderRadius: "50%", background: magmaColor(r.risk, magma),
                border: "2px solid #FFF", boxShadow: "0 2px 8px rgba(0,0,0,0.5)"
              }} />
              <div className="mono" style={{
                fontSize: 11, color: "#FFF",
                background: "rgba(0,0,0,0.7)", padding: "2px 6px",
                borderRadius: 4, backdropFilter: "blur(4px)"
              }}>
                {r.name}
              </div>
            </div>
          </Marker>
        ))}

        {activeTile === "SAR" && view !== "WORLD" && leaks?.candidates?.map((leak, i) => {
          const isActive = selectedAnomaly?.index === i;
          return (
            <Marker key={`leak-${i}`} longitude={leak.lng} latitude={leak.lat} anchor="center">
              <div 
                className="pulse-dot" 
                onClick={(e) => {
                  e.stopPropagation(); 
                  setSelectedAnomaly({ ...leak, index: i });
                  setDispatchStatus('idle');
                }}
                title={`SAR Anomaly ${i+1}\nConfidence: ${(leak.confidence_score*100).toFixed(0)}%\nSignal: ${leak.vv_realtime_dB} dB`}
                style={{ 
                  "--pulse-color": `${C.critical}88`, 
                  width: isActive ? 18 : 14, 
                  height: isActive ? 18 : 14, 
                  borderRadius: "50%", 
                  background: C.critical, 
                  cursor: "pointer",
                  border: isActive ? '2px solid white' : 'none',
                  transition: 'all 0.2s ease-in-out',
                  zIndex: isActive ? 10 : 1
                }} 
              />
            </Marker>
          )
        })}

        {selectedAnomaly && (
          <Popup
            longitude={selectedAnomaly.lng}
            latitude={selectedAnomaly.lat}
            anchor="bottom"
            offset={14} 
            onClose={() => setSelectedAnomaly(null)}
            closeOnClick={false} 
            closeButton={false} // REMOVES THE DEFAULT MAPBOX 'X'
            style={{ zIndex: 10 }}
          >
            <div style={{ 
              width: 240, 
              padding: 12, 
              background: C.bgElevated, 
              borderRadius: 6, 
              border: `1px solid ${C.divider}` 
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: C.textPrimary }}>
                  Anomaly {selectedAnomaly.index + 1}
                </span>
                <span style={{ fontSize: 11, color: C.critical }}>
                  {(selectedAnomaly.confidence_score * 100).toFixed(0)}% Match
                </span>
              </div>
              
              <div className="mono tabular" style={{ fontSize: 14, color: C.textSecondary, marginBottom: 12 }}>
                Signal: {selectedAnomaly.vv_realtime_dB} dB
              </div>

              <button 
                onClick={() => handleSarDispatch(selectedAnomaly)}
                disabled={dispatchStatus !== 'idle'}
                className={dispatchStatus === 'success' ? "btn" : "btn btn-primary"}
                style={{ 
                  width: "100%", padding: "6px 8px", fontSize: 11, fontWeight: 600,
                  background: dispatchStatus === 'success' ? C.live : C.accent,
                  color: "#fff", border: "none", borderRadius: 4, cursor: "pointer"
                }}
              >
                {dispatchStatus === 'dispatching' ? "📡 Sending..." : 
                 dispatchStatus === 'success' ? "✅ SMS Sent!" : 
                 "📡 Dispatch SMS"}
              </button>
            </div>
          </Popup>
        )}
      </Map>
    </div>
  );
}

function HydroDashboard({ reservoir, selectedCity }) {
  const trajectory = (reservoir?.drawdown_trajectory || []).map((d) => ({ date: d.date?.slice(5) || "—", ndwi: d.ndwi_mean }));
  const days = reservoir?.estimated_days_of_supply ?? 166;
  const vol = reservoir?.estimated_volume_m3 ?? 7500000;
  
  return (
    <div style={{ padding: "32px 28px", height: "100%", overflow: "auto", background: C.bgMap }}>
      <h1 style={{ fontSize: 28, color: C.textPrimary }}>Reservoir resilience · {reservoir?.reservoir || selectedCity?.reservoir || "Cherni Osam"}</h1>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginTop: 24 }}>
        <KPICard label="ESTIMATED VOLUME" value={`${(vol / 1e6).toFixed(2)}M`} unit="m³" color={C.live} />
        <KPICard label="DAYS OF SUPPLY" value={days} unit="days" color={C.warn} />
        <KPICard label="LATEST NDWI" value={trajectory.length ? trajectory[trajectory.length - 1].ndwi.toFixed(3) : "—"} unit="" color={C.scanCyan} />
      </div>
      <div style={{ marginTop: 24, padding: 20, background: C.bgPanel, border: `1px solid ${C.divider}` }}>
        <div style={{ height: 260 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trajectory}>
              <XAxis dataKey="date" stroke={C.textTertiary} />
              <YAxis stroke={C.textTertiary} />
              <Area type="monotone" dataKey="ndwi" stroke={C.live} fill={C.live} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function materialColor(m) {
  switch (m) {
    case "Cast Iron": return "#E69F00";
    case "HDPE": return "#56B4E9";
    case "Ductile Iron": return "#CC79A7";
    case "PVC": return "#009E73";
    case "Asbestos Cement": return "#F0E442";
    default: return C.textTertiary;
  }
}

function NetworkDashboard({ pipes, pipesLoading }) {
  const stats = useMemo(() => {
    if (!pipes?.features?.length) return null;
    
    const materials = {};
    const ageBuckets = { "Pre-1970": 0, "1970-1990": 0, "1990-2010": 0, "Post-2010": 0 };
    let totalLength = 0;
    
    pipes.features.forEach((f) => {
      const p = f.properties || {};
      const m = p.material || "Unknown";
      
      materials[m] = (materials[m] || 0) + 1;
      
      const age = p.age_years || (2026 - (p.install_year || 1970));
      const install = 2026 - age;
      if (install < 1970) ageBuckets["Pre-1970"] += 1;
      else if (install < 1990) ageBuckets["1970-1990"] += 1;
      else if (install < 2010) ageBuckets["1990-2010"] += 1;
      else ageBuckets["Post-2010"] += 1;

      totalLength += p.length_km || 0;
    });
    
    const matData = Object.entries(materials).map(([name, count]) => ({ name, count }));
    const ageData = Object.entries(ageBuckets).map(([name, count]) => ({ name, count }));

    return { 
      total: pipes.features.length, 
      totalLength: totalLength.toFixed(1), 
      matData, 
      ageData 
    };
  }, [pipes]);

  if (pipesLoading || !stats) {
    return <div style={{ padding: 32, fontFamily: FONTS.mono, color: C.textTertiary }}>Loading network statistics...</div>;
  }

  return (
    <div style={{ padding: "32px 28px", height: "100%", overflow: "auto", background: C.bgMap }}>
      <h1 style={{ fontSize: 28, color: C.textPrimary }}>Network Composition</h1>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 16, marginTop: 24 }}>
        <KPICard label="TOTAL SEGMENTS" value={stats.total} color={C.textPrimary} />
        <KPICard label="TOTAL LENGTH" value={stats.totalLength} unit="km" color={C.scanCyan} />
      </div>
      
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 24 }}>
        <div style={{ padding: 16, background: C.bgPanel, border: `1px solid ${C.divider}` }}>
          <div className="mono" style={{ fontSize: 10, color: C.textTertiary, letterSpacing: "0.1em", marginBottom: 16 }}>MATERIAL DISTRIBUTION</div>
          <div style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.matData}>
                <XAxis dataKey="name" stroke={C.textTertiary} tick={{ fontSize: 11, fontFamily: FONTS.mono }} />
                <YAxis stroke={C.textTertiary} tick={{ fontSize: 11, fontFamily: FONTS.mono }} />
                <Tooltip cursor={{ fill: C.bgHover }} contentStyle={{ background: C.bgPanel, border: `1px solid ${C.divider}` }} itemStyle={{ color: C.textPrimary }} />
                <Bar dataKey="count" radius={[2,2,0,0]}>
                  {stats.matData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={materialColor(entry.name)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div style={{ padding: 16, background: C.bgPanel, border: `1px solid ${C.divider}` }}>
          <div className="mono" style={{ fontSize: 10, color: C.textTertiary, letterSpacing: "0.1em", marginBottom: 16 }}>AGE PROFILE (INSTALL ERA)</div>
          <div style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.ageData}>
                <XAxis dataKey="name" stroke={C.textTertiary} tick={{ fontSize: 11, fontFamily: FONTS.mono }} />
                <YAxis stroke={C.textTertiary} tick={{ fontSize: 11, fontFamily: FONTS.mono }} />
                <Tooltip cursor={{ fill: C.bgHover }} contentStyle={{ background: C.bgPanel, border: `1px solid ${C.divider}` }} itemStyle={{ color: C.textPrimary }} />
                <Bar dataKey="count" fill={C.info} radius={[2,2,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

function MLDashboard({ pipes }) {
  const { theme } = useTheme();
  
  const featureImportance = [
    { feature: "awwa_c105_score", value: 0.28 },
    { feature: "beta_angular_dist", value: 0.21 },
    { feature: "pipe_age_years", value: 0.17 },
    { feature: "subsidence_rate", value: 0.12 },
    { feature: "pressure_zone", value: 0.08 },
  ];

  return (
    <div style={{ padding: "32px 28px", height: "100%", overflow: "auto", background: C.bgMap }}>
      <h1 style={{ fontSize: 28, color: C.textPrimary }}>Pipe failure model — interpretability</h1>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginTop: 24 }}>
        <KPICard label="MODEL ACC" value="0.86" color={C.live} />
        <KPICard label="PRECISION" value="0.82" color={C.textPrimary} />
        <KPICard label="RECALL" value="0.89" color={C.textPrimary} />
      </div>
      
      <div style={{ marginTop: 20, padding: 24, background: C.bgPanel, border: `1px solid ${C.divider}`, borderRadius: 8 }}>
        <div style={{ marginBottom: 16, fontSize: 12, color: C.textTertiary, letterSpacing: '0.05em' }} className="mono">
          SHAP FEATURE IMPORTANCE (GLOBAL)
        </div>
        <div style={{ height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={featureImportance} layout="vertical" margin={{ left: 20 }}>
              <XAxis type="number" stroke={C.textTertiary} tick={{ fontSize: 11, fontFamily: FONTS.mono }} />
              <YAxis dataKey="feature" type="category" stroke={C.textTertiary} width={140} tick={{ fontSize: 11, fontFamily: FONTS.mono }} />
              <Tooltip cursor={{ fill: C.bgHover }} contentStyle={{ background: C.bgPanel, border: `1px solid ${C.divider}`, borderRadius: 4 }} itemStyle={{ color: C.textPrimary }} />
              <Bar dataKey="value" fill={theme === 'light' ? '#9B1FBD' : '#D946EF'} radius={[0, 4, 4, 0]} barSize={24} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function KPICard({ label, value, unit, color }) {
  return (
    <div style={{ padding: 16, background: C.bgPanel, border: `1px solid ${C.divider}`, borderRadius: 6 }}>
      <div className="mono" style={{ fontSize: 10, color: C.textTertiary, letterSpacing: "0.1em" }}>{label}</div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 4, marginTop: 6 }}>
        <span className="mono tabular" style={{ fontSize: 26, color, fontWeight: 500 }}>{value}</span>
        {unit && <span className="mono" style={{ fontSize: 11, color: C.textTertiary }}>{unit}</span>}
      </div>
    </div>
  );
}