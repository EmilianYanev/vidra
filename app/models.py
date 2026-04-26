from pydantic import BaseModel

class ILIRequest(BaseModel):
    utility_name: str
    dma_name: str
    length_of_mains_km: float          # Lm
    number_of_connections: int         # Nc
    length_of_property_pipes_km: float # Lp
    avg_pressure_mhead: float          # P
    current_annual_real_losses: float  # CARL in m3/year