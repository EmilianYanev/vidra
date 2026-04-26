import math
import random
import time
import requests
from datetime import datetime

# ─────────────────────────────────────────────────────────────
# CITY REGISTRY
# Each city has:
#   - bbox: (south, west, north, east)  ← Overpass format
#   - center: (lng, lat)  ← display only
#   - material_dist: tuple of (material, prob, year_min, year_max)
#   - climate: freeze_thaw_days approximation for k_ft modifier
#   - soil_choices: weighted list of soil corrosivity values (k_soil)
#
# Bboxes intentionally extend ~3-5km beyond the city center so the
# pipe network spans into the suburbs/outskirts the user mentioned.
# ─────────────────────────────────────────────────────────────

# Material priors — different regions, different infrastructure history.
BG_MATERIALS = [
    ("Asbestos Cement", 0.55, 1960, 1990),
    ("Prestressed Concrete", 0.10, 1960, 1985),
    ("Cast Iron", 0.10, 1940, 1970),
    ("Steel", 0.10, 1950, 1990),
    ("HDPE", 0.10, 2000, 2026),
    ("PVC", 0.05, 1980, 2000),
]

# UK / London — Victorian-era cast iron heavy, modern HDPE retrofit.
UK_MATERIALS = [
    ("Cast Iron", 0.50, 1860, 1950),
    ("Ductile Iron", 0.20, 1960, 1995),
    ("Steel", 0.10, 1940, 1980),
    ("HDPE", 0.15, 2000, 2026),
    ("PVC", 0.05, 1985, 2010),
]

# Italy / Sicily — mix of mid-century steel/iron + PVC retrofit, some asbestos.
IT_MATERIALS = [
    ("Cast Iron", 0.25, 1930, 1970),
    ("Asbestos Cement", 0.20, 1955, 1985),
    ("Steel", 0.20, 1950, 1985),
    ("PVC", 0.20, 1980, 2010),
    ("HDPE", 0.10, 2005, 2026),
    ("Ductile Iron", 0.05, 1985, 2010),
]

# Spain / Andalusia / Catalonia — PVC dominant for irrigation, some PE.
ES_MATERIALS = [
    ("PVC", 0.40, 1975, 2010),
    ("HDPE", 0.20, 2000, 2026),
    ("Cast Iron", 0.15, 1940, 1975),
    ("Ductile Iron", 0.15, 1980, 2010),
    ("Asbestos Cement", 0.10, 1955, 1985),
]

CITY_REGISTRY = {
    # ─── Bulgaria ───
    "Pleven": {
        "bbox": (43.385, 24.585, 43.435, 24.655),
        "center": (24.6151, 43.4170),
        "country": "BG",
        "materials": BG_MATERIALS,
        "freeze_thaw": 70,
        "soil_choices": [1.0, 2.0, 4.0],
        "inspire_prefix": "BG.PLEVEN.WATER",
    },
    "Sofia": {
        "bbox": (42.640, 23.250, 42.730, 23.430),
        "center": (23.3219, 42.6977),
        "country": "BG",
        "materials": BG_MATERIALS,
        "freeze_thaw": 80,
        "soil_choices": [1.0, 2.0, 4.0],
        "inspire_prefix": "BG.SOFIA.WATER",
    },
    "Shumen": {
        "bbox": (43.245, 26.890, 43.295, 26.960),
        "center": (26.9229, 43.2706),
        "country": "BG",
        "materials": BG_MATERIALS,
        "freeze_thaw": 65,
        "soil_choices": [1.0, 2.0, 4.0],
        "inspire_prefix": "BG.SHUMEN.WATER",
    },
    "Lovech": {
        "bbox": (43.110, 24.685, 43.165, 24.755),
        "center": (24.7141, 43.1370),
        "country": "BG",
        "materials": BG_MATERIALS,
        "freeze_thaw": 70,
        "soil_choices": [2.0, 4.0, 4.0],  # higher corrosivity (asbestos heavy)
        "inspire_prefix": "BG.LOVECH.WATER",
    },
    "Pernik": {
        "bbox": (42.580, 23.005, 42.625, 23.075),
        "center": (23.0379, 42.6051),
        "country": "BG",
        "materials": BG_MATERIALS,
        "freeze_thaw": 85,
        "soil_choices": [1.0, 2.0, 4.0],
        "inspire_prefix": "BG.PERNIK.WATER",
    },
    "Dobrich": {
        "bbox": (43.545, 27.795, 43.600, 27.870),
        "center": (27.8270, 43.5717),
        "country": "BG",
        "materials": BG_MATERIALS,
        "freeze_thaw": 60,
        "soil_choices": [2.0, 4.0, 4.0],  # historically worst losses
        "inspire_prefix": "BG.DOBRICH.WATER",
    },
    # ─── Europe ───
    "London": {
        # West End + City of London — central spread
        "bbox": (51.490, -0.180, 51.530, -0.080),
        "center": (-0.1278, 51.5074),
        "country": "GB",
        "materials": UK_MATERIALS,
        "freeze_thaw": 30,
        "soil_choices": [1.0, 2.0, 2.0],  # London clay, modest corrosivity
        "inspire_prefix": "GB.LONDON.WATER",
    },
    "Sicily": {
        # Catania + Etna foothills — leak-prone aqueduct corridor
        "bbox": (37.480, 14.980, 37.560, 15.130),
        "center": (15.0830, 37.5079),
        "country": "IT",
        "materials": IT_MATERIALS,
        "freeze_thaw": 5,
        "soil_choices": [1.0, 2.0, 4.0],  # volcanic + saline pockets
        "inspire_prefix": "IT.SICILY.WATER",
    },
    "Andalusia": {
        # Sevilla — drought-vulnerable irrigation hub
        "bbox": (37.355, -6.020, 37.415, -5.940),
        "center": (-5.9845, 37.3891),
        "country": "ES",
        "materials": ES_MATERIALS,
        "freeze_thaw": 3,
        "soil_choices": [1.0, 1.0, 2.0],  # mild soils
        "inspire_prefix": "ES.ANDALUSIA.WATER",
    },
}

# Shamir-Howard constants (Folkman 2018 calibration) per material.
SH_CONSTANTS = {
    "Cast Iron": (0.025, 0.10),
    "Asbestos Cement": (0.020, 0.08),
    "Steel": (0.020, 0.085),
    "Ductile Iron": (0.015, 0.05),
    "PVC": (0.005, 0.03),
    "HDPE": (0.005, 0.025),
    "Prestressed Concrete": (0.018, 0.07),
}

# ─────────────────────────────────────────────────────────────
# In-memory cache: city_key → (fetched_at_epoch, payload).
# TTL is generous because Overpass is the slow path — once we've
# seen a city, serve it instantly until 30 min elapse.
# ─────────────────────────────────────────────────────────────
_CACHE = {}
_CACHE_TTL_SECONDS = 30 * 60


def _build_synthetic_payload(city_key, cfg):
    """
    Synthetic fallback when Overpass is unreachable OR we've never
    seen this city before. Generates a plausible synthetic network
    of 30-50 segments inside the city's bbox.
    """
    south, west, north, east = cfg["bbox"]
    n_segments = random.randint(35, 55)
    features = []
    for i in range(n_segments):
        # Build a 2-4 vertex polyline inside the bbox
        n_verts = random.randint(2, 4)
        coords = []
        seed_lng = random.uniform(west, east)
        seed_lat = random.uniform(south, north)
        for _ in range(n_verts):
            seed_lng += random.uniform(-0.004, 0.004)
            seed_lat += random.uniform(-0.004, 0.004)
            coords.append([seed_lng, seed_lat])

        feature = _materialize_feature(
            coords=coords,
            element_id=f"synth_{i}",
            highway="residential",
            cfg=cfg,
        )
        features.append(feature)

    return {
        "type": "FeatureCollection",
        "execution_meta": {
            "data_source": "Synthetic WDN (Overpass unavailable)",
            "standard": "INSPIRE D2.8.III.6 Compliant",
            "feature_count": len(features),
            "city": city_key,
            "country": cfg["country"],
            "bbox": list(cfg["bbox"]),
            "center": list(cfg["center"]),
            "disclosure": (
                "Geometry generated synthetically because Overpass API "
                "could not be reached. Attributes sampled from regional priors."
            ),
        },
        "features": features,
    }


def _materialize_feature(coords, element_id, highway, cfg):
    """
    Common feature builder used by both the live OSM path and the
    synthetic fallback. Pulls material/age from regional priors and
    runs the Shamir-Howard risk model.
    """
    # 1. Synthetic diameter from road class
    if "primary" in highway:
        diam_mm, k_diam = random.randint(300, 500), 0.4
    elif "secondary" in highway:
        diam_mm, k_diam = random.randint(200, 300), 1.0
    elif "tertiary" in highway:
        diam_mm, k_diam = random.randint(150, 200), 1.5
    else:
        diam_mm, k_diam = random.randint(80, 150), 1.5

    # 2. Material + install year from regional prior
    r = random.random()
    cumulative = 0
    material = "Cast Iron"
    install_year = 1970
    for mat, prob, y_min, y_max in cfg["materials"]:
        cumulative += prob
        if r <= cumulative:
            material = mat
            install_year = random.randint(y_min, y_max)
            break

    age = 2026 - install_year

    # 3. Environmental modifiers
    k_soil = random.choice(cfg["soil_choices"])
    k_ft = 1 + 0.005 * (cfg["freeze_thaw"] - 50)

    # 4. Shamir-Howard risk
    n0, a = SH_CONSTANTS.get(material, (0.02, 0.08))
    lambda_t = n0 * math.exp(a * age) * k_soil * k_diam * k_ft
    p_fail = 1 - math.exp(-lambda_t)
    # Clamp — some elderly asbestos pipes saturate p_fail at 1.0 which
    # makes the magma ramp lose all detail. Compress into 0..0.98.
    p_fail = min(p_fail, 0.98)

    # Approximate length (km) using haversine across the polyline
    length_km = 0.0
    for j in range(len(coords) - 1):
        length_km += _haversine_km(coords[j], coords[j + 1])

    return {
        "type": "Feature",
        "geometry": {"type": "LineString", "coordinates": coords},
        "properties": {
            "@type": "WaterPipe",
            "inspireId": f"{cfg['inspire_prefix']}.{element_id}",
            "utilityDeliveryType": "water",
            "waterType": "drinkingWater",
            "currentStatus": "functional",
            "verticalPosition": "underground",
            "validFrom": f"{install_year}-01-01T00:00:00Z",
            "material": material,
            "install_year": install_year,
            "age_years": age,
            "diameter_mm": diam_mm,
            "length_km": round(length_km, 3),
            "risk_score": round(p_fail, 4),
            "provenance": {
                "geometry": {"source": "OpenStreetMap", "method": "road centerline proxy"},
                "material": {"source": "synthetic", "prior_basis": ["regional priors"]},
                "install_year": {"source": "synthetic", "method": "uniform sample within material band"},
                "risk_score": {"source": "synthetic", "model": "Shamir-Howard 1979", "calibration": "Folkman 2018"},
            },
        },
    }


def _haversine_km(p1, p2):
    """Great-circle distance in km between two [lng, lat] points."""
    lng1, lat1 = math.radians(p1[0]), math.radians(p1[1])
    lng2, lat2 = math.radians(p2[0]), math.radians(p2[1])
    dlat = lat2 - lat1
    dlng = lng2 - lng1
    a = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlng / 2) ** 2
    return 6371.0 * 2 * math.asin(math.sqrt(a))


def fetch_inspire_compliant_network(city="Pleven"):
    """
    Multi-city aware. Returns INSPIRE-compliant FeatureCollection.

    Strategy:
      1. If city in cache and not expired → return cache (instant).
      2. Else hit Overpass live; on success cache and return.
      3. On any Overpass failure → synthesize a network and cache it
         (so we don't keep retrying on every poll).
    """
    cfg = CITY_REGISTRY.get(city)
    if cfg is None:
        # Unknown city → fall through to Pleven so the demo never crashes
        cfg = CITY_REGISTRY["Pleven"]
        city = "Pleven"

    now = time.time()
    cached = _CACHE.get(city)
    if cached and (now - cached[0]) < _CACHE_TTL_SECONDS:
        # Tag the response so the frontend knows it's cached
        payload = dict(cached[1])
        payload["execution_meta"] = dict(payload["execution_meta"])
        payload["execution_meta"]["cache_status"] = "HIT"
        payload["execution_meta"]["cache_age_s"] = round(now - cached[0], 1)
        return payload

    # bbox is (south, west, north, east) — Overpass wants exactly this order
    south, west, north, east = cfg["bbox"]
    bbox_str = f"{south},{west},{north},{east}"

    query = f"""
    [out:json][timeout:25];
    (
      way["highway"~"primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|residential|unclassified|living_street|service"]({bbox_str});
    );
    out geom;
    """

    headers = {"User-Agent": "VIDRA-CASSINI-Hackathon-App/1.0"}

    try:
        response = requests.post(
            "https://overpass-api.de/api/interpreter",
            data={"data": query},
            headers=headers,
            timeout=30,
        )
        response.raise_for_status()
        osm_data = response.json()
    except Exception as e:
        # Live fetch failed — synthesize and cache so we don't hammer
        synthetic = _build_synthetic_payload(city, cfg)
        synthetic["execution_meta"]["overpass_error"] = str(e)[:160]
        _CACHE[city] = (now, synthetic)
        return synthetic

    features = []
    for element in osm_data.get("elements", []):
        if element["type"] != "way":
            continue
        coords = [[n["lon"], n["lat"]] for n in element.get("geometry", [])]
        if len(coords) < 2:
            continue
        tags = element.get("tags", {})
        highway = tags.get("highway", "unclassified")
        feature = _materialize_feature(
            coords=coords,
            element_id=str(element["id"]),
            highway=highway,
            cfg=cfg,
        )
        features.append(feature)

    payload = {
        "type": "FeatureCollection",
        "execution_meta": {
            "data_source": "Synthetic WDN via OSM Proxy",
            "standard": "INSPIRE D2.8.III.6 Compliant",
            "feature_count": len(features),
            "city": city,
            "country": cfg["country"],
            "bbox": list(cfg["bbox"]),
            "center": list(cfg["center"]),
            "cache_status": "MISS (fresh fetch)",
            "disclosure": (
                "No municipal pipe data is public; geometry derived from OSM roads. "
                "Attributes sampled from region-specific priors."
            ),
        },
        "features": features,
    }

    _CACHE[city] = (now, payload)
    return payload


def get_city_list():
    """Return city metadata for the frontend dropdown."""
    return [
        {
            "key": key,
            "country": cfg["country"],
            "center": list(cfg["center"]),
            "bbox": list(cfg["bbox"]),
        }
        for key, cfg in CITY_REGISTRY.items()
    ]
