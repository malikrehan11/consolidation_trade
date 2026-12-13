import asyncio
from fastapi import APIRouter, Depends
import pandas as pd
import numpy as np
import random
from datetime import datetime, timedelta
from app.models.user import User
from app.api.v1.auth import get_current_user
from app.scanner.scoring_engine import calculate_consolidation_score
from app.market_data.providers.upstox_provider import fetch_upstox_candles, fetch_live_ltp, SYMBOL_MAP
from app.core.config import settings

router = APIRouter(prefix="/scanner", tags=["Scanner"])

def generate_simulated_data(tickers):
    """Generates mock data for stocks that fail to fetch from Upstox."""
    results = []
    for symbol in tickers:
        base_price = random.uniform(50, 3000)
        volatility = random.uniform(0.001, 0.03) 
        close_prices = [base_price]
        for _ in range(59):
            change = close_prices[-1] * np.random.normal(0, volatility)
            close_prices.append(max(1, close_prices[-1] + change))
            
        df = pd.DataFrame({
            'close': close_prices,
            'high': [c * random.uniform(1.001, 1.02) for c in close_prices],
            'low': [c * random.uniform(0.98, 0.999) for c in close_prices],
            'open': close_prices,
            'volume': [random.randint(10000, 500000) for _ in range(60)]
        })
        
        metrics = calculate_consolidation_score(df)
        results.append({
            "symbol": symbol,
            "company_name": f"{symbol} Industries Ltd",
            "exchange": "NSE",
            **metrics,
            "data_mode": "SIMULATED",
            "last_updated": datetime.now().isoformat()
        })
    return results

@router.get("/top20")
async def get_top_20(current_user: User = Depends(get_current_user)):
    results = []
    failed_symbols = [] 
    data_mode = "LIVE (PERSONAL USE ONLY)"
    upstox_error = None
    use_live_data = settings.PUBLIC_LIVE_MODE_ENABLED and settings.UPSTOX_ACCESS_TOKEN
    
    if use_live_data:
        try:
            # 1. Fetch live LTP
            live_prices = await fetch_live_ltp()
            
            # 2. Fetch historical data for all stocks
            tickers = list(SYMBOL_MAP.keys())
            tasks = []
            for symbol in tickers:
                key = SYMBOL_MAP.get(symbol)
                ltp = live_prices.get(key)
                tasks.append(fetch_upstox_candles(symbol, "1d", live_ltp=ltp))
                
            all_candles = await asyncio.gather(*tasks)
            
            # 3. Process results
            for symbol, (candles, err) in zip(tickers, all_candles):
                if err or not candles or len(candles) < 30:
                    # If Upstox fails for this stock, add to failed list
                    failed_symbols.append(symbol)
                    if err and not upstox_error: 
                        upstox_error = f"{symbol} -> {err}"
                    continue 
                    
                df = pd.DataFrame(candles)
                metrics = calculate_consolidation_score(df)
                
                results.append({
                    "symbol": symbol,
                    "company_name": f"{symbol} Ltd",
                    "exchange": "NSE",
                    **metrics,
                    "data_mode": "LIVE (PERSONAL USE ONLY)",
                    "last_updated": datetime.now().isoformat()
                })
                
        except Exception as e:
            upstox_error = str(e)
            failed_symbols = list(SYMBOL_MAP.keys())

    # 4. Fallback for failed stocks
    if failed_symbols:
        simulated_results = generate_simulated_data(failed_symbols)
        results.extend(simulated_results)
        if len(results) == len(failed_symbols): 
             data_mode = "SIMULATED"

    # 5. Sort by AI Priority
    def sort_key(stock):
        is_imminent = 1 if (stock['cross_status'] == "Imminent") else 0
        hours = stock['hours_to_cross'] if stock['hours_to_cross'] > 0 else 999
        hours_score = 1000 - hours 
        score = stock['score']
        return (is_imminent, hours_score, score)

    results.sort(key=sort_key, reverse=True)
    
    return {
        "data_mode": data_mode,
        "error": upstox_error,
        "count": min(20, len(results)), 
        "stocks": results[:20] 
    }

@router.get("/candles/{symbol}")
async def get_stock_candles(symbol: str, timeframe: str = "1d", current_user: User = Depends(get_current_user)):
    use_live_data = settings.PUBLIC_LIVE_MODE_ENABLED and settings.UPSTOX_ACCESS_TOKEN
    candles = []
    
    if use_live_data:
        live_prices = await fetch_live_ltp()
        ltp = live_prices.get(SYMBOL_MAP.get(symbol))
        candles, err = await fetch_upstox_candles(symbol, timeframe, live_ltp=ltp)
        
    if not candles:
        # Fallback simulated data for the chart
        base_price = random.uniform(50, 3000)
        volatility = random.uniform(0.01, 0.03)
        close_prices = [base_price]
        for _ in range(59):
            change = close_prices[-1] * np.random.normal(0, volatility)
            close_prices.append(max(1, close_prices[-1] + change))
            
        chart_data = []
        start_date = datetime.now() - timedelta(days=60)
        for i in range(60):
            current_date = start_date + timedelta(days=i)
            c = close_prices[i]
            o = c * random.uniform(0.99, 1.01)
            h = max(o, c) * random.uniform(1.001, 1.02)
            l = min(o, c) * random.uniform(0.98, 0.999)
            chart_data.append({
                "time": int(current_date.timestamp()),
                "open": round(o, 2), "high": round(h, 2), "low": round(l, 2), "close": round(c, 2)
            })
        return {"symbol": symbol, "data": chart_data, "mode": "SIMULATED"}

    chart_data = [
        {"time": c["date"], "open": c["open"], "high": c["high"], "low": c["low"], "close": c["close"]}
        for c in candles
    ]
    return {"symbol": symbol, "data": chart_data, "mode": "LIVE"}