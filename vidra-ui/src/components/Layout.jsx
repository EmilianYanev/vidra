import React, { useState, useEffect, useRef } from "react";
import {
  Command, Database, Moon, Sun, Target, Satellite, Droplets, Activity,
  Sparkles, Shield, ChevronDown, MapPin, Zap
} from "lucide-react";
import { C, FONTS, useTheme } from "../lib/core";

export function TopBar({
  utcNow = new Date(), 
  postgisMs = 0, 
  pgHistory = [0], 
  alerts = {}, 
  onOpenCmd,
  cities = [], 
  selectedCityKey, 
  onSelectCity,
}) {
  // Safety fallbacks in case props are undefined
  const safeUtc = utcNow instanceof Date ? utcNow : new Date();
  const utcStr = safeUtc.toISOString().slice(11, 19) + "Z";
  
  const safeHistory = pgHistory?.length ? pgHistory : [0];
  const sparkMax = Math.max(...safeHistory, 2);
  const sparkPath = safeHistory
    .map((v, i) => `${i === 0 ? "M" : "L"} ${(i * 36) / Math.max(safeHistory.length - 1, 1)} ${12 - (v / sparkMax) * 11}`)
    .join(" ");

  return (
    <div style={{
      height: 42, display: "flex", alignItems: "center", padding: "0 12px", gap: 12,
      background: C.bgPanel, borderBottom: `1px solid ${C.divider}`,
      position: "relative", zIndex: 30,
    }}>
      <div style={{
        display: "flex", alignItems: "center", gap: 8,
        paddingRight: 12, borderRight: `1px solid ${C.divider}`,
      }}>
        <img 
          src="/vidra-logo.png" 
          alt="VIDRA" 
          style={{ width: 22, height: 22, borderRadius: 4, objectFit: "contain" }} 
        />
        <span style={{ fontFamily: FONTS.display, fontSize: 13, fontWeight: 600, letterSpacing: "0.06em" }}>VIDRA</span>
          
      </div>

      <CityDropdown cities={cities} selectedKey={selectedCityKey} onSelect={onSelectCity} />

      <div className="hide-on-mobile" style={{ width: 1, height: 18, background: C.divider }} />
      {/* <div className="mono hide-on-mobile" style={{ fontSize: 11, color: C.textSecondary }}>
        UTC <span style={{ color: C.textPrimary }}>{utcStr}</span>
      </div> */}
      {/* <div className="hide-on-mobile" style={{ width: 1, height: 18, background: C.divider }} /> */}
      {/* <div className="hide-on-mobile" style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <div className="pulse-dot" style={{
          "--pulse-color": "rgba(69,191,85,0.45)",
          width: 6, height: 6, borderRadius: "50%", background: C.live,
        }} />
        <span className="mono" style={{ fontSize: 10, letterSpacing: "0.1em", color: C.textSecondary }}>S1 LIVE</span>
      </div> */}
      {/* <div className="hide-on-mobile" style={{ width: 1, height: 18, background: C.divider }} /> */}
      {/* <div className="hide-on-mobile" style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <Database size={11} color={C.textTertiary} />
        <span className="mono" style={{ fontSize: 10, letterSpacing: "0.1em", color: C.textTertiary }}>POSTGIS</span>
        <span className="mono tabular" style={{
          fontSize: 12, fontWeight: 500, color: C.textPrimary,
          minWidth: 34, textAlign: "right",
        }}>
          {postgisMs.toFixed(2)}
        </span>
        <span className="mono" style={{ fontSize: 10, color: C.textTertiary }}>ms</span>
        <svg width="36" height="12" style={{ marginLeft: 2, opacity: 0.7 }}>
          <path d={sparkPath} stroke={C.scanCyan} strokeWidth="1" fill="none" />
        </svg>
      </div> */}

      <div style={{ flex: 1 }} />

      <button
        onClick={onOpenCmd}
        style={{
          background: 'var(--c-bg-hover)', border: '1px solid var(--c-divider)',
          color: 'var(--c-text-primary)', padding: '4px 10px', borderRadius: 4,
          cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
        }}
      >
        <span style={{ fontSize: 14 }}>🔍</span>
        <span className="mono" style={{ fontSize: 12 }}>Cmd+K</span>
      </button>

      <ThemeToggle />
    </div>
  );
}

function CityDropdown({ cities, selectedKey, onSelect }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const selected = cities.find((c) => c.key === selectedKey) || cities[0];

  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    window.addEventListener("mousedown", handler);
    return () => window.removeEventListener("mousedown", handler);
  }, [open]);

  if (!selected) return null;

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="mono"
        style={{
          display: "flex", alignItems: "center", gap: 6,
          padding: "5px 10px", borderRadius: 3,
          border: `1px solid ${open ? C.accent : C.divider}`,
          background: open ? "var(--c-bg-hover)" : "transparent",
          color: C.textPrimary, fontSize: 11,
          letterSpacing: "0.04em", transition: "all 180ms",
          cursor: "pointer",
        }}
      >
        <span style={{ fontSize: 13, lineHeight: 1 }}>{selected.flag}</span>
        <span style={{ color: C.textTertiary }}>CITY:</span>
        <span style={{ color: C.textPrimary, fontWeight: 500 }}>{selected.label}</span>
        <ChevronDown
          size={11}
          color={C.textTertiary}
          style={{
            transform: open ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 180ms",
          }}
        />
      </button>
      {open && (
        <div
          className="fade-in"
          style={{
            position: "absolute", top: "calc(100% + 4px)", left: 0,
            background: C.bgElevated, border: `1px solid ${C.divider}`,
            borderRadius: 4, minWidth: 240,
            boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
            zIndex: 50, overflow: "hidden",
          }}
        >
          <div style={{
            padding: "6px 10px", borderBottom: `1px solid ${C.divider}`,
            fontFamily: FONTS.mono, fontSize: 9,
            color: C.textTertiary, letterSpacing: "0.1em",
          }}>
            {cities.length} CITIES MONITORED
          </div>
          {cities.map((c) => {
            const active = c.key === selectedKey;
            return (
              <button
                key={c.key}
                onClick={() => { onSelect(c.key); setOpen(false); }}
                style={{
                  width: "100%", display: "flex", alignItems: "center", gap: 8,
                  padding: "8px 10px", borderRadius: 0, cursor: "pointer",
                  background: active ? C.bgHover : "transparent",
                  borderLeft: active ? `2px solid ${C.accent}` : "2px solid transparent",
                  textAlign: "left",
                }}
                onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = C.bgHover; }}
                onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = "transparent"; }}
              >
                <span style={{ fontSize: 14, lineHeight: 1 }}>{c.flag}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, color: C.textPrimary, fontWeight: 500 }}>{c.label}</div>
                  <div className="mono" style={{ fontSize: 9, color: C.textTertiary }}>
                    NRW {Math.round(c.nrw * 100)}% · {c.country}
                  </div>
                </div>
                <span
                  className="mono tabular"
                  style={{
                    fontSize: 9,
                    color: c.risk > 0.85 ? C.critical : c.risk > 0.7 ? C.warn : C.live,
                    flexShrink: 0,
                  }}
                >
                  R {c.risk.toFixed(2)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const isLight = theme === "light";
  return (
    <button onClick={toggle} style={{
      position: "relative", display: "flex", alignItems: "center",
      width: 52, height: 24, padding: 2, borderRadius: 3,
      border: `1px solid ${C.divider}`, cursor: "pointer",
    }}>
      <div style={{
        position: "absolute", top: 2, bottom: 2,
        left: isLight ? 26 : 2, width: 22,
        background: "var(--c-bg-elevated)", border: `1px solid ${C.divider}`,
        borderRadius: 2, transition: "left 280ms cubic-bezier(0.3, 0, 0, 1)",
      }} />
      <div style={{
        position: "relative", zIndex: 1, width: 24,
        display: "flex", alignItems: "center", justifyContent: "center",
        color: isLight ? C.textQuat : C.textSecondary,
      }}><Moon size={11} /></div>
      <div style={{
        position: "relative", zIndex: 1, width: 24,
        display: "flex", alignItems: "center", justifyContent: "center",
        color: isLight ? C.warn : C.textQuat,
      }}><Sun size={11} /></div>
    </button>
  );
}

export function LeftRail({ activeTile, setActiveTile }) {
  const tiles = [
    { id: "RISK", icon: Target, label: "Risk" },
    { id: "SAR", icon: Satellite, label: "SAR" },
    { id: "HYDRO", icon: Droplets, label: "Hydro" },
    { id: "NET", icon: Activity, label: "Network" },
    { id: "ML", icon: Sparkles, label: "ML" },
  ];
  return (
    <div style={{
      width: 56, background: C.bgPanel,
      borderRight: `1px solid ${C.divider}`,
      display: "flex", flexDirection: "column", alignItems: "center",
      padding: "12px 0", gap: 4, height: "100%",
    }}>
      {tiles.map(({ id, icon: Icon, label }) => {
        const active = activeTile === id;
        return (
          <button
            key={id}
            onClick={() => setActiveTile(id)}
            title={label}
            style={{
              position: "relative", width: 40, height: 40,
              display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center", gap: 2,
              borderRadius: 3,
              background: active ? C.bgElevated : "transparent",
              color: active ? C.textPrimary : C.textTertiary,
              cursor: "pointer", border: "none",
              transition: "all 180ms",
            }}
            onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = C.bgHover; }}
            onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = "transparent"; }}
          >
            {active && <div style={{
              position: "absolute", left: -1, top: 8, bottom: 8, width: 2,
              background: C.accent, borderRadius: 1,
            }} />}
            <Icon size={14} />
            <span className="mono" style={{ fontSize: 8, letterSpacing: "0.06em" }}>{id}</span>
          </button>
        );
      })}
    </div>
  );
}

export function CommandPalette({ onClose, onAction, cities = [] }) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const { theme } = useTheme();

  const baseActions = [
    { id: "fetch-sar", label: "Fetch Sentinel-1", icon: Satellite, hint: "GO" },
    { id: "toggle-theme", label: theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode", icon: theme === "light" ? Moon : Sun, hint: "⇧L" },
    { id: "compliance", label: "Show Compliance Scorecard", icon: Shield, hint: "" },
    { id: "reset", label: "Reset Demo", icon: Zap, hint: "" },
  ];
  const cityActions = cities.map((c) => ({
    id: `city:${c.key}`,
    label: `Switch to ${c.label} ${c.flag}`,
    icon: MapPin,
    hint: c.country,
  }));
  const actions = [...cityActions, ...baseActions];

  const filtered = actions.filter((a) => a.label.toLowerCase().includes(q.toLowerCase()));

  useEffect(() => {
    const h = (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(filtered.length - 1, s + 1)); }
      if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
      if (e.key === "Enter" && filtered[sel]) { e.preventDefault(); onAction(filtered[sel].id); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [filtered, sel, onAction]);

  return (
    <div onClick={onClose} style={{
      position: "fixed", inset: 0, zIndex: 100,
      background: "rgba(0,0,0,0.4)", backdropFilter: "blur(4px)",
      display: "flex", alignItems: "flex-start", justifyContent: "center",
      paddingTop: "18vh",
    }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        width: 520, maxHeight: "60vh",
        background: C.bgElevated, border: `1px solid ${C.divider}`,
        borderRadius: 4, boxShadow: "0 20px 60px rgba(0,0,0,0.6)",
        overflow: "hidden", display: "flex", flexDirection: "column",
      }}>
        <div style={{
          display: "flex", alignItems: "center", gap: 10, padding: 12,
          borderBottom: `1px solid ${C.divider}`,
        }}>
          <Command size={14} color={C.textTertiary} />
          <input
            autoFocus
            value={q}
            onChange={(e) => { setQ(e.target.value); setSel(0); }}
            placeholder="Type a command..."
            style={{
              flex: 1, background: "transparent", border: "none", outline: "none",
              color: C.textPrimary, fontSize: 14, fontFamily: FONTS.sans,
            }}
          />
          <span className="chip" style={{ color: C.textTertiary }}>ESC</span>
        </div>
        <div style={{ overflow: "auto", flex: 1 }}>
          {filtered.map((a, i) => {
            const Icon = a.icon;
            return (
              <div
                key={a.id}
                onClick={() => onAction(a.id)}
                onMouseEnter={() => setSel(i)}
                style={{
                  display: "flex", alignItems: "center", gap: 10,
                  padding: "10px 14px", cursor: "pointer",
                  background: sel === i ? C.bgHover : "transparent",
                  borderLeft: sel === i ? `2px solid ${C.accent}` : "2px solid transparent",
                }}
              >
                <Icon size={14} color={C.textSecondary} />
                <span style={{ flex: 1, fontSize: 13, color: C.textPrimary }}>{a.label}</span>
                {a.hint && <span className="chip" style={{ color: C.textTertiary }}>{a.hint}</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}