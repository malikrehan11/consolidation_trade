import pandas as pd
import numpy as np
from datetime import datetime, timedelta

class SampleProvider:
    def __init__(self, num_stocks=300):
        self.num_stocks = num_stocks
        self.stocks = self._generate_mock_universe()

    def _generate_mock_universe(self):
        np.random.seed(42)
        stocks = []
        symbols = ["RELIANCE", "TCS", "HDFCBANK", "INFY", "ICICIBANK", "SBIN", "BHARTIARTL", "ITC", "LT", "KOTAKBANK"]
        # Pad with generic symbols
        for i in range(10, self.num_stocks):
            symbols.append(f"STOCK{i}")
        
        for sym in symbols:
            # Randomly assign if this stock is consolidating (30% chance)
            is_consolidating = np.random.rand() < 0.3
            base_price = np.random.uniform(100, 3000)
            
            # Generate 60 days of data
            dates = [datetime.now() - timedelta(days=x) for x in range(60, 0, -1)]
            data = []
            
            for d in dates:
                if is_consolidating:
                    # Tight range, low volume
                    change = np.random.uniform(-0.005, 0.005)
                    vol = np.random.randint(10000, 50000)
                else:
                    # Trending, higher volatility
                    change = np.random.uniform(-0.03, 0.03)
                    vol = np.random.randint(50000, 200000)
                
                base_price = base_price * (1 + change)
                high = base_price * (1 + abs(np.random.uniform(0, 0.01 if is_consolidating else 0.03)))
                low = base_price * (1 - abs(np.random.uniform(0, 0.01 if is_consolidating else 0.03)))
                
                data.append({
                    "date": d,
                    "open": base_price,
                    "high": high,
                    "low": low,
                    "close": base_price,
                    "volume": vol
                })
            
            stocks.append({
                "symbol": sym,
                "exchange": "NSE",
                "company_name": f"{sym} Ltd",
                "data": pd.DataFrame(data)
            })
            
        return stocks

    def get_all_data(self):
        return self.stocks