import { useEffect, useState } from "react";
import api, { fmtINR } from "@/lib/api";
import { Plus, Trash, Target, PiggyBank } from "@phosphor-icons/react";
import { toast } from "sonner";

export default function GoalsPage() {
  const [goals, setGoals] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: "", target_amount: "", saved_amount: 0, deadline: "" });

  const load = () => api.get("/goals").then((r) => setGoals(r.data));
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      await api.post("/goals", {
        name: form.name,
        target_amount: parseFloat(form.target_amount),
        saved_amount: parseFloat(form.saved_amount || 0),
        deadline: form.deadline || null,
      });
      toast.success("Goal created");
      setShowAdd(false);
      setForm({ name: "", target_amount: "", saved_amount: 0, deadline: "" });
      load();
    } catch { toast.error("Failed"); }
  };

  const updateSaved = async (id, val) => {
    await api.put(`/goals/${id}`, { saved_amount: parseFloat(val) });
    load();
  };

  const del = async (id) => {
    await api.delete(`/goals/${id}`);
    toast.success("Deleted");
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="font-heading text-3xl font-bold text-slate-900">Savings Goals</h1>
          <p className="text-slate-500 mt-1">Dream, target, save. Watch your progress grow.</p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          data-testid="btn-open-add-goal"
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#5F259F] text-white text-sm font-semibold hover:bg-purple-800 transition-colors"
        >
          <Plus size={16} weight="bold" /> New Goal
        </button>
      </div>

      {goals.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Target size={48} className="mx-auto text-slate-300 mb-3" />
          <p className="text-slate-500">No goals yet. What are you saving for?</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {goals.map((g) => {
            const pct = Math.min(100, (g.saved_amount / g.target_amount) * 100);
            return (
              <div key={g.id} data-testid={`goal-${g.id}`} className="bg-white border border-slate-200 rounded-xl p-6 card-hover">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center">
                      <PiggyBank size={22} weight="fill" className="text-orange-600" />
                    </div>
                    <div>
                      <h3 className="font-heading font-bold text-lg text-slate-900">{g.name}</h3>
                      {g.deadline && <p className="text-xs text-slate-500">by {g.deadline}</p>}
                    </div>
                  </div>
                  <button onClick={() => del(g.id)} data-testid={`btn-del-goal-${g.id}`} className="text-slate-400 hover:text-red-600">
                    <Trash size={16} />
                  </button>
                </div>

                <div className="flex items-baseline justify-between mb-2">
                  <span className="font-heading text-2xl font-bold text-slate-900">{fmtINR(g.saved_amount)}</span>
                  <span className="text-sm text-slate-500">of {fmtINR(g.target_amount)}</span>
                </div>
                <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-purple-500 to-orange-500 transition-[width]" style={{ width: `${pct}%` }} />
                </div>
                <p className="text-xs text-slate-600 mt-2 font-medium">{pct.toFixed(0)}% complete</p>

                <div className="mt-4 flex gap-2">
                  <input
                    type="number"
                    placeholder="Add amount"
                    data-testid={`input-add-savings-${g.id}`}
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-200 focus:border-[#5F259F] focus:ring-2 focus:ring-purple-200 outline-none text-sm"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && e.target.value) {
                        updateSaved(g.id, g.saved_amount + parseFloat(e.target.value));
                        e.target.value = "";
                      }
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={() => setShowAdd(false)}>
          <div className="bg-white rounded-xl w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-heading text-xl font-bold text-slate-900 mb-4">New Savings Goal</h3>
            <form onSubmit={save} className="space-y-3">
              <div>
                <label className="text-xs uppercase tracking-wider font-semibold text-slate-500">Name</label>
                <input required data-testid="input-goal-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 focus:border-[#5F259F] focus:ring-2 focus:ring-purple-200 outline-none"
                  placeholder="Trip to Japan"
                />
              </div>
              <div>
                <label className="text-xs uppercase tracking-wider font-semibold text-slate-500">Target amount (₹)</label>
                <input type="number" required min="1" data-testid="input-goal-target" value={form.target_amount} onChange={(e) => setForm({ ...form, target_amount: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 focus:border-[#5F259F] focus:ring-2 focus:ring-purple-200 outline-none"
                  placeholder="200000"
                />
              </div>
              <div>
                <label className="text-xs uppercase tracking-wider font-semibold text-slate-500">Deadline (optional)</label>
                <input type="date" data-testid="input-goal-deadline" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 focus:border-[#5F259F] focus:ring-2 focus:ring-purple-200 outline-none"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="flex-1 py-2.5 rounded-lg border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50">Cancel</button>
                <button type="submit" data-testid="btn-save-goal" className="flex-1 py-2.5 rounded-lg bg-[#5F259F] text-white font-semibold hover:bg-purple-800">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
