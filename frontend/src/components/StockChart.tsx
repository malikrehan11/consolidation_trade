import { useEffect, useRef, useState } from "react";
import { createChart, ColorType, CrosshairMode, LineStyle } from "lightweight-charts";

// Fix 1: Changed time to 'any' to bypass strict library typing
interface CandleData {
  time: any; 
  open: number;
  high: number;
  low: number;
  close: number;
}

interface ChartProps {
  data: CandleData[];
  symbol: string;
  timeframe: string;
  mode?: string;
  onTimeframeChange: (tf: string) => void;
}

export default function StockChart({ data, symbol, timeframe, mode, onTimeframeChange }: ChartProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const [aiSignal, setAiSignal] = useState<string>("Analyzing moving averages...");
  const [crossType, setCrossType] = useState<"bullish" | "bearish" | "none">("none");

  useEffect(() => {
    if (!chartContainerRef.current) return;

    if (data.length === 0) {
      setAiSignal("No historical data available for this timeframe or stock.");
      setCrossType("none");
      return; 
    }

    const fastMA: any[] = [];
    const slowMA: any[] = [];

    for (let i = 0; i < data.length; i++) {
      if (i >= 8) {
        let sum = 0;
        for (let j = 0; j < 9; j++) sum += data[i - j].close;
        fastMA.push({ time: data[i].time, value: sum / 9 });
      }
      if (i >= 20) {
        let sum = 0;
        for (let j = 0; j < 21; j++) sum += data[i - j].close;
        slowMA.push({ time: data[i].time, value: sum / 21 });
      }
    }

    let signalText = "No intersection predicted in the near future.";
    let cType: "bullish" | "bearish" | "none" = "none";
    const projectedFast: any[] = [];
    const projectedSlow: any[] = [];

    if (fastMA.length > 5 && slowMA.length > 5) {
      const lastFast = fastMA[fastMA.length - 1];
      const lastSlow = slowMA[slowMA.length - 1];
      const prevFast = fastMA[fastMA.length - 2];
      const prevSlow = slowMA[slowMA.length - 2];

      const fastSlope = lastFast.value - prevFast.value;
      const slowSlope = lastSlow.value - prevSlow.value;
      const diff = lastFast.value - lastSlow.value;
      const slopeDiff = fastSlope - slowSlope;

      if (slopeDiff !== 0) {
        const candlesToCross = -diff / slopeDiff;
        
        let timeStep = 86400;
        if (timeframe === "5m") timeStep = 300;
        if (timeframe === "10m") timeStep = 600;
        if (timeframe === "15m") timeStep = 900;
        if (timeframe === "30m") timeStep = 1800;

        if (candlesToCross > 0 && candlesToCross < 30) {
          const crossTime = new Date(((lastFast.time as number) + (candlesToCross * timeStep)) * 1000);
          signalText = `🔮 AI PREDICTION: Lines will intersect in ~${Math.round(candlesToCross)} candles (approx ${crossTime.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}).`;
          
          for (let i = 1; i <= Math.ceil(candlesToCross) + 2; i++) {
            const futureTime = (lastFast.time as number) + (i * timeStep);
            projectedFast.push({ time: futureTime, value: lastFast.value + (fastSlope * i) });
            projectedSlow.push({ time: futureTime, value: lastSlow.value + (slowSlope * i) });
          }
          cType = fastSlope > slowSlope ? "bullish" : "bearish";
        } else {
          cType = lastFast.value > lastSlow.value ? "bullish" : "bearish";
          signalText = `AI Analysis: 9-MA is ${lastFast.value > lastSlow.value ? "above" : "below"} 21-MA. No cross predicted soon.`;
        }
      }
    }

    setAiSignal(signalText);
    setCrossType(cType);

    const chart = createChart(chartContainerRef.current, {
      layout: { background: { type: ColorType.Solid, color: "#000000" }, textColor: "#71717a" },
      grid: { vertLines: { color: "#1f1f1f" }, horzLines: { color: "#1f1f1f" } },
      crosshair: { mode: CrosshairMode.Normal },
      timeScale: { borderColor: "#1f1f1f", timeVisible: timeframe !== "1d" },
      rightPriceScale: { borderColor: "#1f1f1f" },
      width: chartContainerRef.current.clientWidth,
      height: 400,
    });

    const candleSeries = chart.addCandlestickSeries({
      upColor: "#22c55e", downColor: "#ef4444", borderVisible: false, wickUpColor: "#22c55e", wickDownColor: "#ef4444",
    });
    candleSeries.setData(data as any); // Fix 2: Cast to any to satisfy TypeScript

    const fastSeries = chart.addLineSeries({ color: "#3b82f6", lineWidth: 2, title: "9-MA" });
    fastSeries.setData(fastMA as any);

    const slowSeries = chart.addLineSeries({ color: "#f59e0b", lineWidth: 2, title: "21-MA" });
    slowSeries.setData(slowMA as any);

    if (projectedFast.length > 0) {
      const projFastSeries = chart.addLineSeries({ color: "#3b82f6", lineWidth: 1, lineStyle: LineStyle.Dashed });
      projFastSeries.setData(projectedFast as any);

      const projSlowSeries = chart.addLineSeries({ color: "#f59e0b", lineWidth: 1, lineStyle: LineStyle.Dashed });
      projSlowSeries.setData(projectedSlow as any);
    }

    chart.timeScale().fitContent();
    const handleResize = () => chart.applyOptions({ width: chartContainerRef.current?.clientWidth });
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chart.remove();
    };
  }, [data, timeframe]);

  return (
    <div className="w-full bg-black border border-border rounded-lg mt-6 p-4 shadow-2xl relative">
      <div className="flex justify-between items-center mb-4">
        <div className="flex items-center gap-4">
          <h3 className="text-xl font-bold text-white">{symbol}</h3>
          <select 
            value={timeframe} 
            onChange={(e) => onTimeframeChange(e.target.value)}
            className="bg-black border border-border text-white text-sm rounded px-2 py-1 outline-none"
          >
            <option value="1d">1 Day</option>
            <option value="5m">5 Min</option>
            <option value="10m">10 Min</option>
            <option value="15m">15 Min</option>
            <option value="30m">30 Min</option>
          </select>
        </div>
        <div className="flex gap-4 text-xs">
          <span className="text-blue-500 font-medium">— 9-MA</span>
          <span className="text-amber-500 font-medium">— 21-MA</span>
        </div>
      </div>

      {mode === "SIMULATED" && (
        <div className="mb-2 text-xs text-yellow-500 bg-yellow-500/10 px-3 py-1 rounded inline-block border border-yellow-500/20">
          ⚠️ Upstox doesn't provide history for this stock. Showing Simulated Chart.
        </div>
      )}
      
      <div ref={chartContainerRef} className="w-full" />

      <div className={`mt-4 p-4 rounded-lg border text-sm flex items-start gap-3
        ${crossType === 'bullish' ? 'bg-green-500/10 border-green-500/30 text-green-400' : 
          crossType === 'bearish' ? 'bg-red-500/10 border-red-500/30 text-red-400' : 
          'bg-gray-500/10 border-gray-500/30 text-gray-400'}`}
      >
        <div className="mt-0.5">🤖</div>
        <div>
          <strong className="block text-white mb-1">Web AI Predictive Analysis</strong>
          {aiSignal}
        </div>
      </div>
    </div>
  );
}