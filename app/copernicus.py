import os
import requests
from datetime import datetime, timedelta
import math # Make sure this is imported at the top if it isn't already

# --- UPDATED TO CDSE ENDPOINTS ---
TOKEN_URL = "https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token"
STATS_URL = "https://sh.dataspace.copernicus.eu/api/v1/statistics"

def get_copernicus_token():
    client_id = os.environ.get("COPERNICUS_CLIENT_ID")
    client_secret = os.environ.get("COPERNICUS_CLIENT_SECRET")
    
    if not client_id or not client_secret:
        raise ValueError("Missing Copernicus credentials in .env")

    # CDSE requires this payload format
    payload = {
        "grant_type": "client_credentials",
        "client_id": client_id,
        "client_secret": client_secret
    }
    
    headers = {
        "Content-Type": "application/x-www-form-urlencoded"
    }
    
    response = requests.post(TOKEN_URL, data=payload, headers=headers)
    response.raise_for_status()
    return response.json().get("access_token")

def fetch_reservoir_ndwi():
    """
    Fetches the monthly average NDWI for the reservoir over the last 90 days.
    """
    token = get_copernicus_token()
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    }

    # Time range: Last 90 days
    end_date = datetime.utcnow()
    start_date = end_date - timedelta(days=90)

    # Evalscript: Calculates NDWI from Green (B03) and NIR (B08)
    evalscript = """
    //VERSION=3
    function setup() {
      return {
        input: [{ bands: ["B03", "B08", "dataMask"] }],
        output: [
          { id: "default", bands: 1 },
          { id: "dataMask", bands: 1 }
        ]
      };
    }
    function evaluatePixel(samples) {
      let ndwi = (samples.B03 - samples.B08) / (samples.B03 + samples.B08);
      return {
        default: [ndwi],
        dataMask: [samples.dataMask]
      };
    }
    """

    # Sentinel Hub Statistical API Payload (Works identically on CDSE)
    payload = {
        "input": {
            "bounds": {
                # Bounding box roughly around the Cherni Osam catchment area
                "bbox": [24.73, 42.74, 24.81, 42.80]
            },
            "data": [
                {
                    "type": "sentinel-2-l2a",
                    "dataFilter": {
                        "mosaickingOrder": "leastCC",
                        "maxCloudCoverage": 20
                    }
                }
            ]
        },
        "aggregation": {
            "timeRange": {
                "from": start_date.strftime("%Y-%m-%dT00:00:00Z"),
                "to": end_date.strftime("%Y-%m-%dT00:00:00Z")
            },
            "aggregationInterval": {
                "of": "P1M" # Aggregate data per month (P1M)
            },
            "evalscript": evalscript,
            "resolutions": {
                "default": [10, 10] # 10m resolution for Sentinel-2
            }
        }
    }

    response = requests.post(STATS_URL, headers=headers, json=payload)
    response.raise_for_status()
    return response.json()

def fetch_sar_backscatter():
    """
    Fetches real Sentinel-1 C-Band SAR backscatter stats (VV & VH) for the target DMA.
    """
    token = get_copernicus_token()
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    }

    # Time range: Last 30 days to get the most recent median stack
    end_date = datetime.utcnow()
    start_date = end_date - timedelta(days=30)

    # Evalscript: Extracts VV (Vertical-Vertical) and VH (Vertical-Horizontal) polarizations
    evalscript = """
    //VERSION=3
    function setup() {
      return {
        input: [{ bands: ["VV", "VH", "dataMask"] }],
        output: [
          { id: "default", bands: 2 },
          { id: "dataMask", bands: 1 }
        ]
      };
    }
    function evaluatePixel(samples) {
      return {
        default: [samples.VV, samples.VH],
        dataMask: [samples.dataMask]
      };
    }
    """

    payload = {
        "input": {
            "bounds": {
                # Bounding box specifically around the Pleven Center DMA we seeded in the database
                "bbox": [24.61, 43.40, 24.63, 43.42] 
            },
            "data": [
                {
                    "type": "sentinel-1-grd",
                    "dataFilter": {
                        "resolution": "HIGH",
                        "acquisitionMode": "IW",
                        "polarization": "DV" # Dual polarization VV+VH
                    }
                }
            ]
        },
        "aggregation": {
            "timeRange": {
                "from": start_date.strftime("%Y-%m-%dT00:00:00Z"),
                "to": end_date.strftime("%Y-%m-%dT00:00:00Z")
            },
            "aggregationInterval": {
                "of": "P30D" # Aggregate the whole 30 days into one statistical baseline
            },
            "evalscript": evalscript,
            "resolutions": {
                "default": [10, 10] # 10-meter radar resolution
            }
        }
    }

    response = requests.post(STATS_URL, headers=headers, json=payload)
    response.raise_for_status()
    return response.json()