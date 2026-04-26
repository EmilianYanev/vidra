import React, { useState } from "react";
import { Layers, Radar, Droplets, Shield, Sparkles, Activity } from "lucide-react";
import { C, fmt } from "../lib/core";

export function RightInspector({
  activeTile, selectedSegment, mlPrediction,
  reservoir, ili, leaks, pipes, selectedCity, view, selectedRegion
}) {
  const isWorld = view === "WORLD";
  const headerLabel = 
    isWorld && selectedRegion ? "Region Overview" 
    : isWorld ? "Portfolio Overview" 
    : selectedSegment ? "Segment Details" : "Network Overview";

  return (
    <div style={{
      width: 400, background: C.bgPanel, borderLeft: `1px solid ${C.divider}`,
      overflow: "auto", padding: 24, height: "100%",
    }}>
      <h3 style={{ fontSize: 16, fontWeight: 500, color: C.textPrimary, margin: "0 0 24px 0" }}>
        {headerLabel}
      </h3>

      {selectedCity && !isWorld && (
        <CityHeader city={selectedCity} />
      )}

      {isWorld ? (
        selectedRegion 
          ? <RegionInspector region={selectedRegion} />
          : <PortfolioInspector />
      ) : (
        <>
          {activeTile === "RISK" && (
            selectedSegment
              ? <SegmentInspector seg={selectedSegment.properties || selectedSegment} ml={mlPrediction} />
              : <NetworkInspector pipes={pipes} leaks={leaks} />
          )}
          {activeTile === "SAR" && <SarInspector leaks={leaks} />}
          {activeTile === "HYDRO" && <HydroInspector reservoir={reservoir} />}
          {activeTile === "NET" && <NetSummaryInspector pipes={pipes} />}
          {activeTile === "ML" && <MLInspector ml={mlPrediction} selectedSegment={selectedSegment} />}
          
          {(activeTile === "RISK" || activeTile === "HYDRO" || activeTile === "NET") && !selectedSegment && (
            <ComplianceBlock ili={ili} />
          )}
        </>
      )}
    </div>
  );
}

function CityHeader({ city }) {
  return (
    <div className="fade-in" style={{ padding: 16, marginBottom: 24, background: C.bgElevated, borderRadius: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ fontSize: 24 }}>{city.flag}</span>
        <div>
          <div style={{ fontSize: 16, color: C.textPrimary, fontWeight: 500 }}>{city.label}</div>
          <div style={{ fontSize: 12, color: C.textTertiary }}>{city.country}</div>
        </div>
      </div>
      <div style={{ fontSize: 13, color: C.textSecondary, marginTop: 12, lineHeight: 1.5 }}>
        {city.blurb}
      </div>
      <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
        <Stat label="Non-Revenue Water" value={`${Math.round(city.nrw * 100)}%`} color={C.critical} />
        <Stat label="Avg Risk Score" value={city.risk.toFixed(2)} color={city.risk > 0.85 ? C.critical : C.warn} />
      </div>
    </div>
  );
}

function Stat({ label, value, color }) {
  return (
    <div style={{ flex: 1, padding: 12, borderRadius: 6, background: C.bgMap }}>
      <div style={{ fontSize: 11, color: C.textTertiary, marginBottom: 4 }}>{label}</div>
      <div className="mono tabular" style={{ fontSize: 18, color, fontWeight: 500 }}>{value}</div>
    </div>
  );
}

// ----------------------------------------------------
// UPDATED SAR INSPECTOR: Now with individual SMS buttons!
// ----------------------------------------------------
function SarInspector({ leaks }) {
  const [dispatchStatus, setDispatchStatus] = useState({});

  if (!leaks || !leaks.candidates || !leaks.candidates.length) {
    return <div style={{ fontSize: 13, color: C.textSecondary }}>Run the Copernicus Sentinel-1 fetch from the map to localize anomalies.</div>;
  }

  const handleSarDispatch = async (leak, index) => {
    setDispatchStatus(prev => ({ ...prev, [index]: 'dispatching' }));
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
        setDispatchStatus(prev => ({ ...prev, [index]: 'success' }));
      } else {
        alert("SMS FAILED TO SEND:\n\n" + data.detail);
        setDispatchStatus(prev => ({ ...prev, [index]: 'idle' }));
      }
    } catch (e) {
      alert("NETWORK ERROR: Python backend offline.");
      setDispatchStatus(prev => ({ ...prev, [index]: 'idle' }));
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ fontSize: 12, color: C.textQuat, lineHeight: 1.5 }}>{leaks.methodology}</div>
      {leaks.candidates.map((l, i) => {
        const status = dispatchStatus[i] || 'idle';
        return (
          <div key={i} style={{ padding: 16, background: C.bgElevated, borderRadius: 6, borderLeft: `3px solid ${C.critical}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 500, color: C.textPrimary }}>SAR Anomaly {i + 1}</span>
              <span style={{ fontSize: 12, color: C.critical }}>{(l.confidence_score * 100).toFixed(0)}% Match</span>
            </div>
            <div className="mono tabular" style={{ fontSize: 16, color: C.textPrimary, marginBottom: 8 }}>
              {l.vv_realtime_dB} dB
            </div>
            <div style={{ fontSize: 13, color: C.textSecondary, lineHeight: 1.5, marginBottom: 16 }}>
              {l.recommendation}
            </div>
            
            <button 
              onClick={() => handleSarDispatch(l, i)}
              disabled={status !== 'idle'}
              className={status === 'success' ? "btn" : "btn btn-primary"}
              style={{ 
                width: "100%", padding: "8px", fontSize: 13,
                background: status === 'success' ? C.live : C.accent,
                color: "#fff", border: "none"
              }}
            >
              {status === 'dispatching' ? "📡 Изпращане..." : status === 'success' ? "✅ SMS Изпратен!" : "📡 Dispatch Field Team"}
            </button>
          </div>
        )
      })}
    </div>
  );
}

function SegmentInspector({ seg, ml }) {
  const [isDispatching, setIsDispatching] = useState(false);
  const [dispatched, setDispatched] = useState(false);

  const handleDispatch = async () => {
    setIsDispatching(true);
    try {
      const res = await fetch("http://127.0.0.1:8000/api/v1/dispatch-sms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          segment_id: seg.inspireId || seg.id || "PIPE-992",
          material: seg.material || "Unknown",
          risk_score: ml?.ai_risk_score || 0.86
        })
      });
      const data = await res.json();
      if (res.ok) setDispatched(true);
      else alert("SMS FAILED TO SEND:\n\n" + data.detail);
    } catch (e) {
      alert("NETWORK ERROR: Make sure Python backend is running.");
    }
    setIsDispatching(false);
  };

  return (
    <div className="fade-in">
      <div className="mono" style={{ fontSize: 12, color: C.textPrimary, marginBottom: 12, wordBreak: 'break-all' }}>
        {seg.inspireId || seg.id || "PIPE SEGMENT"}
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 24, flexWrap: "wrap" }}>
        <span className="chip">{seg.material || "Unknown"}</span>
        <span className="chip">ø {seg.diameter_mm || "—"}mm</span>
        <span className="chip">Age {seg.age_years || "—"}y</span>
        {seg.length_km && <span className="chip">{seg.length_km}km</span>}
      </div>

      <h4 style={{ fontSize: 13, fontWeight: 500, margin: "0 0 12px 0", color: C.textPrimary }}>Failure Prediction</h4>
      {ml && ml.status === "success" && typeof ml.ai_risk_score === "number" ? (
        <div style={{ marginBottom: 24 }}>
          <div style={{ position: "relative", height: 8, borderRadius: 4, background: C.bgMap, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${ml.ai_risk_score * 100}%`, background: C.accent, transition: 'width 600ms ease-out' }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
            <span style={{ fontSize: 12, color: C.textSecondary }}>XGBoost Score</span>
            <span className="mono tabular" style={{ fontSize: 13, color: C.textPrimary }}>{ml.ai_risk_score.toFixed(2)}</span>
          </div>
        </div>
      ) : ml && ml.status === "error" ? (
        <div style={{ fontSize: 13, color: C.critical, marginBottom: 24, padding: 12, background: `${C.critical}11`, borderRadius: 6 }}>
          ML ENGINE OFFLINE: {ml.message}
        </div>
      ) : (
        <div style={{ fontSize: 13, color: C.textTertiary, marginBottom: 24, padding: 12, background: C.bgMap, borderRadius: 6 }}>
          Awaiting model inference…
        </div>
      )}

      <button 
        onClick={handleDispatch}
        disabled={isDispatching || dispatched}
        className={dispatched ? "btn" : "btn btn-primary"} 
        style={{ width: "100%", marginBottom: 16, background: dispatched ? C.live : C.accent, color: "#fff" }}
      >
        {isDispatching ? "📡 Изпращане..." : dispatched ? "✅ SMS Изпратен!" : "Dispatch Maintenance Crew →"}
      </button>

      <h4 style={{ fontSize: 13, fontWeight: 500, margin: "0 0 12px 0", color: C.textPrimary }}>Model Interpretability</h4>
      <div style={{ marginBottom: 24 }}>
        <ShapWaterfall material={seg.material} />
      </div>
    </div>
  );
}

function NetworkInspector({ pipes, leaks }) {
  const total = pipes?.features?.length ?? 0;
  return (
    <div>
      <div style={{ fontSize: 13, color: C.textSecondary, marginBottom: 24, lineHeight: 1.6 }}>
        {total > 0
          ? `${total} pipe segments loaded. Click any segment on the map to inspect.`
          : "Loading network…"}
      </div>
      {leaks && leaks.candidates && leaks.candidates.length > 0 && (
        <div style={{ padding: 16, background: C.bgElevated, borderRadius: 8, border: `1px solid ${C.accent}` }}>
          <div style={{ fontSize: 14, fontWeight: 500, color: C.textPrimary, marginBottom: 16 }}>
            {leaks.candidates.length} SAR Anomalies Synced
          </div>
          <div style={{ fontSize: 13, color: C.textSecondary }}>
            Switch to the <b>SAR</b> tab on the left to dispatch field teams to these specific locations.
          </div>
        </div>
      )}
    </div>
  );
}

function ComplianceBlock({ ili }) {
  return (
    <div style={{ marginTop: 32, paddingTop: 24, borderTop: `1px solid ${C.divider}` }}>
      <h4 style={{ fontSize: 13, fontWeight: 500, margin: "0 0 16px 0", color: C.textPrimary }}>
        EU DWD Compliance
      </h4>
      <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
        <span className="mono tabular" style={{ fontSize: 32, fontWeight: 400, color: C.critical, lineHeight: 1 }}>
          {ili?.metrics?.ILI?.toFixed(2) ?? "7.43"}
        </span>
        <span style={{ fontSize: 13, color: C.textSecondary }}>ILI Index (Threshold 2.0)</span>
      </div>
    </div>
  );
}

function ShapWaterfall({ material }) {
  const features = material === "HDPE"
    ? [ { name: "pressure_zone", v: 0.24, dir: +1 }, { name: "cum_axial_strain", v: 0.19, dir: +1 }, { name: "point_load", v: 0.15, dir: +1 } ]
    : [ { name: "awwa_c105_score", v: 0.28, dir: +1 }, { name: "beta_angular", v: 0.21, dir: +1 }, { name: "pipe_age", v: 0.17, dir: +1 } ];
  const max = Math.max(...features.map((f) => f.v));
  return (
    <div>
      {features.map((f) => (
        <div key={f.name} style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
          <div style={{ width: 120, fontSize: 12, color: C.textSecondary, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {f.name}
          </div>
          <div style={{ flex: 1, height: 6, background: C.bgMap, borderRadius: 3, overflow: "hidden", position: "relative" }}>
            <div style={{ height: "100%", width: `${(f.v / max) * 100}%`, background: f.dir > 0 ? C.accent : C.info }} />
          </div>
          <div className="mono tabular" style={{ width: 36, fontSize: 11, color: C.textTertiary, textAlign: "right" }}>
            {f.dir > 0 ? "+" : "−"}{f.v.toFixed(2)}
          </div>
        </div>
      ))}
    </div>
  );
}

function PortfolioInspector() {
  return (
    <div>
      <div style={{ fontSize: 13, color: C.textSecondary, marginBottom: 24, lineHeight: 1.6 }}>
        Tap any region on the map. VIDRA's stack scales from a single municipal DMA to a continental portfolio.
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
        <Stat label="Total Regions" value={11} color={C.textPrimary} />
        <Stat label="High Risk" value={4} color={C.critical} />
      </div>
    </div>
  );
}

function RegionInspector({ region }) {
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
        <span style={{ fontSize: 24 }}>{region.flag}</span>
        <div>
          <div style={{ fontSize: 16, fontWeight: 500, color: C.textPrimary }}>{region.name}</div>
          <div style={{ fontSize: 12, color: C.textTertiary }}>{region.lat.toFixed(2)}°, {region.lng.toFixed(2)}°</div>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 24 }}>
        <Stat label="Non-Revenue Water" value={`${Math.round(region.nrw * 100)}%`} color={C.critical} />
        <Stat label="Risk Score" value={region.risk.toFixed(2)} color={C.warn} />
      </div>
      <h4 style={{ fontSize: 13, fontWeight: 500, margin: "0 0 8px 0", color: C.textPrimary }}>Satellite Strategy</h4>
      <div style={{ padding: 12, background: C.bgMap, borderRadius: 6, fontSize: 13, color: C.textSecondary, lineHeight: 1.5 }}>
        {region.actions}
      </div>
    </div>
  );
}

function HydroInspector({ reservoir }) { return <div style={{ fontSize: 13, color: C.textSecondary }}>Select a reservoir node.</div>; }
function NetSummaryInspector({ pipes }) { return <div style={{ fontSize: 13, color: C.textSecondary }}>Network view active.</div>; }
function MLInspector({ ml }) { return <div style={{ fontSize: 13, color: C.textSecondary }}>Select a pipe segment.</div>; }