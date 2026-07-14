import { NavLink } from "react-router-dom";
import { House, ArrowsLeftRight, ChartPieSlice, Target, Sparkle, FileText, SignOut, Wallet } from "@phosphor-icons/react";
import { useAuth } from "@/lib/auth";
const items = [
  { to: "/", label: "Dashboard", icon: House, tid: "nav-dashboard" },
  { to: "/transactions", label: "Transactions", icon: ArrowsLeftRight, tid: "nav-transactions" },
  { to: "/budgets", label: "Budgets", icon: ChartPieSlice, tid: "nav-budgets" },
  { to: "/goals", label: "Goals", icon: Target, tid: "nav-goals" },
  { to: "/insights", label: "AI Insights", icon: Sparkle, tid: "nav-insights" },
  { to: "/reports", label: "Reports", icon: FileText, tid: "nav-reports" },
];
export default function Sidebar() {
  const { user, logout } = useAuth();
  return (
    <aside className="w-64 bg-white border-r border-slate-200 h-screen sticky top-0 flex flex-col shrink-0">
      <div className="px-6 py-6 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg bg-[#5F259F] flex items-center justify-center">
            <Wallet size={20} color="#fff" weight="fill" />
          </div>
          <div>
            <h1 className="font-heading font-bold text-lg text-slate-900 leading-tight">PaisaAI</h1>
            <p className="text-[10px] uppercase tracking-wider text-slate-500">Finance Tracker</p>
          </div>
        </div>
      </div>
      <nav className="flex-1 py-4 px-3 space-y-1">
        {items.map((it) => (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.to === "/"}
            data-testid={it.tid}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "bg-purple-100 text-[#5F259F]"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`
            }
          >
            <it.icon size={20} weight="regular" />
            {it.label}
          </NavLink>
        ))}
      </nav>
      <div className="p-4 border-t border-slate-100">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-purple-500 to-orange-500 flex items-center justify-center text-white font-semibold">
            {user?.name?.[0]?.toUpperCase() || "U"}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate" data-testid="user-name">{user?.name}</p>
            <p className="text-xs text-slate-500 truncate">{user?.email}</p>
          </div>
        </div>
        <button
          onClick={logout}
          data-testid="btn-logout"
          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-600 hover:bg-red-50 hover:text-red-600 rounded-lg transition-colors"
        >
          <SignOut size={18} /> Log out
        </button>
      </div>
    </aside>
  );
}
