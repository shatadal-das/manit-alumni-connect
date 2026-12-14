import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Briefcase, Check, ChevronLeft, ChevronRight, Clock, Search, Send, X } from "lucide-react";
import { ManitBadge } from "@/components/profile/ManitBadge";
import { ProfileDrawer, type DMStatus } from "@/components/profile/ProfileDrawer";
import { UserAvatar } from "@/components/profile/UserAvatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, apiFetch } from "@/lib/api";
import { useAuthStore } from "@/stores/authStore";
import type { AlumniPage as AlumniPageData, DMRequestsList, DMRequestView, PublicProfile } from "@/types/api";

export function AlumniPage() {
  const currentUser = useAuthStore((s) => s.user);

  const [data, setData] = useState<AlumniPageData | null>(null);
  const [dmStatusMap, setDmStatusMap] = useState<Record<string, DMStatus>>({});
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [requestingId, setRequestingId] = useState<string | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<PublicProfile | null>(null);

  useEffect(() => {
    document.title = "Alumni Directory | Manit Connect";
  }, []);

  const loadAlumni = useCallback(async () => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ page: String(page), limit: "12" });
    if (activeSearch) params.set("search", activeSearch);

    try {
      const res = await apiFetch<AlumniPageData>(`/alumni?${params.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load alumni directory.");
    } finally {
      setLoading(false);
    }
  }, [page, activeSearch]);

  useEffect(() => {
    void loadAlumni();
  }, [loadAlumni]);

  useEffect(() => {
    if (!currentUser) return;
    apiFetch<DMRequestsList>("/dm/requests")
      .then((res) => {
        const map: Record<string, DMStatus> = {};
        for (const req of [...res.incoming, ...res.outgoing]) {
          if (req.status === "rejected") continue;
          const peerId = req.senderId === currentUser.id ? req.receiverId : req.senderId;
          if (map[peerId] !== "accepted") {
            map[peerId] = req.status === "accepted" ? "accepted" : "pending";
          }
        }
        setDmStatusMap(map);
      })
      .catch(() => {});
  }, [currentUser]);

  async function handleRequestDM(receiverId: string) {
    setError("");
    setRequestingId(receiverId);
    try {
      const created = await apiFetch<DMRequestView>("/dm/requests", {
        method: "POST",
        body: JSON.stringify({ receiverId }),
      });
      setDmStatusMap((prev) => ({
        ...prev,
        [receiverId]: created.status === "accepted" ? "accepted" : "pending",
      }));
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setDmStatusMap((prev) => ({ ...prev, [receiverId]: "pending" }));
      } else {
        setError(err instanceof ApiError ? err.message : "Failed to send DM request.");
      }
    } finally {
      setRequestingId(null);
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setActiveSearch(searchInput.trim());
  }

  function handleClearSearch() {
    setSearchInput("");
    setPage(1);
    setActiveSearch("");
  }

  if (!currentUser) return null;

  return (
    <section aria-labelledby="alumni-heading" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 id="alumni-heading" className="font-heading text-2xl font-bold text-foreground sm:text-3xl">
            Alumni Directory
          </h1>
          <p className="font-subheading text-sm text-muted-foreground">
            Search MANIT MCA cohorts by name, batch year, company, role, bio, or links.
          </p>
        </div>

        <search className="w-full sm:w-auto">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <Label htmlFor="alumni-search" className="visually-hidden">
              Search alumni by name, batch year, company, role, or bio
            </Label>
            <div className="relative flex-1 sm:w-80 md:w-96">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="alumni-search"
                type="search"
                placeholder="Search by name, company, or batch..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="min-h-11 bg-white pl-9 pr-9"
              />
              {(searchInput || activeSearch) && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={handleClearSearch}
                  className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <Button type="submit" size="sm" className="min-h-11 px-4">
              Search
            </Button>
          </form>
        </search>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-48 animate-pulse rounded-2xl border border-border bg-card/70" />
          ))}
        </div>
      ) : !data || data.alumni.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="font-heading text-base font-bold text-foreground">No matching alumni found</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Try a different keyword, company, role, or batch year.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.alumni.map((alumnus) => {
              const isSelf = alumnus.id === currentUser.id;
              const dmStatus = dmStatusMap[alumnus.id] ?? "none";
              const currentRole = !alumnus.isAnonymous
                ? alumnus.workExperience.find((w) => w.isCurrent) ?? alumnus.workExperience[0]
                : undefined;

              return (
                <article key={alumnus.id}>
                  <Card className="flex h-full flex-col justify-between transition-all hover:-translate-y-0.5 hover:border-[#1F1463]/20 hover:shadow-md">
                    <CardContent className="space-y-3 p-4">
                      <div className="flex items-start gap-3">
                        <UserAvatar
                          name={alumnus.name}
                          avatarUrl={alumnus.avatarUrl}
                          isAnonymous={alumnus.isAnonymous}
                          size="md"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <h2 className="truncate font-heading text-base font-bold text-foreground">
                            {alumnus.name}
                          </h2>
                          {!alumnus.isAnonymous && alumnus.passoutYear && (
                            <ManitBadge degree={alumnus.degree} passoutYear={alumnus.passoutYear} />
                          )}
                        </div>
                      </div>

                      {currentRole && (
                        <p className="flex items-center gap-1.5 truncate text-xs font-semibold text-foreground/85">
                          <Briefcase className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                          <span className="truncate">
                            {currentRole.role} at {currentRole.company}
                          </span>
                        </p>
                      )}

                      {alumnus.bio && (
                        <p className="line-clamp-2 text-sm text-muted-foreground">{alumnus.bio}</p>
                      )}
                    </CardContent>

                    <div className="flex items-center gap-2 border-t border-[#1F271B]/8 px-4 py-2.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => setSelectedProfile(alumnus)}
                      >
                        View Profile
                      </Button>

                      {!isSelf && (
                        dmStatus === "accepted" ? (
                          <Button type="button" variant="secondary" size="sm" disabled>
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            Connected
                          </Button>
                        ) : dmStatus === "pending" ? (
                          <Button type="button" variant="outline" size="sm" disabled>
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            Pending
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            disabled={requestingId === alumnus.id}
                            onClick={() => void handleRequestDM(alumnus.id)}
                          >
                            <Send className="h-3.5 w-3.5" aria-hidden="true" />
                            {requestingId === alumnus.id ? "Sending..." : "Request DM"}
                          </Button>
                        )
                      )}
                    </div>
                  </Card>
                </article>
              );
            })}
          </div>

          {data.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs font-semibold text-muted-foreground">
                Page {data.page} of {data.totalPages} ({data.total} alumni)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={data.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={data.page >= data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <ProfileDrawer
        profileId={selectedProfile?.id ?? null}
        initialProfile={selectedProfile}
        currentUserId={currentUser.id}
        dmStatus={selectedProfile ? dmStatusMap[selectedProfile.id] ?? "none" : "none"}
        onRequestDM={handleRequestDM}
        onClose={() => setSelectedProfile(null)}
      />
    </section>
  );
}
