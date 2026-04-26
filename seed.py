import os
from app.database import supabase

def seed_database():
    print("Seeding Pleven DMA...")
    dma_res = supabase.table("dmas").insert({
        "utility_name": "ViK Pleven",
        "dma_name": "Pleven Center",
        "geom": "SRID=4326;POLYGON((24.61 43.40, 24.63 43.40, 24.63 43.42, 24.61 43.42, 24.61 43.40))",
        "avg_pressure_mhead": 45.0
    }).execute()
    
    dma_id = dma_res.data[0]['id']

    print("Seeding pipe geometries...")
    supabase.table("pipes").insert([
        {
            "dma_id": dma_id,
            "geom": "SRID=4326;LINESTRING(24.6167 43.4067, 24.6250 43.4100)",
            "material": "Cast Iron",
            "length_km": 1.2,
            "install_year": 1965,
            "risk_score": 0.92
        },
        {
            "dma_id": dma_id,
            "geom": "SRID=4326;LINESTRING(24.6250 43.4100, 24.6300 43.4150)",
            "material": "HDPE",
            "length_km": 0.8,
            "install_year": 2010,
            "risk_score": 0.15
        }
    ]).execute()
    print("Done! Database is locked and loaded.")

if __name__ == "__main__":
    seed_database()