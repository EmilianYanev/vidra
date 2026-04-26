# **VIDRA Enterprise API Documentation (v0.2.0)**

**Base URL:** `http://127.0.0.1:8000`
**CORS Policy:** Globally enabled `["*"]` for seamless frontend integration.

---

### **1. Core System**

#### **Health Check**
Checks if the FastAPI backend and inference engine are running.
* **Method:** `GET`
* **Endpoint:** `/`
* **Response:**
    ```json
    {
      "status": "VIDRA Backend is fully operational.",
      "version": "0.2.0"
    }
    ```

#### **List Supported Cities**
Returns the registry of monitored cities with their spatial bounding boxes, center coordinates, and country codes.
* **Method:** `GET`
* **Endpoint:** `/api/v1/cities`
* **Response:**
    ```json
    {
      "cities": [
        {
          "key": "Pleven",
          "country": "BG",
          "center": [24.6151, 43.417],
          "bbox": [43.385, 24.585, 43.435, 24.655]
        }
      ]
    }
    ```

---

### **2. Tile 1: Pipe Risk & Machine Learning**

#### **Fetch Pipe Network (INSPIRE Compliant)**
Fetches the municipal pipe network geometries and Shamir-Howard baseline risk scores. Uses Overpass API with a synthesized fallback.
* **Method:** `GET`
* **Endpoint:** `/api/v1/risk/pipes`
* **Query Parameters:**
    * `city` (string, optional): Target city key. Default is `"Pleven"`.
* **Response:** `GeoJSON FeatureCollection`
    ```json
    {
      "type": "FeatureCollection",
      "execution_meta": {
        "spatial_index_hit": "Overpass Cloud API -> INSPIRE Translation",
        "query_time_ms": 145.2
      },
      "features": [
        {
          "type": "Feature",
          "geometry": { "type": "LineString", "coordinates": [...] },
          "properties": {
            "@type": "WaterPipe",
            "material": "Cast Iron",
            "age_years": 56,
            "risk_score": 0.92
          }
        }
      ]
    }
    ```

#### **Predict Pipe Failure (XGBoost Inference)**
Runs a live inference through the loaded XGBoost model based on hydrogeological telemetry and material physics.
* **Method:** `POST`
* **Endpoint:** `/api/v1/ml/predict-failure`
* **Request Body:** `application/json`
    
    | Parameter | Type | Required | Default | Description |
    | :--- | :--- | :---: | :--- | :--- |
    | `pipe_age` | int | Yes | - | Age of pipe in years. |
    | `material` | string | Yes | - | e.g., "Cast Iron", "HDPE". |
    | `egms_subsidence_rate` | float | Yes | - | In mm/yr. |
    | `pressure_zone` | float | Yes | - | In bar/mhead. |
    | `awwa_c105_score` | float | No | 0.0 | Corrosivity proxy (Cast Iron). |
    | `beta_max_angular_distortion`| float | No | 0.0 | Flexure proxy (Cast Iron). |
    | `cumulative_axial_strain` | float | No | 0.0 | Strain proxy (HDPE). |
    | `point_load_proxy` | float | No | 0.0 | Point load proxy (HDPE). |
    | `chloride_concentration_ppm` | float | No | 0.0 | Currently unused. |
    | `groundwater_depth_m` | float | No | 0.0 | Currently unused. |
    | `third_party_strike_density` | float | No | 0.0 | Currently unused. |

* **Response:**
    ```json
    {
       "@type": "PipeFailurePrediction",
       "status": "success",
       "ai_risk_score": 0.86,
       "scientific_context": "Evaluated causal tensor for HDPE",
       "execution_meta": {
          "inference_engine": "Local XGBoost Runtime",
          "active_features": "Strain & Point-Load",
          "live_compute_timestamp_utc": "2026-04-25T18:00:00.000Z"
       }
    }
    ```

---

### **3. Tile 2: Sentinel-1 SAR Pre-Localization**

#### **Fetch Leak Candidates**
Polls the Copernicus CDSE Statistical API for persistent backscatter anomalies (VV/VH polarizations) to pre-localize leaks.
* **Method:** `GET`
* **Endpoint:** `/api/v1/risk/leaks`
* **Query Parameters:**
    * `city` (string, optional): Target city key. Default is `"Pleven"`.
* **Response:**
    ```json
    {
      "status": "live",
      "city": "Pleven",
      "methodology": "Sentinel-1 C-band Δσ⁰_VV ≥ +2 dB ∧ |Δ(VH/VV)| ≤ 1 dB...",
      "execution_meta": {
          "source": "Copernicus Data Space Ecosystem (CDSE) Statistical API",
          "live_fetch_timestamp_utc": "2026-04-25T18:00:00.000Z"
      },
      "candidates": [
        {
          "@type": "LeakCandidate",
          "lat": 43.41,
          "lng": 24.62,
          "confidence_score": 0.88,
          "backscatter_anomaly_dB": 3.4,
          "vv_realtime_dB": -11.9,
          "vh_vv_ratio": 0.92,
          "recommendation": "Dispatch acoustic logger to confirm."
        }
      ]
    }
    ```

---

### **4. Tile 3: Hydro & Resilience**

#### **Fetch Reservoir Drawdown**
Uses Sentinel-2 optical data via CDSE to track 90-day NDWI (Normalized Difference Water Index) trajectory and estimate days of supply.
* **Method:** `GET`
* **Endpoint:** `/api/v1/resilience/reservoirs`
* **Query Parameters:**
    * `name` (string, optional): Name of the reservoir. Default is `"Cherni Osam"`.
* **Response:**
    ```json
    {
      "@type": "ReservoirDrawdownIndicator",
      "status": "success",
      "reservoir": "Cherni Osam",
      "estimated_volume_m3": 7500000,
      "estimated_days_of_supply": 166,
      "drawdown_trajectory": [
        { "date": "2026-01-25", "ndwi_mean": -0.2418 },
        { "date": "2026-02-25", "ndwi_mean": -0.3632 }
      ],
      "cdse_query_config": {
        "resolution": "20m",
        "output_format": "INT16",
        "cloud_mask": "SCL",
        "aggregation_interval": "P1M",
        "processing_units_consumed": 2.86,
        "cache_status": "HIT (SHA256 hashed)"
      }
    }
    ```

---

### **5. Compliance**

#### **Generate ILI Report**
Calculates the Unavoidable Annual Real Losses (UARL) and the Infrastructure Leakage Index (ILI) based on the IWA (International Water Association) standard framework.
* **Method:** `POST`
* **Endpoint:** `/api/v1/compliance/ili-report`
* **Request Body:** `application/json`
    
    | Parameter | Type | Description |
    | :--- | :--- | :--- |
    | `utility_name` | string | Name of the utility (e.g., "ViK Pleven"). |
    | `dma_name` | string | District Metered Area name. |
    | `length_of_mains_km` | float | System length (Lm). |
    | `number_of_connections` | int | Service connections (Nc). |
    | `length_of_property_pipes_km`| float | Total property boundary pipe length (Lp). |
    | `avg_pressure_mhead` | float | Average operating pressure in meters head (P). |
    | `current_annual_real_losses` | float | Measured CARL in cubic meters per year. |

* **Response:**
    ```json
    {
      "@type": "ILIReport",
      "status": "success",
      "regulatory_deadline": "11 January 2026",
      "utility": "ViK Pleven",
      "dma": "Pleven Center",
      "metrics": {
        "UARL_m3_yr": 114386.91,
        "CARL_m3_yr": 850000.0,
        "ILI": 7.43,
        "compliance_status": "Category C/D: Action Required - High Risk"
      }
    }
    ```
