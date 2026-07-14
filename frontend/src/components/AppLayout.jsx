import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import api from "@/lib/api";
import { Warning, WarningCircle } from "@phosphor-icons/react";
export default function AppLayout({ children }) {
  const [alerts, setAlerts] = useState([]);
  useEffect(() => {
    api.get("/stats/alerts").then((r) => setAlerts(r.data.alerts || [])).catch(() => {});
  }, []);
  return (
    <div className="flex min-h-screen bg-[#FAFAFA]">
      <Sidebar />
      <main className="flex-1 min-w-0">
        {alerts.length > 0 && (
          <div className="sticky top-0 z-20 glass border-b border-slate-200 px-8 py-3 flex gap-2 overflow-x-auto">
            {alerts.map((a, i) => (
              <div
                key={i}
                data-testid={`alert-${i}`}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                  a.type === "danger" ? "bg-red-50 text-red-700 border border-red-100" : "bg-amber-50 text-amber-700 border border-amber-100"
                }`}
              >
                {a.type === "danger" ? <WarningCircle size={14} weight="fill" /> : <Warning size={14} weight="fill" />}
                <span className="font-semibold">{a.title}</span>
                <span>· {a.message}</span>
              </div>
            ))}
          </div>
        )}
        <div className="p-8 max-w-[1400px]">{children}</div>
      </main>
    </div>
  );
}
