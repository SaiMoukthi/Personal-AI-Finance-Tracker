import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { fmtINR, CATEGORY_COLORS } from "@/lib/api";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend,
} from "recharts";
import { Wallet, TrendUp, TrendDown, PiggyBank, Sparkle, Receipt } from "@phosphor-icons/react";

function StatCard({ label, value, icon: Icon, iconBg, iconColor, sub }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 card-hover">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-slate-500 font-semibold">{label}</p>
          <p className="font-heading text-2xl font-bold text-slate-900 mt-1">{value}</p>
          {sub && <p className="text-xs text-slate-400 mt-1">{sub}</p>}
        </div>
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${iconBg}`}>
          <Icon size={20} weight="fill" className={iconColor} />
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [txs, setTxs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get("/stats/summary"),
      api.get("/transactions?limit=5"),
    ]).then(([s, t]) => {
      setSummary(s.data);
      setTxs(t.data);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="text-slate-400 text-sm">Loading your dashboard...</div>;
  }

  const pieData = (summary?.by_category || []).map((c) => ({
    name: c.category,
    value: c.amount,
    color: CATEGORY_COLORS[c.category] || "#64748B",
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-slate-500 mt-1">Snapshot of your money, right now.</p>
        </div>
        <Link
          to="/insights"
          data-testid="btn-ai-insights"
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#5F259F] text-white text-sm font-semibold hover:bg-purple-800 transition-colors"
        >
          <Sparkle size={16} weight="fill" /> AI Insights
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Net Balance"
          value={fmtINR(summary?.net_worth)}
          sub={`${summary?.transaction_count ?? 0} transactions`}
          icon={Wallet}
          iconBg="bg-purple-100"
          iconColor="text-[#5F259F]"
        />
        <StatCard
          label="This Month Income"
          value={fmtINR(summary?.month_income)}
          icon={TrendUp}
          iconBg="bg-emerald-100"
          iconColor="text-emerald-600"
        />
        <StatCard
          label="This Month Expense"
          value={fmtINR(summary?.month_expense)}
          icon={TrendDown}
          iconBg="bg-rose-100"
          iconColor="text-rose-600"
        />
        <StatCard
          label="Month Savings"
          value={fmtINR(summary?.month_savings)}
          icon={PiggyBank}
          iconBg="bg-orange-100"
          iconColor="text-orange-600"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-heading text-lg font-bold text-slate-900 mb-4">Income vs Expense</h3>
          {(summary?.monthly_series || []).length === 0 ? (
            <p className="text-sm text-slate-500 py-10 text-center">Add transactions to see this chart.</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={summary.monthly_series}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#64748B" }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 12, fill: "#64748B" }} tickLine={false} axisLine={false}
                  tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v) => fmtINR(v)}
                  contentStyle={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="income" fill="#22C55E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" fill="#5F259F" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-heading text-lg font-bold text-slate-900 mb-4">Spend by Category</h3>
          {pieData.length === 0 ? (
            <p className="text-sm text-slate-500 py-10 text-center">No expenses recorded yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>
                  {pieData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => fmtINR(v)} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-heading text-lg font-bold text-slate-900">Recent transactions</h3>
          <Link to="/transactions" className="text-sm text-[#5F259F] font-semibold hover:underline">View all</Link>
        </div>
        {txs.length === 0 ? (
          <div className="text-center py-10">
            <Receipt size={40} className="mx-auto text-slate-300 mb-2" />
            <p className="text-sm text-slate-500">No transactions yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {txs.map((t) => (
              <div key={t.id} className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                    style={{ background: `${CATEGORY_COLORS[t.category] || "#64748B"}1A` }}
                  >
                    {t.type === "income" ? (
                      <TrendUp size={18} weight="bold" style={{ color: CATEGORY_COLORS[t.category] || "#22C55E" }} />
                    ) : (
                      <TrendDown size={18} weight="bold" style={{ color: CATEGORY_COLORS[t.category] || "#5F259F" }} />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{t.description || t.category}</p>
                    <p className="text-xs text-slate-500">{t.category} · {t.date?.slice(0, 10)}</p>
                  </div>
                </div>
                <span className={`text-sm font-semibold ${t.type === "income" ? "text-emerald-600" : "text-rose-600"}`}>
                  {t.type === "income" ? "+" : "-"}{fmtINR(t.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
