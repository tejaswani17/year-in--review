import { AlertCircle, ArrowRight, RefreshCw, Table as TableIcon } from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalysisResult, ParsedEntry } from '../shared/types.ts';

export function OverviewScreen({
  entries,
  analysis,
  isAnalyzing,
  analysisError,
  onRunAnalysis,
  onCancelAnalysis,
  onGoToInsights,
  onGoToUpload,
}: {
  entries: ParsedEntry[];
  analysis: AnalysisResult | null;
  isAnalyzing: boolean;
  analysisError: string | null;
  onRunAnalysis: () => void;
  onCancelAnalysis: () => void;
  onGoToInsights: () => void;
  onGoToUpload: () => void;
}) {
  const [showEnergyTable, setShowEnergyTable] = useState(false);
  const [showVolumeTable, setShowVolumeTable] = useState(false);

  if (entries.length === 0) {
    return (
      <div className="rounded-lg border border-[#E3E5E8] bg-white p-10 text-center">
        <h1 className="text-xl font-semibold text-[#1A1F2B]">No data uploaded yet</h1>
        <p className="mt-2 text-sm text-[#4A5260] max-w-md mx-auto">
          Upload your files or load the sample year to view your monthly timeline and key statistics.
        </p>
        <button
          type="button"
          onClick={onGoToUpload}
          className="mt-5 min-h-[44px] rounded-md bg-[#1F5F5B] px-5 py-2 text-sm font-medium text-white hover:bg-[#174A47] cursor-pointer"
        >
          Go to Upload
        </button>
      </div>
    );
  }

  if (isAnalyzing) {
    return (
      <div className="space-y-6" role="status" aria-live="polite">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-[#1A1F2B]">Building your overview</h1>
            <p className="mt-1 text-sm text-[#4A5260]">
              Reviewing {entries.length} entries across months and checking evidence strength.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancelAnalysis}
            className="min-h-[44px] rounded-md border border-[#E3E5E8] bg-white px-4 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] cursor-pointer"
          >
            Cancel
          </button>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 rounded-lg border border-[#E3E5E8] bg-white animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-lg border border-[#E3E5E8] bg-white animate-pulse" />
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="rounded-lg border border-[#E3E5E8] bg-white p-10 text-center space-y-4">
        <h1 className="text-xl font-semibold text-[#1A1F2B]">Ready to analyze your year</h1>
        <p className="text-sm text-[#4A5260] max-w-md mx-auto">
          You have {entries.length} dated entries loaded. Run the analysis to calculate monthly energy and load scores and generate evidence-backed insights.
        </p>
        {analysisError && (
          <p role="alert" className="mx-auto max-w-lg rounded-md border border-[#D9B8B8] bg-[#FAF0F0] p-3 text-sm text-[#6E1F1F]">
            {analysisError}
          </p>
        )}
        <button
          type="button"
          onClick={onRunAnalysis}
          className="min-h-[44px] rounded-md bg-[#1F5F5B] px-5 py-2 text-sm font-medium text-white hover:bg-[#174A47] cursor-pointer"
        >
          Run analysis
        </button>
      </div>
    );
  }

  const metrics = analysis.monthlyMetrics;
  const totalEntries = metrics.reduce((sum, m) => sum + m.entryCount, 0);
  const totalEvents = metrics.reduce((sum, m) => sum + m.eventCount, 0);
  const totalSpend = metrics.reduce((sum, m) => sum + m.spendTotal, 0);
  const busiest = [...metrics].sort((a, b) => b.load - a.load)[0];
  const quietest = [...metrics].sort((a, b) => a.load - b.load)[0];
  const peakEnergy = [...metrics].sort((a, b) => b.energy - a.energy)[0];
  const lowEnergy = [...metrics].sort((a, b) => a.energy - b.energy)[0];

  const energyChartSummary =
    peakEnergy && lowEnergy && busiest && quietest
      ? `Across ${metrics.length} months, estimated load peaked in ${busiest.label} (${busiest.load}/10) and was lightest in ${quietest.label} (${quietest.load}/10). Energy peaked in ${peakEnergy.label} (${peakEnergy.energy}/10) and dipped lowest in ${lowEnergy.label} (${lowEnergy.energy}/10).`
      : `Monthly energy and load estimates across ${metrics.length} months.`;

  const volumeChartSummary = `Recorded ${totalEntries} total entries (${totalEvents} calendar events) and $${totalSpend.toFixed(2)} in logged spend across ${metrics.length} months.`;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-[#4A5260]">
            {analysis.yearLabel} overview
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1A1F2B]">
            {analysis.headlineSummary}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRunAnalysis}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#E3E5E8] bg-white px-4 py-2 text-sm font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Re-run</span>
          </button>
          <button
            type="button"
            onClick={onGoToInsights}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#1F5F5B] px-5 py-2 text-sm font-medium text-white hover:bg-[#174A47] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>View insights</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>

      {analysisError && (
        <div
          role="alert"
          className="rounded-lg border border-[#D9B8B8] bg-[#FAF0F0] p-4 flex items-start gap-2.5 text-sm text-[#6E1F1F]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{analysisError}</span>
        </div>
      )}

      {analysis.distressNote && (
        <div
          role="note"
          className="rounded-lg border border-[#EAD2A1] bg-[#FFF4DC] p-4 text-sm text-[#1A1F2B]"
        >
          <p className="font-semibold text-[#8A5A00]">Care note</p>
          <p className="mt-1 reading-width">{analysis.distressNote}</p>
        </div>
      )}

      {/* Key Stats */}
      <section aria-label="Key annual metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-[#E3E5E8] bg-white p-5">
          <p className="text-xs font-medium text-[#4A5260]">Total records</p>
          <p className="mt-1 text-2xl font-semibold text-[#1A1F2B] tabular-nums">
            {totalEntries}
          </p>
          <p className="mt-1 text-xs text-[#4A5260] tabular-nums">
            {totalEvents} calendar events
          </p>
        </div>

        <div className="rounded-lg border border-[#E3E5E8] bg-white p-5">
          <p className="text-xs font-medium text-[#4A5260]">Logged spend</p>
          <p className="mt-1 text-2xl font-semibold text-[#1A1F2B] tabular-nums">
            {totalSpend > 0 ? `$${Math.round(totalSpend).toLocaleString()}` : 'Not tracked'}
          </p>
          <p className="mt-1 text-xs text-[#4A5260]">From numeric CSV/JSON rows</p>
        </div>

        <div className="rounded-lg border border-[#E3E5E8] bg-white p-5">
          <p className="text-xs font-medium text-[#4A5260]">Busiest month</p>
          <p className="mt-1 text-2xl font-semibold text-[#1A1F2B]">
            {busiest?.label ?? '—'}
          </p>
          <p className="mt-1 text-xs text-[#4A5260] tabular-nums">
            {busiest ? `Estimated load ${busiest.load}/10` : 'No data'}
          </p>
        </div>

        <div className="rounded-lg border border-[#E3E5E8] bg-white p-5">
          <p className="text-xs font-medium text-[#4A5260]">Quietest month</p>
          <p className="mt-1 text-2xl font-semibold text-[#1A1F2B]">
            {quietest?.label ?? '—'}
          </p>
          <p className="mt-1 text-xs text-[#4A5260] tabular-nums">
            {quietest ? `Estimated load ${quietest.load}/10` : 'No data'}
          </p>
        </div>
      </section>

      {/* Energy vs Load Chart */}
      <section
        aria-labelledby="energy-chart-heading"
        className="rounded-lg border border-[#E3E5E8] bg-white p-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <h2 id="energy-chart-heading" className="text-base font-semibold text-[#1A1F2B]">
              Monthly energy and load timeline
            </h2>
            <p className="mt-1 text-sm text-[#4A5260] reading-width">
              {energyChartSummary}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowEnergyTable((v) => !v)}
            aria-expanded={showEnergyTable}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#E3E5E8] bg-white px-3 py-1.5 text-xs font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <TableIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showEnergyTable ? 'Show chart' : 'View as table'}</span>
          </button>
        </div>

        {showEnergyTable ? (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E3E5E8] text-xs font-medium text-[#4A5260]">
                  <th className="py-2 pr-4">Month</th>
                  <th className="py-2 pr-4 text-right">Energy (1-10)</th>
                  <th className="py-2 pr-4 text-right">Load (1-10)</th>
                  <th className="py-2">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E5E8]">
                {metrics.map((m) => (
                  <tr key={m.month}>
                    <td className="py-2.5 pr-4 font-medium text-[#1A1F2B] whitespace-nowrap">
                      {m.label}
                    </td>
                    <td className="py-2.5 pr-4 text-right tabular-nums text-[#1F5F5B]">
                      {m.energy}
                    </td>
                    <td className="py-2.5 pr-4 text-right tabular-nums text-[#8A5A00]">
                      {m.load}
                    </td>
                    <td className="py-2.5 text-xs text-[#4A5260]">{m.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div
            className="mt-5 h-72 w-full"
            role="img"
            aria-label={`Line chart comparing monthly energy and load scores. ${energyChartSummary}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={metrics} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3E5E8" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#4A5260', fontSize: 12 }}
                  axisLine={{ stroke: '#E3E5E8' }}
                  tickLine={false}
                  tickFormatter={(v: string) => v.split(' ')[0]}
                />
                <YAxis
                  domain={[0, 10]}
                  ticks={[0, 2, 4, 6, 8, 10]}
                  tick={{ fill: '#4A5260', fontSize: 12 }}
                  axisLine={{ stroke: '#E3E5E8' }}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E3E5E8',
                    borderRadius: '6px',
                    fontSize: '13px',
                    color: '#1A1F2B',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '13px' }} />
                <Line
                  type="monotone"
                  dataKey="energy"
                  name="Energy score (1-10)"
                  stroke="#1F5F5B"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#1F5F5B' }}
                  activeDot={{ r: 6 }}
                />
                <Line
                  type="monotone"
                  dataKey="load"
                  name="Load score (1-10)"
                  stroke="#8A5A00"
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                  dot={{ r: 4, fill: '#8A5A00' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Activity Volume & Spend Chart */}
      <section
        aria-labelledby="volume-chart-heading"
        className="rounded-lg border border-[#E3E5E8] bg-white p-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <h2 id="volume-chart-heading" className="text-base font-semibold text-[#1A1F2B]">
              Monthly records and events
            </h2>
            <p className="mt-1 text-sm text-[#4A5260] reading-width">
              {volumeChartSummary}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowVolumeTable((v) => !v)}
            aria-expanded={showVolumeTable}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#E3E5E8] bg-white px-3 py-1.5 text-xs font-medium text-[#1A1F2B] hover:bg-[#EEF0F2] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <TableIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showVolumeTable ? 'Show chart' : 'View as table'}</span>
          </button>
        </div>

        {showVolumeTable ? (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E3E5E8] text-xs font-medium text-[#4A5260]">
                  <th className="py-2 pr-4">Month</th>
                  <th className="py-2 pr-4 text-right">Total entries</th>
                  <th className="py-2 pr-4 text-right">Events</th>
                  <th className="py-2 text-right">Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E5E8]">
                {metrics.map((m) => (
                  <tr key={m.month}>
                    <td className="py-2.5 pr-4 font-medium text-[#1A1F2B]">{m.label}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums">{m.entryCount}</td>
                    <td className="py-2.5 pr-4 text-right tabular-nums">{m.eventCount}</td>
                    <td className="py-2.5 text-right tabular-nums">
                      {m.spendTotal > 0 ? `$${m.spendTotal.toFixed(2)}` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div
            className="mt-5 h-64 w-full"
            role="img"
            aria-label={`Bar chart showing monthly record counts and calendar events. ${volumeChartSummary}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3E5E8" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#4A5260', fontSize: 12 }}
                  axisLine={{ stroke: '#E3E5E8' }}
                  tickLine={false}
                  tickFormatter={(v: string) => v.split(' ')[0]}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#4A5260', fontSize: 12 }}
                  axisLine={{ stroke: '#E3E5E8' }}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E3E5E8',
                    borderRadius: '6px',
                    fontSize: '13px',
                    color: '#1A1F2B',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '13px' }} />
                <Bar dataKey="entryCount" name="Total entries" fill="#1F5F5B" radius={[3, 3, 0, 0]} />
                <Bar dataKey="eventCount" name="Calendar events" fill="#9BB6B4" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}
