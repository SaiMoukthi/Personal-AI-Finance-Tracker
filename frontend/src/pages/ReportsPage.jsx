import { useEffect, useMemo, useState } from "react";
import api, { fmtINR, CATEGORY_COLORS } from "@/lib/api";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { DownloadSimple } from "@phosphor-icons/react";

export default function ReportsPage() {
  const [txs, setTxs] = useState([]);
  const [year, setYear] = useState(new Date().getFullYear());

  useEffect(() => {
    api.get("/transactions").then((r) => setTxs(r.data));
  }, []);

  const yearlyData = useMemo(() => {
    const monthly = Array.from({ length: 12 }, (_, i) => ({
      month: new Date(year, i, 1).toLocaleString("en", { month: "short" }),
      income: 0, expense: 0,
    }));
    txs.forEach((t) => {
      if (!t.date) return;
      const d = new Date(t.date);
      if (d.getFullYear() !== year) return;
      monthly[d.getMonth()][t.type] += t.amount;
    });
    return monthly.map((m) => ({ ...m, savings: m.income - m.expense }));
  }, [txs, year]);

  const totals = useMemo(() => {
    return yearlyData.reduce((a, m) => ({
      income: a.income + m.income,
      expense: a.expense + m.expense,
      savings: a.savings + m.savings,
    }), { income: 0, expense: 0, savings: 0 });
  }, [yearlyData]);

  const categoryTotals = useMemo(() => {
    const m = {};
    txs.forEach((t) => {
      if (!t.date || new Date(t.date).getFullYear() !== year) return;
      if (t.type !== "expense") return;
      m[t.category] = (m[t.category] || 0) + t.amount;
    });
    return Object.entries(m).map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount);
  }, [txs, year]);

  const downloadCsv = () => {
    const rows = [["Date", "Type", "Category", "Description", "Amount"]];
    txs.forEach((t) => rows.push([t.date, t.type, t.category, t.description, t.amount]));
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `transactions-${year}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const years = Array.from(new Set(txs.map((t) => t.date && new Date(t.date).getFullYear()).filter(Boolean)));
  if (!years.includes(new Date().getFullYear())) years.push(new Date().getFullYear());
  years.sort((a, b) => b - a);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold text-slate-900">Reports</h1>
          <p className="text-slate-500 mt-1">Yearly & category-wise summaries.</p>
        </div>
        <div className="flex gap-2">
          <select
            data-testid="select-year"
            value={year}
            onChange={(e) => setYear(parseInt(e.target.value))}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
          >
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <button
            onClick={downloadCsv}
            data-testid="btn-download-csv"
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50"
          >
            <DownloadSimple size={16} /> Export CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">Yearly Income</p>
          <p className="font-heading text-2xl font-bold text-emerald-600 mt-2">{fmtINR(totals.income)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">Yearly Expense</p>
          <p className="font-heading text-2xl font-bold text-rose-600 mt-2">{fmtINR(totals.expense)}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">Yearly Savings</p>
          <p className="font-heading text-2xl font-bold text-[#5F259F] mt-2">{fmtINR(totals.savings)}</p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="font-heading text-lg font-bold text-slate-900 mb-4">Monthly Trend — {year}</h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={yearlyData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
            <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#64748B" }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 12, fill: "#64748B" }} tickLine={false} axisLine={false}
              tickFormatter={(v) => `₹${(v/1000).toFixed(0)}k`} />
            <Tooltip formatter={(v) => fmtINR(v)}
              contentStyle={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, fontSize: 12 }} />
            <Line type="monotone" dataKey="income" stroke="#22C55E" strokeWidth={2.5} dot={{ r: 3 }} />
            <Line type="monotone" dataKey="expense" stroke="#5F259F" strokeWidth={2.5} dot={{ r: 3 }} />
            <Line type="monotone" dataKey="savings" stroke="#F97316" strokeWidth={2.5} dot={{ r: 3 }} strokeDasharray="4 4" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="font-heading text-lg font-bold text-slate-900 mb-4">Category breakdown — {year}</h3>
        {categoryTotals.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">No expense data for this year.</p>
        ) : (
          <div className="space-y-3">
            {categoryTotals.map((c) => {
              const pct = (c.amount / totals.expense) * 100;
              return (
                <div key={c.category} data-testid={`report-cat-${c.category}`}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="font-medium text-slate-700">{c.category}</span>
                    <span className="text-slate-900 font-semibold">{fmtINR(c.amount)} <span className="text-slate-400 text-xs">({pct.toFixed(1)}%)</span></span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: CATEGORY_COLORS[c.category] || "#5F259F" }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
