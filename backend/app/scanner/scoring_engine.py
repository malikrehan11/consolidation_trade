import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import pytz

def get_market_eta(hours_needed: float) -> str:
    """
    Calculates the actual future Date/Time taking into account market hours (9:15 to 15:30) 
    and skipping weekends (Sat/Sun).
    """
    if hours_needed >= 999:
        return "No Cross"
        
    ist = pytz.timezone('Asia/Kolkata')
    now = datetime.now(ist)
    
    # Start tracking from the next possible trading minute
    curr = now
    
    # If weekend, jump to Monday 9:15 AM
    if curr.weekday() == 5: # Saturday
        curr = curr + timedelta(days=2)
        curr = curr.replace(hour=9, minute=15, second=0, microsecond=0)
    elif curr.weekday() == 6: # Sunday
        curr = curr + timedelta(days=1)
        curr = curr.replace(hour=9, minute=15, second=0, microsecond=0)
    elif curr.hour >= 15 or (curr.hour == 15 and curr.minute > 30):
        # After market close (3:30 PM), jump to tomorrow 9:15 AM
        curr = curr + timedelta(days=1)
        curr = curr.replace(hour=9, minute=15, second=0, microsecond=0)
    elif curr.hour < 9 or (curr.hour == 9 and curr.minute < 15):
        # Before market open, set to today 9:15 AM
        curr = curr.replace(hour=9, minute=15, second=0, microsecond=0)
        
    # Skip weekend if the jump put us on a Saturday
    if curr.weekday() == 5:
        curr = curr + timedelta(days=2)
    elif curr.weekday() == 6:
        curr = curr + timedelta(days=1)
        
    # Now add the actual trading hours
    hours_remaining_today = 0
    
    # Check how many hours are left in the current trading day (closes at 15:30)
    if curr.hour < 15 or (curr.hour == 15 and curr.minute <= 30):
        market_close = curr.replace(hour=15, minute=30, second=0, microsecond=0)
        hours_remaining_today = (market_close - curr).total_seconds() / 3600.0
        
    if hours_needed <= hours_remaining_today:
        # Cross happens today!
        eta = curr + timedelta(hours=hours_needed)
    else:
        # Cross happens on a future day
        hours_left_to_consume = hours_needed - hours_remaining_today
        days_needed = int(np.ceil(hours_left_to_consume / 6.25))
        
        curr = curr + timedelta(days=1)
        curr = curr.replace(hour=9, minute=15, second=0, microsecond=0)
        
        days_added = 0
        while days_added < days_needed:
            if curr.weekday() == 5: # Skip Saturday
                curr = curr + timedelta(days=2)
            elif curr.weekday() == 6: # Skip Sunday
                curr = curr + timedelta(days=1)
            else:
                days_added += 1
                if days_added < days_needed:
                    curr = curr + timedelta(days=1)
                    
        # Add the remaining hours to the start of the target day
        hours_on_target_day = hours_left_to_consume % 6.25
        eta = curr + timedelta(hours=hours_on_target_day)

    # Format to "Mon 11:45 AM"
    return eta.strftime("%a %I:%M %p")


def calculate_consolidation_score(df: pd.DataFrame) -> dict:
    if len(df) < 30:
        return {"score": 0, "explanation": "Insufficient data"}

    df = df.tail(60).copy()
    close = df['close']
    high = df['high']
    low = df['low']
    volume = df['volume']
    
    # --- 1. MA CROSSOVER PREDICTION ---
    fast_ma = close.rolling(window=9).mean()
    slow_ma = close.rolling(window=21).mean()
    
    last_fast = fast_ma.iloc[-1]
    last_slow = slow_ma.iloc[-1]
    prev_fast = fast_ma.iloc[-2]
    prev_slow = slow_ma.iloc[-2]
    
    fast_slope = last_fast - prev_fast
    slow_slope = last_slow - prev_slow
    diff = last_fast - last_slow
    slope_diff = fast_slope - slow_slope
    
    days_to_cross = 999
    hours_to_cross = 999
    cross_status = "No Cross"
    market_eta = "No Cross"
    
    if slope_diff != 0:
        days_to_cross = -diff / slope_diff
        if days_to_cross > 0:
            hours_to_cross = days_to_cross * 6.25  # 6.25 trading hours per day
            cross_status = "Imminent" if days_to_cross <= 5 else "Approaching"
            market_eta = get_market_eta(hours_to_cross) # Calculate real world time
        elif days_to_cross < 0:
            cross_status = "Crossed"
            market_eta = "Already Crossed"

    # --- 2. CONSOLIDATION MATH ---
    recent_high = high.tail(20).max()
    recent_low = low.tail(20).min()
    current_price = close.iloc[-1]
    
    price_range_pct = (recent_high - recent_low) / current_price
    compression_score = max(0, 100 - (price_range_pct * 500)) 

    sma_20 = close.rolling(window=20).mean()
    std_20 = close.rolling(window=20).std()
    bbw = ((sma_20 + (std_20 * 2)) - (sma_20 - (std_20 * 2))) / sma_20
    current_bbw = bbw.iloc[-1]
    bb_score = max(0, min(100, (1 - (current_bbw - 0.02) / 0.10) * 100))

    tr = pd.concat([high - low, (high - close.shift()).abs(), (low - close.shift()).abs()], axis=1).max(axis=1)
    atr_14 = tr.rolling(window=14).mean()
    atr_ratio = tr.rolling(window=5).mean().iloc[-1] / atr_14.iloc[-1] if atr_14.iloc[-1] > 0 else 1
    atr_score = max(0, min(100, (1 - atr_ratio) * 200)) 

    vol_20 = volume.tail(20).mean()
    vol_50 = volume.tail(50).mean()
    vol_ratio = vol_20 / vol_50 if vol_50 > 0 else 1
    volume_score = max(0, min(100, (1 - (vol_ratio - 0.5) / 1.5) * 100))

    distance_from_mean = abs(current_price - sma_20.iloc[-1]) / sma_20.iloc[-1]
    stability_score = max(0, min(100, (1 - (distance_from_mean - 0.005) / 0.045) * 100))

    duration = 0
    for i in range(len(bbw)-1, -1, -1):
        if bbw.iloc[i] < 0.08:
            duration += 1
        else:
            break

    final_score = (
        (compression_score * 0.25) + 
        (bb_score * 0.25) + 
        (atr_score * 0.20) + 
        (volume_score * 0.15) + 
        (stability_score * 0.15)
    )

    explanation = (
        f"{duration}d base. Range: {price_range_pct*100:.1f}%. "
        f"ATR: {atr_ratio*100:.0f}%. Vol: {vol_ratio*100:.0f}%."
    )

    prev_close = close.iloc[-2]
    pct_change = ((current_price - prev_close) / prev_close) * 100

    return {
        "score": round(final_score, 2),
        "price": round(current_price, 2),
        "pct_change": round(pct_change, 2),
        "atr": round(atr_14.iloc[-1], 2),
        "bb_width_pct": round(current_bbw * 100, 2),
        "volume_ratio": round(vol_ratio, 2),
        "support": round(recent_low, 2),
        "resistance": round(recent_high, 2),
        "duration": duration,
        "explanation": explanation,
        "days_to_cross": round(days_to_cross, 1) if days_to_cross < 999 else 999,
        "hours_to_cross": round(hours_to_cross, 1) if hours_to_cross < 999 else 999,
        "cross_status": cross_status,
        "market_eta": market_eta # NEW: "Mon 11:45 AM"
    }