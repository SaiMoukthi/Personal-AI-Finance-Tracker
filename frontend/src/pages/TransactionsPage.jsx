import { useEffect, useMemo, useRef, useState } from "react";
import api, { fmtINR, CATEGORIES, CATEGORY_COLORS } from "@/lib/api";
import { Plus, Trash, PencilSimple, UploadSimple, TrendUp, TrendDown, ArrowsLeftRight } from "@phosphor-icons/react";
import { toast } from "sonner";

const emptyForm = { type: "expense", amount: "", category: "auto", description: "", date: new Date().toISOString().slice(0, 10) };

export default function TransactionsPage() {
  const [txs, setTxs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [preview, setPreview] = useState(null);
  const fileRef = useRef(null);

  const load = () => api.get("/transactions").then((r) => setTxs(r.data)).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    if (filterType === "all") return txs;
    return txs.filter((t) => t.type === filterType);
  }, [txs, filterType]);

  const openAdd = () => { setEditing(null); setForm(emptyForm); setShowForm(true); };
  const openEdit = (t) => {
    setEditing(t);
    setForm({ type: t.type, amount: t.amount, category: t.category, description: t.description, date: t.date?.slice(0, 10) });
    setShowForm(true);
  };

  const save = async (e) => {
    e.preventDefault();
    const payload = {
      type: form.type,
      amount: parseFloat(form.amount),
      category: form.category === "auto" ? null : form.category,
      description: form.description,
      date: new Date(form.date).toISOString(),
    };
    try {
      if (editing) {
        await api.put(`/transactions/${editing.id}`, payload);
        toast.success("Transaction updated");
      } else {
        await api.post("/transactions", payload);
        toast.success("Transaction added");
      }
      setShowForm(false);
      load();
    } catch {
      toast.error("Failed to save transaction");
    }
  };

  const del = async (id) => {
    await api.delete(`/transactions/${id}`);
    toast.success("Deleted");
    load();
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    try {
      const r = await api.post("/transactions/upload-csv", fd, { headers: { "Content-Type": "multipart/form-data" } });
      setPreview(r.data.preview || []);
      toast.success(`Parsed ${r.data.count} rows — review and import below`);
    } catch {
      toast.error("Could not parse this CSV");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const confirmImport = async () => {
    if (!preview?.length) return;
    try {
      const r = await api.post("/transactions/bulk-import", preview);
      toast.success(`Imported ${r.data.inserted} transactions`);
      setPreview(null);
      load();
    } catch {
      toast.error("Import failed");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold text-slate-900">Transactions</h1>
          <p className="text-slate-500 mt-1">Every rupee, accounted for.</p>
        </div>
        <div className="flex gap-2">
          <label className="flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 cursor-pointer">
            <UploadSimple size={16} /> Import CSV
            <input ref={fileRef} type="file" accept=".csv" onChange={handleFile} className="hidden" data-testid="input-csv-upload" />
          </label>
          <button
            onClick={openAdd}
            data-testid="btn-open-add-tx"
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#5F259F] text-white text-sm font-semibold hover:bg-purple-800 transition-colors"
          >
            <Plus size={16} weight="bold" /> Add Transaction
          </button>
        </div>
      </div>

      {preview && (
        <div className="bg-white border-2 border-purple-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-heading font-bold text-slate-900">Review CSV import ({preview.length} rows)</h3>
            <div className="flex gap-2">
              <button onClick={() => setPreview(null)} className="px-3 py-1.5 rounded-lg text-sm border border-slate-200 hover:bg-slate-50">Cancel</button>
              <button onClick={confirmImport} data-testid="btn-confirm-import" className="px-3 py-1.5 rounded-lg text-sm bg-[#5F259F] text-white font-semibold hover:bg-purple-800">
                Confirm import
              </button>
            </div>
          </div>
          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
            {preview.slice(0, 20).map((p, i) => (
              <div key={i} className="flex items-center justify-between py-2 text-sm">
                <span className="text-slate-600 truncate max-w-[40%]">{p.description || "—"}</span>
                <span className="text-slate-400 text-xs">{p.category}</span>
                <span className={p.type === "income" ? "text-emerald-600 font-semibold" : "text-rose-600 font-semibold"}>
                  {p.type === "income" ? "+" : "-"}{fmtINR(p.amount)}
                </span>
              </div>
            ))}
            {preview.length > 20 && <p className="text-xs text-slate-400 pt-2">+{preview.length - 20} more rows</p>}
          </div>
        </div>
      )}

      <div className="flex gap-2">
        {[
          { key: "all", label: "All" },
          { key: "income", label: "Income" },
          { key: "expense", label: "Expense" },
        ].map((f) => (
          <button
            key={f.key}
            onClick={() => setFilterType(f.key)}
            data-testid={`filter-${f.key}`}
            className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
              filterType === f.key ? "bg-[#5F259F] text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-400">Loading...</p>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <ArrowsLeftRight size={40} className="mx-auto text-slate-300 mb-2" />
            <p className="text-sm text-slate-500">No transactions found.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((t) => (
              <div key={t.id} data-testid={`tx-${t.id}`} className="flex items-center justify-between px-5 py-3 group">
                <div className="flex items-center gap-3 min-w-0">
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
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{t.description || t.category}</p>
                    <p className="text-xs text-slate-500">{t.category} · {t.date?.slice(0, 10)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className={`text-sm font-semibold ${t.type === "income" ? "text-emerald-600" : "text-rose-600"}`}>
                    {t.type === "income" ? "+" : "-"}{fmtINR(t.amount)}
                  </span>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => openEdit(t)} data-testid={`btn-edit-${t.id}`} className="text-slate-400 hover:text-[#5F259F] p-1">
                      <PencilSimple size={16} />
                    </button>
                    <button onClick={() => del(t.id)} data-testid={`btn-del-${t.id}`} className="text-slate-400 hover:text-red-600 p-1">
                      <Trash size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
          <div className="bg-white rounded-xl w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-heading text-xl font-bold text-slate-900 mb-4">
              {editing ? "Edit Transaction" : "New Transaction"}
            </h3>
            <form onSubmit={save} className="space-y-3">
              <div className="flex gap-2">
                {["expense", "income"].map((ty) => (
                  <button
                    key={ty}
                    type="button"
                    onClick={() => setForm({ ...form, type: ty, category: ty === "income" ? "Salary" : "auto" })}
                    className={`flex-1 py-2 rounded-lg text-sm font-semibold capitalize ${
                      form.type === ty ? "bg-[#5F259F] text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {ty}
                  </button>
                ))}
              </div>
              <div>
                <label className="text-xs uppercase tracking-wider font-semibold text-slate-500">Amount (₹)</label>
                <input
                  type="number" step="0.01" required min="0.01"
                  data-testid="input-tx-amount"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 focus:border-[#5F259F] focus:ring-2 focus:ring-purple-200 outline-none"
                  placeholder="500"
                />
              </div>
              <div>
                <label className="text-xs uppercase tracking-wider font-semibold text-slate-500">Category</label>
                <select
                  data-testid="select-tx-cat"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 focus:border-[#5F259F] focus:ring-2 focus:ring-purple-200 outline-none"
                >
                  {form.type === "expense" && <option value="auto">Let AI categorize</option>}
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs uppercase tracking-wider font-semibold text-slate-500">Description</label>
                <input
                  data-testid="input-tx-desc"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 focus:border-[#5F259F] focus:ring-2 focus:ring-purple-200 outline-none"
                  placeholder="Zomato dinner order"
                />
              </div>
              <div>
                <label className="text-xs uppercase tracking-wider font-semibold text-slate-500">Date</label>
                <input
                  type="date" required
                  data-testid="input-tx-date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 focus:border-[#5F259F] focus:ring-2 focus:ring-purple-200 outline-none"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 py-2.5 rounded-lg border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50">Cancel</button>
                <button type="submit" data-testid="btn-save-tx" className="flex-1 py-2.5 rounded-lg bg-[#5F259F] text-white font-semibold hover:bg-purple-800">
                  {editing ? "Save changes" : "Add transaction"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
