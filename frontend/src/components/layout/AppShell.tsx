import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Eye,
  EyeOff,
  GraduationCap,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  User,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import { useSocketStore } from "@/stores/socketStore";

const navItems = [
  { to: "/playground", label: "Playground", icon: MessageSquare },
  { to: "/messages", label: "Direct Messages", icon: Mail },
  { to: "/alumni", label: "Alumni", icon: Users },
  { to: "/profile", label: "Profile", icon: User },
];

export function AppShell() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const logout = useAuthStore((s) => s.logout);
  const toggleAnonymity = useAuthStore((s) => s.toggleAnonymity);
  const isUpdatingAnonymity = useAuthStore((s) => s.isUpdatingAnonymity);

  const connectWS = useSocketStore((s) => s.connect);
  const disconnectWS = useSocketStore((s) => s.disconnect);
  const loadDMRequests = useSocketStore((s) => s.loadDMRequests);
  const dmRequests = useSocketStore((s) => s.dmRequests);
  const unreadByRequest = useSocketStore((s) => s.unreadByRequest);

  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!token) return;
    connectWS(token);
    void loadDMRequests().catch(() => {});
    return () => disconnectWS();
  }, [token, connectWS, disconnectWS, loadDMRequests]);

  if (!user) return null;

  const dmAlertCount =
    dmRequests.incoming.filter((r) => r.status === "pending").length +
    Object.values(unreadByRequest).reduce((sum, n) => sum + n, 0);

  async function handleLogout() {
    disconnectWS();
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a
        href="#main-content"
        className="visually-hidden fixed left-3 top-3 z-50 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-[#1F271B]/8 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <NavLink to="/playground" className="flex items-center gap-2.5 rounded-lg py-1">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-2xs">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="font-heading text-base font-extrabold tracking-tight text-foreground sm:text-lg">
              Manit Connect
            </span>
          </NavLink>

          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  cn(
                    "inline-flex min-h-10 items-center gap-2 rounded-xl px-3.5 py-2 text-sm transition-colors",
                    isActive
                      ? "bg-[#1F1463]/10 font-semibold text-[#1F1463]"
                      : "font-medium text-[#1F271B]/75 hover:bg-[#1F271B]/5 hover:text-[#1F271B]"
                  )
                }
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{label}</span>
                {to === "/messages" && dmAlertCount > 0 && (
                  <span className="rounded-full bg-[#EE4266] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                    {dmAlertCount}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <div
              title={
                user.isAnonymous
                  ? "Anonymous Mode on: name, avatar, email, company, and links are hidden. Your MANIT MCA passout year stays visible."
                  : "Public Profile on: toggle to mask your identity while keeping your MANIT MCA passout year visible."
              }
              className={cn(
                "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                user.isAnonymous
                  ? "border-[#1F1463]/30 bg-[#1F1463]/8 text-[#1F1463]"
                  : "border-[#1F271B]/12 bg-white text-[#1F271B]"
              )}
            >
              {user.isAnonymous ? (
                <EyeOff className="h-3.5 w-3.5 shrink-0 text-[#1F1463]" aria-hidden="true" />
              ) : (
                <Eye className="h-3.5 w-3.5 shrink-0 text-[#1F271B]/70" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {user.isAnonymous ? "Anonymous Mode" : "Public Profile"}
              </span>
              <Switch
                aria-label="Toggle anonymity mode"
                checked={user.isAnonymous}
                disabled={isUpdatingAnonymity}
                onCheckedChange={() => void toggleAnonymity()}
              />
              <span className="sr-only" aria-live="polite">
                {user.isAnonymous ? "Anonymous mode enabled" : "Public profile mode enabled"}
              </span>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              aria-label="Sign out"
              className="hidden sm:inline-flex"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign out</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="md:hidden"
              onClick={() => setMenuOpen((o) => !o)}
            >
              {menuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </Button>
          </div>
        </div>

        {menuOpen && (
          <nav
            id="mobile-nav"
            aria-label="Mobile"
            className="border-t border-border bg-card px-4 py-3 md:hidden"
          >
            <ul className="space-y-1">
              {navItems.map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        "flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm",
                        isActive
                          ? "bg-[#1F1463]/10 font-semibold text-[#1F1463]"
                          : "font-medium text-foreground hover:bg-[#1F271B]/5"
                      )
                    }
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{label}</span>
                    {to === "/messages" && dmAlertCount > 0 && (
                      <span className="ml-auto rounded-full bg-[#EE4266] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                        {dmAlertCount}
                      </span>
                    )}
                  </NavLink>
                </li>
              ))}
              <li className="pt-2">
                <Button type="button" variant="outline" className="w-full justify-start" onClick={handleLogout}>
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Sign out</span>
                </Button>
              </li>
            </ul>
          </nav>
        )}
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
