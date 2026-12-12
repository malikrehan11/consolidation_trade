import { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";
import StockChart from "../components/StockChart";

interface Stock {
  symbol: string;
  price: number;
  pct_change: number;
  score: number;
  duration: number;
  atr: number;
  bb_width_pct: number;
  volume_ratio: number;
  support: number;
  resistance: number;
  explanation: string;
  days_to_cross: number;
  hours_to_cross: number;
  cross_status: string;
  market_eta: string; 
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dataMode, setDataMode] = useState<string>("");
  const [apiError, setApiError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [isMarketOpen, setIsMarketOpen] = useState<boolean>(false);

  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [timeframe, setTimeframe] = useState<string>("1d");
  const [chartData, setChartData] = useState<any[]>([]);
  const [chartMode, setChartMode] = useState<string>("");
  const [chartLoading, setChartLoading] = useState(false);

  const checkMarketStatus = () => {
    const now = new Date();
    const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
    const istDate = new Date(utc + (3600000 * 5.5));
    const day = istDate.getDay();
    const timeInMinutes = istDate.getHours() * 60 + istDate.getMinutes();
    if (day === 0 || day === 6) return false;
    if (timeInMinutes < 555 || timeInMinutes >= 930) return false;
    return true;
  };

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    const marketOpen = checkMarketStatus();
    setIsMarketOpen(marketOpen);

    const fetchScannerData = () => {
      api.getTop20(token)
        .then((data) => {
          setStocks(data.stocks);
          setDataMode(data.data_mode);
          setApiError(data.error || null);
          setLoading(false);
          setLastUpdated(new Date().toLocaleTimeString());
        })
        .catch((err) => {
          setError(err.message);
          setLoading(false);
        });
    };

    fetchScannerData();
    
    // Fix 3: Replaced NodeJS.Timeout with standard browser number
    let intervalId: number | undefined;
    if (marketOpen) {
      intervalId = window.setInterval(fetchScannerData, 5000);
    }
    
    return () => { 
      if (intervalId) window.clearInterval(intervalId); 
    };
  }, []);

  const fetchChart = async (symbol: string, tf: string) => {
    setChartLoading(true);
    const token = localStorage.getItem("token");
    if (!token) return;
    try {
      const res = await api.getCandles(token, symbol, tf);
      setChartData(res.data);
      setChartMode(res.mode);
    } catch (err) {
      console.error(err);
      setChartData([]); 
      setChartMode("ERROR");
    } finally {
      setChartLoading(false);
    }
  };

  const handleOpenChart = (symbol: string) => {
    setSelectedSymbol(symbol);
    setTimeframe("1d"); 
    fetchChart(symbol, "1d");
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <header className="border-b border-border p-4 flex justify-between items-center bg-panel sticky top-0 z-10">
        <h1 className="text-xl font-bold tracking-tight text-white">Consolidation Scanner</h1>
        <div className="flex items-center gap-4">
          <span className="text-sm text-muted">{user?.full_name || user?.email} ({user?.role})</span>
          <button onClick={handleLogout} className="text-sm bg-border hover:bg-muted text-white py-1 px-3 rounded transition">
            Logout
          </button>
        </div>
      </header>

      <main className="flex-1 p-8">
        <div className="max-w-7xl mx-auto">
          
          <div className="flex justify-between items-end mb-6">
            <div>
              <h2 className="text-2xl font-semibold mb-2">AI Prioritized Consolidating Stocks</h2>
              <p className="text-sm text-muted mb-2">Ranked by Consolidation Squeeze + Imminent MA Crossover</p>
              
              {dataMode === "LIVE (PERSONAL USE ONLY)" ? (
                <p className="text-sm text-green-500 bg-green-500/10 px-3 py-1 rounded inline-block border border-green-500/20">
                  🟢 LIVE UPSTOX DATA
                </p>
              ) : (
                <div className="text-sm text-yellow-500 bg-yellow-500/10 px-3 py-1 rounded inline-block border border-yellow-500/20 max-w-2xl">
                  <strong>⚠️ SIMULATED DATA.</strong> {apiError || "Using fallback data"}
                </div>
              )}
            </div>
            
            <div className="text-right text-sm">
              {isMarketOpen ? (
                <div className="flex flex-col items-end">
                  <span className="text-green-500 font-bold flex items-center gap-2">
                    <span className="relative flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
                    </span>
                    MARKET OPEN
                  </span>
                  <span className="text-xs text-muted mt-1">AI Scanning every 5s</span>
                </div>
              ) : (
                <div className="flex flex-col items-end">
                  <span className="text-red-500 font-bold flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-red-500"></span>
                    MARKET CLOSED
                  </span>
                </div>
              )}
              <div className="text-xs text-muted mt-2">Updated: {lastUpdated}</div>
            </div>
          </div>

          {selectedSymbol && (
            <div className="mb-8">
              {chartLoading ? (
                <div className="h-[400px] flex items-center justify-center bg-panel border border-border rounded-lg text-muted">
                  Loading chart data for {selectedSymbol}...
                </div>
              ) : (
                <StockChart 
                  data={chartData} 
                  symbol={selectedSymbol} 
                  timeframe={timeframe} 
                  mode={chartMode} 
                  onTimeframeChange={(tf) => { setTimeframe(tf); fetchChart(selectedSymbol, tf); }} 
                />
              )}
            </div>
          )}

          {loading ? (
            <div className="text-center py-20 text-muted">AI Scanning...</div>
          ) : error ? (
            <div className="text-center py-20 text-down">{error}</div>
          ) : (
            <div className="bg-panel border border-border rounded-lg overflow-hidden shadow-2xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm whitespace-nowrap">
                  <thead className="bg-[#121212] border-b border-border text-muted">
                    <tr>
                      <th className="px-4 py-3 font-medium">Symbol</th>
                      <th className="px-4 py-3 font-medium">LTP</th>
                      <th className="px-4 py-3 font-medium">Change</th>
                      <th className="px-4 py-3 font-medium text-center">Score</th>
                      <th className="px-4 py-3 font-medium text-purple-400">AI MA Target (IST)</th>
                      <th className="px-4 py-3 font-medium text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {stocks.map((stock) => (
                      <tr 
                        key={stock.symbol} 
                        className="hover:bg-[#1a1a1a] transition-colors"
                      >
                        <td className="px-4 py-3 font-semibold text-white">{stock.symbol}</td>
                        <td className="px-4 py-3">₹{stock.price.toLocaleString()}</td>
                        <td className={`px-4 py-3 font-medium ${stock.pct_change >= 0 ? 'text-up' : 'text-down'}`}>
                          {stock.pct_change >= 0 ? '+' : ''}{stock.pct_change}%
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="bg-up/20 text-up border border-up/30 font-bold px-2 py-1 rounded">
                            {stock.score}
                          </span>
                        </td>
                        
                        <td className="px-4 py-3">
                          {stock.cross_status === "Imminent" ? (
                            <span className="bg-purple-500/20 text-purple-400 border border-purple-500/30 font-bold px-2 py-1 rounded flex items-center gap-1 w-max" title="Approximate projection based on current slope">
                              🚀 {stock.market_eta}
                            </span>
                          ) : stock.cross_status === "Approaching" ? (
                            <span className="text-purple-300 text-xs font-medium">
                              {stock.market_eta}
                            </span>
                          ) : stock.cross_status === "Crossed" ? (
                            <span className="text-green-400 text-xs font-medium">✓ Crossed</span>
                          ) : (
                            <span className="text-muted text-xs">No Cross</span>
                          )}
                        </td>

                        <td className="px-4 py-3 text-center">
                          <button 
                            onClick={() => handleOpenChart(stock.symbol)}
                            className="bg-border hover:bg-muted text-white text-xs px-3 py-1.5 rounded transition font-medium"
                          >
                            📊 View Chart
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}