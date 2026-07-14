import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Wallet } from "@phosphor-icons/react";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
      toast.success("Welcome back!");
      navigate("/");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:flex flex-1 mesh-purple items-center justify-center p-12 text-white relative overflow-hidden">
        <div className="max-w-md relative z-10">
          <div className="flex items-center gap-2 mb-8">
            <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center">
              <Wallet size={26} weight="fill" />
            </div>
            <span className="font-heading text-2xl font-bold">PaisaAI</span>
          </div>
          <h1 className="font-heading text-5xl font-bold leading-tight mb-4">
            Smart money.<br />Smarter you.
          </h1>
          <p className="text-white/80 text-lg leading-relaxed">
            Track expenses, set budgets, and let Claude AI predict your spending patterns —
            all in one vibrant workspace.
          </p>
          <div className="mt-10 grid grid-cols-3 gap-4">
            {["₹1L+ tracked", "AI insights", "Zero setup"].map((t, i) => (
              <div key={i} className="bg-white/10 backdrop-blur rounded-lg p-3 text-sm">
                {t}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <div className="w-10 h-10 rounded-lg bg-[#5F259F] flex items-center justify-center">
              <Wallet size={22} color="#fff" weight="fill" />
            </div>
            <span className="font-heading text-xl font-bold text-slate-900">PaisaAI</span>
          </div>
          <h2 className="font-heading text-3xl font-bold text-slate-900 mb-2">Welcome back</h2>
          <p className="text-slate-500 mb-8">Log in to continue tracking your finances.</p>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1.5 block">Email</label>
              <input
                type="email"
                required
                data-testid="input-email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:border-[#5F259F] focus:ring-2 focus:ring-purple-200 outline-none transition-colors"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1.5 block">Password</label>
              <input
                type="password"
                required
                data-testid="input-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-slate-200 focus:border-[#5F259F] focus:ring-2 focus:ring-purple-200 outline-none transition-colors"
                placeholder="Enter your password"
              />
            </div>
            <button
              type="submit"
              data-testid="btn-login"
              disabled={loading}
              className="w-full py-3 rounded-lg bg-[#5F259F] hover:bg-purple-800 text-white font-semibold transition-colors disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-6 text-sm text-slate-600 text-center">
            New here?{" "}
            <Link to="/register" data-testid="link-register" className="text-[#5F259F] font-semibold hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
