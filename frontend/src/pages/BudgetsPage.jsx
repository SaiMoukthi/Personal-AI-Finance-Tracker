import { useEffect, useState } from "react";
import api, { fmtINR, CATEGORIES, CATEGORY_COLORS } from "@/lib/api";
import { Plus, Trash, ChartPieSlice } from "@phosphor-icons/react";
import { toast } from "sonner";

export default function BudgetsPage() {
  const [budgets, setBudgets] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ category: "Food & Dining", monthly_limit: "" });

  const load = () => api.get("/budgets").then((r) => setBudgets(r.data));
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      await api.post("/budgets", { category: form.category, monthly_limit: parseFloat(form.monthly_limit) });
      toast.success("Budget saved");
      setShowAdd(false);
      setForm({ category: "Food & Dining", monthly_limit: "" });
      load();
    } catch { toast.error("Failed"); }
  };

  const del = async (id) => {
    await api.delete(`/budgets/${id}`);
    toast.success("Deleted");
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="font-heading text-3xl font-bold text-slate-900">Budgets</h1>
          <p className="text-slate-500 mt-1">Set monthly limits per category. Get alerts when you overspend.</p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          data-testid="btn-open-add-budget"
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#5F259F] text-white text-sm font-semibold hover:bg-purple-800 transition-colors"
        >
          <Plus size={16} weight="bold" /> Add Budget
        </button>
      </div>

      {budgets.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <ChartPieSlice size={48} className="mx-auto text-slate-300 mb-3" />
          <p className="text-slate-500">No budgets yet. Set your first monthly limit.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {budgets.map((b) => {
            const pct = Math.min(100, (b.spent / b.monthly_limit) * 100);
            const remaining = b.monthly_limit - b.spent;
            const barColor = pct >= 100 ? "#EF4444" : pct >= 80 ? "#F59E0B" : (CATEGORY_COLORS[b.category] || "#5F259F");
            return (
              <div key={b.id} data-testid={`budget-${b.id}`} className="bg-white border border-slate-200 rounded-xl p-5 card-hover">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="text-xs uppercase tracking-wider font-semibold text-slate-500">{b.category}</p>
                    <p className="font-heading text-xl font-bold text-slate-900 mt-1">{fmtINR(b.spent)}</p>
                    <p className="text-xs text-slate-500">of {fmtINR(b.monthly_limit)}</p>
                  </div>
                  <button onClick={() => del(b.id)} data-testid={`btn-del-budget-${b.id}`} className="text-slate-400 hover:text-red-600">
                    <Trash size={16} />
                  </button>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full rounded-full transition-[width]" style={{ width: `${pct}%`, background: barColor }} />
                </div>
                <p className={`text-xs mt-2 font-medium ${remaining < 0 ? "text-red-600" : "text-slate-500"}`}>
                  {remaining < 0 ? `Over by ${fmtINR(-remaining)}` : `${fmtINR(remaining)} left`}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={() => setShowAdd(false)}>
          <div className="bg-white rounded-xl w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-heading text-xl font-bold text-slate-900 mb-4">New Budget</h3>
            <form onSubmit={save} className="space-y-3">
              <div>
                <label className="text-xs uppercase tracking-wider font-semibold text-slate-500">Category</label>
                <select
                  data-testid="select-budget-cat"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 focus:border-[#5F259F] focus:ring-2 focus:ring-purple-200 outline-none"
                >
                  {CATEGORIES.filter((c) => c !== "Salary" && c !== "Investment").map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs uppercase tracking-wider font-semibold text-slate-500">Monthly limit (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  min="1"
                  data-testid="input-budget-limit"
                  value={form.monthly_limit}
                  onChange={(e) => setForm({ ...form, monthly_limit: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 focus:border-[#5F259F] focus:ring-2 focus:ring-purple-200 outline-none"
                  placeholder="10000"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="flex-1 py-2.5 rounded-lg border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50">Cancel</button>
                <button type="submit" data-testid="btn-save-budget" className="flex-1 py-2.5 rounded-lg bg-[#5F259F] text-white font-semibold hover:bg-purple-800">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
