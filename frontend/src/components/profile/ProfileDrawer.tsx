import { useEffect, useRef, useState } from "react";
import {
  AtSign,
  Briefcase,
  Check,
  Clock,
  Code2,
  ExternalLink,
  EyeOff,
  FolderGit2,
  Globe,
  GraduationCap,
  Mail,
  Send,
  X,
} from "lucide-react";
import { ManitBadge } from "@/components/profile/ManitBadge";
import { UserAvatar } from "@/components/profile/UserAvatar";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import type { PublicProfile } from "@/types/api";

export type DMStatus = "none" | "pending" | "accepted";

interface ProfileDrawerProps {
  profileId: string | null;
  initialProfile: PublicProfile | null;
  currentUserId: string;
  dmStatus: DMStatus;
  onRequestDM: (userId: string) => Promise<void>;
  onClose: () => void;
}

function toSafeHref(raw: string, prefix?: string): string {
  const val = raw.trim();
  if (/^https?:\/\//i.test(val)) return val;
  if (prefix) return `${prefix}${val.replace(/^@/, "")}`;
  return `https://${val}`;
}

export function ProfileDrawer({
  profileId,
  initialProfile,
  currentUserId,
  dmStatus,
  onRequestDM,
  onClose,
}: ProfileDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [profile, setProfile] = useState<PublicProfile | null>(initialProfile);
  const [loading, setLoading] = useState(false);
  const [sendingDM, setSendingDM] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (profileId) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [profileId]);

  useEffect(() => {
    setProfile(initialProfile);
    if (!profileId) return;

    let active = true;
    setLoading(true);
    apiFetch<PublicProfile>(`/profile/${profileId}`)
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [profileId, initialProfile]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => onClose();
    dialog.addEventListener("close", handleClose);

    // Fallback light-dismiss for browsers lacking closedby="any" (e.g. Safari).
    const handlePointerClick = (event: MouseEvent) => {
      if ("closedBy" in HTMLDialogElement.prototype) return;
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    };
    dialog.addEventListener("click", handlePointerClick);

    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("click", handlePointerClick);
    };
  }, [onClose]);

  const isSelf = profile?.id === currentUserId;

  async function handleDM() {
    if (!profile || sendingDM) return;
    setSendingDM(true);
    try {
      await onRequestDM(profile.id);
    } finally {
      setSendingDM(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby="drawer-profile-name"
      className="ml-auto mr-0 my-0 h-dvh max-h-dvh w-full max-w-lg border-l border-border bg-card p-0 text-foreground shadow-2xl"
    >
      {profile && (
        <div className="flex h-full flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
            <div className="flex items-center gap-3.5">
              <UserAvatar
                name={profile.name}
                avatarUrl={profile.avatarUrl}
                isAnonymous={profile.isAnonymous}
                size="lg"
              />
              <div className="space-y-1.5">
                <h2 id="drawer-profile-name" className="font-heading text-xl font-bold text-foreground">
                  {profile.name}
                </h2>
                <ManitBadge degree={profile.degree} passoutYear={profile.passoutYear} />
              </div>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close profile drawer"
              onClick={() => dialogRef.current?.close()}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </Button>
          </div>

          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {loading && <p className="font-subheading text-xs text-muted-foreground">Refreshing profile...</p>}

            {profile.bio && (
              <section className="space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">About</h3>
                <p className="text-sm leading-relaxed text-foreground">{profile.bio}</p>
              </section>
            )}

            {profile.isAnonymous ? (
              <section className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm text-foreground/90">
                <div className="flex items-center gap-2 font-semibold text-primary">
                  <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Anonymous Alumni</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Personal details, career history, and social links are masked while Anonymous Mode is active.
                </p>
              </section>
            ) : (
              <>
                {profile.email && (
                  <section className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Mail className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>{profile.email}</span>
                  </section>
                )}

                {profile.workExperience.length > 0 && (
                  <section className="space-y-3">
                    <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      <Briefcase className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span>Work Experience</span>
                    </h3>
                    <ul className="space-y-2.5">
                      {profile.workExperience.map((w) => (
                        <li key={w.id} className="rounded-xl border border-border bg-background/60 px-3.5 py-2.5">
                          <p className="text-sm font-bold text-foreground">{w.role}</p>
                          <p className="text-xs font-medium text-foreground/80">{w.company}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {w.startDate.slice(0, 7)} &ndash; {w.isCurrent ? "Present" : w.endDate?.slice(0, 7)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {profile.education.length > 0 && (
                  <section className="space-y-3">
                    <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      <GraduationCap className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span>Education</span>
                    </h3>
                    <ul className="space-y-2.5">
                      {profile.education.map((e) => (
                        <li key={e.id} className="rounded-xl border border-border bg-background/60 px-3.5 py-2.5">
                          <p className="text-sm font-bold text-foreground">{e.institution}</p>
                          <p className="text-xs font-medium text-foreground/80">
                            {e.degree}
                            {e.field ? ` · ${e.field}` : ""}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {e.startYear} &ndash; {e.endYear ?? "Present"}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {profile.socialLinks &&
                  (profile.socialLinks.github ||
                    profile.socialLinks.linkedin ||
                    profile.socialLinks.leetcode ||
                    profile.socialLinks.xHandle) && (
                    <section className="space-y-2.5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Social Links</h3>
                      <div className="flex flex-wrap gap-2">
                        {profile.socialLinks.github && (
                          <a
                            href={toSafeHref(profile.socialLinks.github, "https://github.com/")}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                          >
                            <FolderGit2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>GitHub</span>
                            <ExternalLink className="h-3 w-3 opacity-60" aria-hidden="true" />
                          </a>
                        )}
                        {profile.socialLinks.linkedin && (
                          <a
                            href={toSafeHref(profile.socialLinks.linkedin, "https://linkedin.com/in/")}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                          >
                            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>LinkedIn</span>
                            <ExternalLink className="h-3 w-3 opacity-60" aria-hidden="true" />
                          </a>
                        )}
                        {profile.socialLinks.leetcode && (
                          <a
                            href={toSafeHref(profile.socialLinks.leetcode, "https://leetcode.com/u/")}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                          >
                            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>LeetCode</span>
                            <ExternalLink className="h-3 w-3 opacity-60" aria-hidden="true" />
                          </a>
                        )}
                        {profile.socialLinks.xHandle && (
                          <a
                            href={toSafeHref(profile.socialLinks.xHandle, "https://x.com/")}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                          >
                            <AtSign className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>X</span>
                            <ExternalLink className="h-3 w-3 opacity-60" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </section>
                  )}
              </>
            )}
          </div>

          {!isSelf && (
            <div className="border-t border-border px-6 py-4">
              {dmStatus === "accepted" ? (
                <Button type="button" variant="secondary" className="w-full" disabled>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Connected for Direct Messages
                </Button>
              ) : dmStatus === "pending" ? (
                <Button type="button" variant="outline" className="w-full" disabled>
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  DM Request Pending
                </Button>
              ) : (
                <Button type="button" className="w-full" disabled={sendingDM} onClick={() => void handleDM()}>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {sendingDM ? "Sending request..." : "Request DM"}
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
