import { Download, FileText, Printer } from 'lucide-react';
import type { DecisionReport } from '@shared/types';
import { useDecisionLabStore } from '@/stores/decisionLabStore';

export function DecisionReportsView() {
  const reports = useDecisionLabStore((s) => s.reports);

  const handleExportJson = (report: DecisionReport) => {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.id}-decision-report.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Architecture Decision Reports</h1>
          <p className="text-xs text-slate-500">
            Structured What-If comparison reports with assumptions, trade-offs, and JSON / PDF export.
          </p>
        </div>
        {reports.length > 0 && (
          <button
            type="button"
            onClick={handlePrintPdf}
            className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            Export / Print PDF
          </button>
        )}
      </div>

      {reports.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center">
          <FileText className="mx-auto h-8 w-8 text-slate-400" />
          <h3 className="mt-2 text-sm font-semibold text-slate-800">No Decision Reports Yet</h3>
          <p className="mt-1 text-xs text-slate-500">
            Run at least two variants in the <strong>Decision Lab</strong> and click <strong>Generate Decision Report</strong>.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {reports.map((rep) => (
            <div key={rep.id} className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">{rep.title}</h2>
                  <div className="text-[11px] text-slate-400">
                    Generated {new Date(rep.createdAt).toLocaleString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleExportJson(rep)}
                  className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export JSON
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
                <div>
                  <div className="font-semibold text-slate-700 mb-1">Changes Introduced</div>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                    {rep.changesIntroduced.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold text-slate-700 mb-1">Simulation Assumptions</div>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                    {rep.assumptions.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Metric</th>
                    <th className="py-2 pr-4 font-medium">{rep.originalArchitectureName}</th>
                    <th className="py-2 pr-4 font-medium">{rep.alternativeArchitectureName}</th>
                    <th className="py-2 font-medium">Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {rep.performanceComparison.map((row) => (
                    <tr key={row.metric}>
                      <td className="py-2 pr-4 font-sans text-slate-700">{row.metric}</td>
                      <td className="py-2 pr-4">{row.original}</td>
                      <td className="py-2 pr-4">{row.alternative}</td>
                      <td className="py-2">{row.delta}</td>
                    </tr>
                  ))}
                  <tr>
                    <td className="py-2 pr-4 font-sans text-slate-700">Monthly Cost (Est.)</td>
                    <td className="py-2 pr-4">${rep.costComparison.originalMonthlyUsd.toFixed(2)}</td>
                    <td className="py-2 pr-4">${rep.costComparison.alternativeMonthlyUsd.toFixed(2)}</td>
                    <td className="py-2">
                      {rep.costComparison.deltaMonthlyUsd >= 0 ? '+' : ''}
                      ${rep.costComparison.deltaMonthlyUsd.toFixed(2)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="rounded bg-slate-50 p-3 text-xs text-slate-700 space-y-1">
                <div>
                  <strong>Bottlenecks:</strong> {rep.bottlenecksIdentified.join(' | ')}
                </div>
                <div>
                  <strong>Summary:</strong> {rep.advisorSummary}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
