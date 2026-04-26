### **1. Frontend (VIDRA-UI)**
* **Framework:** React + Vite for fast, modern web development.
* **Mapping & Visualization:** `react-map-gl` (Mapbox GL) handles the heavy lifting for rendering the pipe networks, SAR anomaly markers, and the interactive map stage. `D3.js` and `Recharts` power the custom charts (like the NDWI drawdown trajectory and feature importance waterfalls).
* **UI/UX Design:** You've built a sleek, "mission-control" aesthetic with a custom command palette (Cmd+K), light/dark modes with a dynamic "magma" risk color ramp, and a responsive layout that shifts into a bottom-sheet view for mobile users.

### **2. Backend (FastAPI Python Engine)**
* **Core API:** A robust FastAPI setup acting as the orchestrator.
* **Machine Learning:** You're loading a pre-trained XGBoost classifier (`vidra_xgboost.json`) directly into memory on startup. It evaluates pipe failure risk based on hydrogeological inputs (age, material, subsidence, pressure, etc.) and returns real-time probabilities.
* **Live Satellite Integration:** The `copernicus.py` module directly interfaces with the Copernicus Data Space Ecosystem (CDSE) Statistical API to fetch Sentinel-1 SAR backscatter stats (for leak pre-localization) and Sentinel-2 NDWI (for reservoir drawdown).
* **Synthetic Fallback System:** The `overpass_inspire.py` module smartly hits the Overpass API to generate synthetic municipal pipe networks from OSM road centerlines when real utility data isn't available, applying regional material/age priors to make the demo universally functional.

### **3. Database & Spatial Layer (Supabase / PostGIS)**
* **Schema:** Structured around District Metered Areas (DMAs), individual pipe geometries, EGMS displacement points, and reservoir telemetry.
* **Spatial Indexing:** Leveraging PostGIS with SP-GiST indexing to handle high-performance spatial joins and lightning-fast geometric queries.
