import httpx
from datetime import datetime, timedelta
from typing import List, Dict, Tuple
from urllib.parse import quote
import pandas as pd
from app.core.config import settings

# Updated Master Map with Old + New Stocks
SYMBOL_MAP = {
    # --- Purane Stocks ---
    "SWIGGY": "NSE_EQ|INE00H001014",
    "PFOCUS": "NSE_EQ|INE367G01038",
    "KFINTECH": "NSE_EQ|INE138Y01010",
    "ITC": "NSE_EQ|INE154A01025",
    "TATASILV": "NSE_EQ|INE081A01020",
    "MID150CASE": "NSE_EQ|INF204KB17I5",
    "RPOWER": "NSE_EQ|INE614G01033",
    "SUZLON": "NSE_EQ|INE040H01021",
    "RELIANCE": "NSE_EQ|INE002A01018",
    "HDFCBANK": "NSE_EQ|INE040A01034",

    # --- Naye Stocks ---
    "ORCHASP": "NSE_EQ|INE215B01022",
    "SGLRES": "NSE_EQ|INE967B01028",
    "TECILCHEM": "NSE_EQ|INE014B01011",  # Corrected symbol from TECHILCHEM
    "SKCIL": "NSE_EQ|INE260E01014",
    "SVGLOBAL": "NSE_EQ|INE159L01013",
    "AFIL": "NSE_EQ|INE916Y01027",
    "SGRL": "NSE_EQ|INE414Y01015",
    "DJML": "NSE_EQ|INE0B1K01014",
    "KALYANIFRG": "NSE_EQ|INE314G01014",
    "MBLINFRA": "NSE_EQ|INE912H01013",
    "DCW": "NSE_EQ|INE500A01029",
    "HIKAL": "NSE_EQ|INE475B01022",
    "FAZE3Q": "NSE_EQ|INE963C01033",
    "DBREALTY": "NSE_EQ|INE879I01012",
    "SFCTECH": "NSE_EQ|INE0PKN01028",
    "TMCINDIA": "NSE_EQ|INE1EKW01013",
    "ZETWERK": "NSE_EQ|INE09PO01019",
    "BANCOINDIA": "NSE_EQ|INE213C01025",  # Corrected symbol from BANCOININDIA
    "HPL": "NSE_EQ|INE495S01016"
}

async def fetch_live_ltp() -> Dict[str, float]:
    """Fetches the real-time Last Traded Price for all mapped stocks."""
    keys = ",".join(SYMBOL_MAP.values())
    url = f"https://api.upstox.com/v2/market-quote/ltp?instrument_key={quote(keys)}"
    headers = {'Accept': 'application/json', 'Authorization': f'Bearer {settings.UPSTOX_ACCESS_TOKEN}'}
    
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.get(url, headers=headers)
            if res.status_code == 200:
                data = res.json().get("data", {})
                return {k: v["last_price"] for k, v in data.items()}
    except Exception as e:
        print(f"Failed to fetch LTP: {e}")
    return {}

async def fetch_upstox_candles(symbol: str, timeframe: str = "1d", live_ltp: float = None) -> Tuple[List[Dict], str]:
    instrument_key = SYMBOL_MAP.get(symbol)
    if not instrument_key:
        return [], f"Missing ISIN for {symbol}"

    encoded_key = quote(instrument_key)
    to_date = datetime.now().strftime("%Y-%m-%d")
    
    if timeframe == "1d":
        unit, interval = "days", "1"
        from_date = (datetime.now() - timedelta(days=90)).strftime("%Y-%m-%d")
    elif timeframe in ["5m", "10m", "15m"]:
        unit, interval = "minutes", "1"
        from_date = (datetime.now() - timedelta(days=5)).strftime("%Y-%m-%d")
    elif timeframe == "30m":
        unit, interval = "minutes", "30"
        from_date = (datetime.now() - timedelta(days=15)).strftime("%Y-%m-%d")
    else:
        unit, interval = "days", "1"
        from_date = (datetime.now() - timedelta(days=90)).strftime("%Y-%m-%d")

    # Using V3 Endpoint
    url = f"https://api.upstox.com/v3/historical-candle/{encoded_key}/{unit}/{interval}/{to_date}/{from_date}"
    headers = {'Accept': 'application/json', 'Authorization': f'Bearer {settings.UPSTOX_ACCESS_TOKEN}'}

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(url, headers=headers)
            if response.status_code != 200:
                return [], f"HTTP {response.status_code}: {response.text}"
            
            data = response.json().get("data", {}).get("candles", [])
            if not data:
                return [], f"Upstox returned 0 candles for {symbol}"

            # INJECT LIVE PRICE FOR TODAY (Only for daily timeframe)
            if live_ltp and timeframe == "1d":
                today_str = datetime.now().strftime("%Y-%m-%d")
                last_date_str = data[0][0] # Upstox returns newest first
                
                if last_date_str.startswith(today_str):
                    # Update today's forming candle
                    data[0][4] = str(live_ltp) # close
                    data[0][2] = str(max(float(data[0][2]), live_ltp)) # high
                    data[0][3] = str(min(float(data[0][3]), live_ltp)) # low
                else:
                    # Append a new candle for today
                    today_iso = datetime.now().isoformat() + "+05:30"
                    data.insert(0, [today_iso, str(live_ltp), str(live_ltp), str(live_ltp), str(live_ltp), "0", "0"])

            df = pd.DataFrame(data, columns=["date", "open", "high", "low", "close", "volume", "oi"])
            df["date"] = pd.to_datetime(df["date"])
            df = df.sort_values("date").set_index("date")

            if timeframe == "5m":
                df = df.resample('5T').agg({'open':'first', 'high':'max', 'low':'min', 'close':'last', 'volume':'sum'}).dropna()
            elif timeframe == "10m":
                df = df.resample('10T').agg({'open':'first', 'high':'max', 'low':'min', 'close':'last', 'volume':'sum'}).dropna()
            elif timeframe == "15m":
                df = df.resample('15T').agg({'open':'first', 'high':'max', 'low':'min', 'close':'last', 'volume':'sum'}).dropna()

            df = df.reset_index()
            
            formatted_candles = []
            for _, row in df.iterrows():
                formatted_candles.append({
                    "date": int(row["date"].timestamp()), 
                    "open": float(row["open"]),
                    "high": float(row["high"]),
                    "low": float(row["low"]),
                    "close": float(row["close"]),
                    "volume": int(row["volume"])
                })
            return formatted_candles, ""
    except Exception as e:
        return [], f"Exception: {str(e)}"