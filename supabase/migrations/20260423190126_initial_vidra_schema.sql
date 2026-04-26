-- Enable PostGIS for spatial data
CREATE EXTENSION IF NOT EXISTS postgis;

-- 1. District Metered Areas (DMAs) for the ILI compliance grouping
CREATE TABLE dmas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    utility_name TEXT NOT NULL,
    dma_name TEXT NOT NULL,
    geom geometry(Polygon, 4326),
    avg_pressure_mhead FLOAT NOT NULL -- P parameter for ILI
);

-- 2. The Pipe Network
CREATE TABLE pipes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dma_id UUID REFERENCES dmas(id),
    geom geometry(LineString, 4326),
    material TEXT,
    length_km FLOAT NOT NULL, -- Lm parameter for ILI
    install_year INT,
    risk_score FLOAT DEFAULT 0.0 -- Tile 1 output
);

-- 3. The EGMS Displacement Points (Tile 1 Input)
CREATE TABLE egms_points (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    geom geometry(Point, 4326),
    velocity_mm_yr FLOAT NOT NULL,
    coherence FLOAT
);

-- Create a spatial index for lightning-fast ST_Within joins
CREATE INDEX idx_egms_geom ON egms_points USING GIST (geom);

-- 4. Reservoir Telemetry (Tile 3 Time-Series)
CREATE TABLE reservoir_telemetry (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservoir_name TEXT NOT NULL,
    measurement_date DATE NOT NULL,
    ndwi_mean FLOAT,
    estimated_volume_m3 FLOAT
);