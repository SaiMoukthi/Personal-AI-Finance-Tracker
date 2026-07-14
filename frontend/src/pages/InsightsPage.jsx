import { useEffect, useRef, useState } from "react";
import api, { API } from "@/lib/api";
import { Sparkle, PaperPlaneRight, Lightbulb, Warning, TrendUp, ChartLine } from "@phosphor-icons/react";
import { toast } from "sonner";

const TYPE_STYLES = {
  tip: { icon: Lightbulb, bg: "bg-purple-50 border-purple-200", iconBg: "bg-purple-100 text-[#5F259F]" },
  warning: { icon: Warning, bg: "bg-amber-50 border-amber-200", iconBg: "bg-amber-100 text-amber-700" },
  success: { icon: TrendUp, bg: "bg-emerald-50 border-emerald-200", iconBg: "bg-emerald-100 text-emerald-700" },
  prediction: { icon: ChartLine, bg: "bg-orange-50 border-orange-200", iconBg: "bg-orange-100 text-orange-700" },
};

export default function InsightsPage() {
  const [insights, setInsights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Hi! I'm your AI finance advisor. Ask me anything about your spending, savings, or budgets. 💜" },
  ]);
  const [input, setInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    api.post("/ai/insights").then((r) => {
      setInsights(r.data.insights || []);
    }).catch(() => {
      toast.error("Failed to load insights");
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim() || chatLoading) return;
    const userMsg = input.trim();
    setInput("");
    setMessages((m) => [...m, { role: "user", content: userMsg }, { role: "assistant", content: "" }]);
    setChatLoading(true);

    try {
      const token = localStorage.getItem("token");
      const resp = await fetch(`${API}/ai/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: userMsg }),
      });
      const reader = resp.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const parts = buf.split("\n\n");
        buf = parts.pop() || "";
        for (const p of parts) {
          if (!p.startsWith("data: ")) continue;
          try {
            const data = JSON.parse(p.slice(6));
            if (data.delta) {
              setMessages((m) => {
                const c = [...m];
                c[c.length - 1] = { ...c[c.length - 1], content: c[c.length - 1].content + data.delta };
                return c;
              });
            }
            if (data.error) {
              toast.error(data.error);
            }
          } catch (e) { /* skip malformed chunk */ }
        }
      }
    } catch (err) {
      toast.error("Chat failed");
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-3xl font-bold text-slate-900 flex items-center gap-2">
          <Sparkle size={28} weight="fill" className="text-[#5F259F]" />
          AI Insights
        </h1>
        <p className="text-slate-500 mt-1">Personalized analysis by Claude.</p>
      </div>

      <div>
        <h2 className="font-heading text-lg font-bold text-slate-900 mb-3">Smart Observations</h2>
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="bg-white border border-slate-200 rounded-xl p-5 animate-pulse">
                <div className="h-4 bg-slate-100 rounded w-2/3 mb-3"></div>
                <div className="h-3 bg-slate-100 rounded w-full mb-2"></div>
                <div className="h-3 bg-slate-100 rounded w-4/5"></div>
              </div>
            ))}
          </div>
        ) : insights.length === 0 ? (
          <p className="text-slate-500">No insights yet. Add some transactions first.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {insights.map((ins, i) => {
              const style = TYPE_STYLES[ins.type] || TYPE_STYLES.tip;
              const Icon = style.icon;
              return (
                <div key={i} data-testid={`insight-${i}`} className={`border rounded-xl p-5 ${style.bg}`}>
                  <div className="flex items-start gap-3">
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${style.iconBg}`}>
                      <Icon size={18} weight="fill" />
                    </div>
                    <div>
                      <h3 className="font-heading font-bold text-slate-900 mb-1">{ins.title}</h3>
                      <p className="text-sm text-slate-700 leading-relaxed">{ins.body}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="bg-white border-2 border-purple-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3 border-b border-purple-100 bg-purple-50/50 flex items-center gap-2">
          <Sparkle size={18} weight="fill" className="text-[#5F259F]" />
          <span className="font-heading font-bold text-slate-900">Ask your Finance AI</span>
        </div>
        <div ref={scrollRef} className="max-h-[420px] min-h-[280px] overflow-y-auto p-5 space-y-3">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm whitespace-pre-wrap ${
                m.role === "user" ? "bg-[#5F259F] text-white rounded-br-sm" : "bg-slate-100 text-slate-800 rounded-bl-sm"
              }`}>
                {m.content || (chatLoading && i === messages.length - 1 ? "..." : "")}
              </div>
            </div>
          ))}
        </div>
        <div className="p-3 border-t border-slate-100 flex gap-2">
          <input
            data-testid="input-chat"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            disabled={chatLoading}
            placeholder="How can I save more this month?"
            className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 focus:border-[#5F259F] focus:ring-2 focus:ring-purple-200 outline-none text-sm"
          />
          <button
            onClick={sendMessage}
            disabled={chatLoading || !input.trim()}
            data-testid="btn-send-chat"
            className="px-4 py-2.5 rounded-lg bg-[#5F259F] hover:bg-purple-800 text-white transition-colors disabled:opacity-60"
          >
            <PaperPlaneRight size={18} weight="fill" />
          </button>
        </div>
      </div>
    </div>
  );
}
