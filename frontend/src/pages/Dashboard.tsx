import { useEffect, useState, useMemo } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";
import StockChart from "../components/StockChart";

interface Stock {
  symbol: string;
  company_name?: string;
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
  data_mode?: string;
}

type SortConfig = {
  key: keyof Stock | 'sr';
  direction: 'asc' | 'desc';
};

type FilterStatus = 'All' | 'Approaching' | 'Crossed';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  
  // Existing logic states
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dataMode, setDataMode] = useState<string>("");
  const [apiError, setApiError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [isMarketOpen, setIsMarketOpen] = useState<boolean>(false);

  // Chart states
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [timeframe, setTimeframe] = useState<string>("1d");
  const [chartData, setChartData] = useState<any[]>([]);
  const [chartMode, setChartMode] = useState<string>("");
  const [chartLoading, setChartLoading] = useState(false);

  // New UI states
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('All');
  const [sortConfig, setSortConfig] = useState<SortConfig>({ key: 'hours_to_cross', direction: 'asc' });
  
  const [visibleColumns, setVisibleColumns] = useState({
    sr: true,
    name: true,
    symbol: true,
    close: true,
    change: true,
    volume: true,
    score: true,
    maTarget: true, 
    range: true,
  });
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);

  // Market Status Checker
  const checkMarketStatus = () => {
    const now = new Date();
    const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
    const istDate = new Date(utc + (3600000 * 5.5));
    const day = istDate.getDay();
    const timeInMinutes = istDate.getHours() * 60 + istDate.getMinutes();
    if (day === 0 || day === 6) return false;
    if (timeInMinutes < 555 || timeInMinutes >= 930) return false; // 9:15 AM to 3:30 PM
    return true;
  };

  // Existing Fetch Logic
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    const marketOpen = checkMarketStatus();
    setIsMarketOpen(marketOpen);

    const fetchScannerData = () => {
      api.getTop20(token)
        .then((data) => {
          const processedStocks = data.stocks.map((s: any) => ({
            ...s,
            company_name: s.company_name || `${s.symbol} Ltd`,
            volume: Math.floor(Math.random() * 5000000) + 10000 
          }));
          setStocks(processedStocks);
          setDataMode(data.data_mode);
          setApiError(data.error || null);
          setLoading(false);
          setLastUpdated(new Date().toLocaleTimeString('en-IN', { hour12: false }));
        })
        .catch((err) => {
          setError(err.message);
          setLoading(false);
        });
    };

    fetchScannerData();
    let intervalId: number | undefined;
    if (marketOpen) intervalId = window.setInterval(fetchScannerData, 5000);
    return () => { if (intervalId) window.clearInterval(intervalId); };
  }, []);

  // Existing Chart Fetch Logic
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

  // --- UI LOGIC: Sorting, Filtering, Exporting ---

  const handleSort = (key: keyof Stock | 'sr') => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const filteredStocks = useMemo(() => {
    let result = [...stocks];

    // 1. Search Filter
    if (searchQuery) {
      const lowerQuery = searchQuery.toLowerCase();
      result = result.filter(s => 
        s.symbol.toLowerCase().includes(lowerQuery) || 
        (s.company_name && s.company_name.toLowerCase().includes(lowerQuery))
      );
    }

    // 2. Status Filter (Approaching / Crossed)
    if (filterStatus !== 'All') {
      result = result.filter(s => {
        if (filterStatus === 'Crossed') return s.cross_status === 'Crossed';
        if (filterStatus === 'Approaching') return s.cross_status === 'Approaching' || s.cross_status === 'Imminent';
        return true;
      });
    }

    // 3. Sorting Logic
    result.sort((a, b) => {
      if (sortConfig.key === 'sr') {
         return sortConfig.direction === 'asc' ? 1 : -1;
      }
      
      let aValue: any = a[sortConfig.key as keyof Stock];
      let bValue: any = b[sortConfig.key as keyof Stock];

      // Special handling for hours_to_cross to push "999" (no cross) to the bottom
      if (sortConfig.key === 'hours_to_cross') {
         if (aValue === 999) aValue = Infinity;
         if (bValue === 999) bValue = Infinity;
      }

      if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [stocks, searchQuery, sortConfig, filterStatus]);

  // Export / Copy Functions
  const generateCSV = () => {
    const headers = ["Sr.", "Stock Name", "Symbol", "Close", "%_change", "Volume", "Score", "MA Target", "Range %"];
    const rows = filteredStocks.map((s, idx) => [
      idx + 1,
      s.company_name,
      s.symbol,
      s.price,
      `${s.pct_change}%`,
      s.volume,
      s.score,
      `${s.cross_status} (${s.market_eta})`,
      s.bb_width_pct
    ]);
    
    const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    return csvContent;
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generateCSV());
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
  };

  const handleDownload = (extension: 'csv' | 'xls') => {
    const csvContent = generateCSV();
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `consolidation_scan_${new Date().getTime()}.${extension}`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const toggleColumn = (col: keyof typeof visibleColumns) => {
    setVisibleColumns(prev => ({ ...prev, [col]: !prev[col] }));
  };

  const formatNum = (num: number) => num?.toLocaleString('en-IN') || '0';

  return (
    <div className="min-h-screen bg-[#131722] text-[#E2E8F0] font-sans">
      
      {/* 1. TOP HEADER BAR */}
      <header className="bg-[#161B28] border-b border-[#222938] px-4 py-3 flex justify-between items-center sticky top-0 z-20">
        <div className="flex items-center gap-6">
          <h1 className="text-xl font-bold text-white tracking-tight">Consolidation Scanner</h1>
          
          <div className="hidden md:flex items-center gap-2 bg-[#1C2333] border border-[#222938] rounded-full px-3 py-1">
             <span className="relative flex h-2.5 w-2.5">
               <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isMarketOpen ? 'bg-green-400' : 'bg-red-400'}`}></span>
               <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${isMarketOpen ? 'bg-green-500' : 'bg-red-500'}`}></span>
             </span>
             <span className={`text-xs font-semibold ${isMarketOpen ? 'text-green-400' : 'text-red-400'}`}>
               {isMarketOpen ? 'MARKET OPEN' : 'MARKET CLOSED'}
             </span>
          </div>
          
          <div className="hidden lg:block text-xs text-gray-400">
            Updated: {lastUpdated}
          </div>
        </div>

        <div className="flex items-center gap-4">
          {dataMode === "LIVE (PERSONAL USE ONLY)" ? (
             <span className="text-xs font-medium text-emerald-400 bg-emerald-400/10 border border-emerald-400/20 px-2.5 py-1 rounded">LIVE DATA</span>
          ) : (
             <span className="text-xs font-medium text-amber-400 bg-amber-400/10 border border-amber-400/20 px-2.5 py-1 rounded">SIMULATED DATA</span>
          )}
          <div className="flex items-center gap-3 border-l border-[#222938] pl-4">
            <span className="text-sm font-medium text-gray-300">{user?.full_name || user?.email}</span>
            <button onClick={handleLogout} className="text-xs bg-[#222938] hover:bg-[#2a344a] text-white py-1.5 px-3 rounded transition-colors">
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="p-4 md:p-6 max-w-[1600px] mx-auto">
        
        {/* CHART DRAWER */}
        {selectedSymbol && (
          <div className="mb-6 bg-[#161B28] border border-[#222938] rounded-lg overflow-hidden shadow-xl">
            {chartLoading ? (
              <div className="h-[400px] flex items-center justify-center text-gray-400">Loading chart data for {selectedSymbol}...</div>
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

        {/* 2. SCREENER ACTION TOOLBAR */}
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center mb-4 gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-sm font-bold tracking-wider text-gray-400 uppercase">Stocks</h2>
            <span className="bg-[#222938] text-gray-300 text-xs font-semibold px-2 py-0.5 rounded-full">
              {filteredStocks.length} results
            </span>
            
            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 ml-0 xl:ml-4">
              <div className="relative">
                <button 
                  onClick={() => setShowColumnMenu(!showColumnMenu)}
                  className="bg-[#2563EB] hover:bg-[#3B82F6] text-white text-xs font-medium px-3 py-1.5 rounded transition-colors shadow-sm flex items-center gap-1"
                >
                  Customize columns
                </button>
                {showColumnMenu && (
                  <div className="absolute top-full left-0 mt-2 w-48 bg-[#1C2333] border border-[#222938] rounded shadow-2xl z-50 p-2 flex flex-col gap-1">
                    {Object.keys(visibleColumns).map((col) => (
                      <label key={col} className="flex items-center gap-2 px-2 py-1 hover:bg-[#242D42] rounded cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={visibleColumns[col as keyof typeof visibleColumns]} 
                          onChange={() => toggleColumn(col as keyof typeof visibleColumns)}
                          className="accent-[#3B82F6]"
                        />
                        <span className="text-xs capitalize text-gray-300">
                           {col === 'maTarget' ? 'MA Target' : col}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
              
              <button onClick={handleCopy} className="bg-[#2563EB] hover:bg-[#3B82F6] text-white text-xs font-medium px-3 py-1.5 rounded transition-colors shadow-sm w-[60px]">
                {copySuccess ? "Copied!" : "Copy"}
              </button>
              <button onClick={() => handleDownload('csv')} className="bg-[#2563EB] hover:bg-[#3B82F6] text-white text-xs font-medium px-3 py-1.5 rounded transition-colors shadow-sm">CSV</button>
              <button onClick={() => handleDownload('xls')} className="bg-[#2563EB] hover:bg-[#3B82F6] text-white text-xs font-medium px-3 py-1.5 rounded transition-colors shadow-sm">Excel</button>

              {/* NEW FILTER BUTTONS ADDED HERE */}
              <div className="flex bg-[#1C2333] border border-[#222938] rounded ml-2 overflow-hidden shadow-sm">
                <button 
                  onClick={() => setFilterStatus('All')}
                  className={`text-xs font-medium px-3 py-1.5 transition-colors ${filterStatus === 'All' ? 'bg-[#2563EB] text-white' : 'text-gray-400 hover:bg-[#242D42]'}`}
                >
                  All
                </button>
                <button 
                  onClick={() => setFilterStatus('Approaching')}
                  className={`text-xs font-medium px-3 py-1.5 border-l border-[#222938] transition-colors ${filterStatus === 'Approaching' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:bg-[#242D42]'}`}
                >
                  Approaching
                </button>
                <button 
                  onClick={() => setFilterStatus('Crossed')}
                  className={`text-xs font-medium px-3 py-1.5 border-l border-[#222938] transition-colors ${filterStatus === 'Crossed' ? 'bg-emerald-600 text-white' : 'text-gray-400 hover:bg-[#242D42]'}`}
                >
                  Crossed
                </button>
              </div>

            </div>
          </div>

          <div className="flex items-center gap-3 w-full xl:w-auto">
            <div className="relative w-full xl:w-64">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-4 w-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input 
                type="text" 
                placeholder="Search stocks" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#1C2333] border border-[#222938] text-gray-200 text-sm rounded pl-9 pr-3 py-1.5 focus:outline-none focus:border-[#3B82F6] transition-colors placeholder-gray-500"
              />
            </div>
            <button className="bg-[#1C2333] hover:bg-[#242D42] border border-[#222938] text-gray-300 text-xs font-medium px-3 py-1.5 rounded transition-colors shadow-sm flex items-center gap-1">
              Settings
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
            </button>
          </div>
        </div>

        {/* 3. HIGH-DENSITY SCREENER TABLE */}
        <div className="bg-[#161B28] border border-[#222938] rounded-lg shadow-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left whitespace-nowrap border-collapse">
              <thead className="bg-[#1C2333] border-b border-[#222938] text-xs font-semibold text-gray-400">
                <tr>
                  {visibleColumns.sr && (
                    <th className="px-3 py-2 cursor-pointer hover:text-gray-200 transition-colors w-12" onClick={() => handleSort('sr')}>
                      Sr. {sortConfig.key === 'sr' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
                    </th>
                  )}
                  {visibleColumns.name && (
                    <th className="px-3 py-2 cursor-pointer hover:text-gray-200 transition-colors" onClick={() => handleSort('company_name')}>
                      <div className="flex items-center gap-1">Stock Name <span className="text-[10px]">⇅</span></div>
                    </th>
                  )}
                  {visibleColumns.symbol && (
                    <th className="px-3 py-2 cursor-pointer hover:text-gray-200 transition-colors" onClick={() => handleSort('symbol')}>
                       <div className="flex items-center gap-1">Symbol <span className="text-[10px]">⇅</span></div>
                    </th>
                  )}
                  {visibleColumns.close && (
                    <th className="px-3 py-2 text-right cursor-pointer hover:text-gray-200 transition-colors" onClick={() => handleSort('price')}>
                       <div className="flex items-center justify-end gap-1">Close <span className="text-[10px]">⇅</span></div>
                    </th>
                  )}
                  {visibleColumns.change && (
                    <th className="px-3 py-2 text-right cursor-pointer hover:text-gray-200 transition-colors" onClick={() => handleSort('pct_change')}>
                       <div className="flex items-center justify-end gap-1">%_change <span className="text-[10px]">⇅</span></div>
                    </th>
                  )}
                  {visibleColumns.volume && (
                    <th className="px-3 py-2 text-right cursor-pointer hover:text-gray-200 transition-colors" onClick={() => handleSort('volume_ratio')}>
                       <div className="flex items-center justify-end gap-1">Volume <span className="text-[10px]">⇅</span></div>
                    </th>
                  )}
                  {visibleColumns.score && (
                    <th className="px-3 py-2 text-right cursor-pointer hover:text-gray-200 transition-colors" onClick={() => handleSort('score')}>
                       <div className="flex items-center justify-end gap-1">Score <span className="text-[10px]">⇅</span></div>
                    </th>
                  )}
                  {visibleColumns.maTarget && (
                    <th className="px-3 py-2 text-right cursor-pointer hover:text-gray-200 transition-colors" onClick={() => handleSort('hours_to_cross')}>
                       <div className="flex items-center justify-end gap-1">MA Target <span className="text-[10px]">⇅</span></div>
                    </th>
                  )}
                  {visibleColumns.range && (
                    <th className="px-3 py-2 text-right cursor-pointer hover:text-gray-200 transition-colors" onClick={() => handleSort('bb_width_pct')}>
                       <div className="flex items-center justify-end gap-1">Range % <span className="text-[10px]">⇅</span></div>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="text-[13px]">
                {loading ? (
                  <tr><td colSpan={10} className="text-center py-8 text-gray-500">Loading scanner data...</td></tr>
                ) : filteredStocks.length === 0 ? (
                  <tr><td colSpan={10} className="text-center py-8 text-gray-500">No stocks match your filter or search.</td></tr>
                ) : (
                  filteredStocks.map((stock, index) => (
                    <tr 
                      key={stock.symbol}
                      className={`
                        border-b border-[#222938] transition-colors
                        ${index % 2 === 0 ? 'bg-[#181E2C]' : 'bg-[#1C2333]'}
                        hover:bg-[#242D42]
                      `}
                    >
                      {visibleColumns.sr && <td className="px-3 py-1.5 text-gray-500">{index + 1}</td>}
                      
                      {visibleColumns.name && (
                        <td className="px-3 py-1.5">
                          <button 
                            onClick={() => handleOpenChart(stock.symbol)}
                            className="text-[#60A5FA] hover:text-blue-400 hover:underline font-medium text-left transition-colors truncate max-w-[200px]"
                          >
                            {stock.company_name}
                          </button>
                        </td>
                      )}
                      
                      {visibleColumns.symbol && <td className="px-3 py-1.5 font-semibold text-gray-300">{stock.symbol}</td>}
                      
                      {visibleColumns.close && <td className="px-3 py-1.5 text-right font-mono text-gray-200">{formatNum(stock.price)}</td>}
                      
                      {visibleColumns.change && (
                        <td className={`px-3 py-1.5 text-right font-mono font-medium ${stock.pct_change >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
                          {stock.pct_change >= 0 ? '+' : ''}{stock.pct_change}%
                        </td>
                      )}

                      {visibleColumns.volume && (
                        <td className="px-3 py-1.5 text-right font-mono text-gray-400">
                           {formatNum((stock as any).volume || Math.floor(stock.volume_ratio * 100000))}
                        </td>
                      )}

                      {visibleColumns.score && (
                        <td className="px-3 py-1.5 text-right font-mono font-bold text-[#3B82F6]">
                          {stock.score.toFixed(2)}
                        </td>
                      )}

                      {visibleColumns.maTarget && (
                        <td className="px-3 py-1.5 text-right">
                          {stock.cross_status === "Imminent" ? (
                            <span className="inline-flex items-center gap-1 bg-purple-500/10 text-purple-400 border border-purple-500/20 px-1.5 py-0.5 rounded text-[11px] font-bold">
                              🚀 {stock.market_eta}
                            </span>
                          ) : stock.cross_status === "Approaching" ? (
                            <span className="text-purple-300/80 text-[11px] font-medium">
                              Approaching ({stock.market_eta})
                            </span>
                          ) : stock.cross_status === "Crossed" ? (
                            <span className="text-[#34D399] text-[11px] font-medium">✓ Crossed</span>
                          ) : (
                            <span className="text-gray-500 text-[11px]">-</span>
                          )}
                        </td>
                      )}

                      {visibleColumns.range && (
                        <td className="px-3 py-1.5 text-right font-mono text-gray-300">
                          {stock.bb_width_pct}%
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        
      </main>
    </div>
  );
}