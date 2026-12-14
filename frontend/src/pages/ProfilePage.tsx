import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, GraduationCap, Link2, Save } from "lucide-react";
import { AvatarUpload } from "@/components/profile/AvatarUpload";
import { ManitBadge } from "@/components/profile/ManitBadge";
import { WorkExperienceFields, type WorkDraft } from "@/components/profile/WorkExperienceFields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, apiFetch } from "@/lib/api";
import { profileEditorSchema } from "@/lib/schemas";
import { useAuthStore } from "@/stores/authStore";
import type { FullProfile } from "@/types/api";

function toInputDate(value: string | null | undefined): string {
  if (!value) return "";
  return value.slice(0, 10);
}

function nullable(v: string): string | null {
  const trimmed = v.trim();
  return trimmed === "" ? null : trimmed;
}

export function ProfilePage() {
  const profile = useAuthStore((s) => s.profile);
  const setProfile = useAuthStore((s) => s.setProfile);

  const [name, setName] = useState("");
  const [passoutYear, setPassoutYear] = useState("");
  const [bio, setBio] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [workExperience, setWorkExperience] = useState<WorkDraft[]>([]);
  const [leetcode, setLeetcode] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [github, setGithub] = useState("");
  const [xHandle, setXHandle] = useState("");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.title = "My Profile | Manit Connect";
  }, []);

  useEffect(() => {
    if (!profile) return;
    setName(profile.user.name);
    setPassoutYear(String(profile.user.passoutYear));
    setBio(profile.user.bio ?? "");
    setIsAnonymous(profile.user.isAnonymous);
    setWorkExperience(
      profile.workExperience.map((w) => ({
        company: w.company,
        role: w.role,
        startDate: toInputDate(w.startDate),
        endDate: toInputDate(w.endDate),
        isCurrent: w.isCurrent,
      }))
    );
    setLeetcode(profile.socialLinks?.leetcode ?? "");
    setLinkedin(profile.socialLinks?.linkedin ?? "");
    setGithub(profile.socialLinks?.github ?? "");
    setXHandle(profile.socialLinks?.xHandle ?? "");
  }, [profile]);

  if (!profile) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError("");
    setSavedMsg("");

    const parsed = profileEditorSchema.safeParse({
      name,
      passoutYear,
      bio,
      isAnonymous,
      workExperience,
      socialLinks: { leetcode, linkedin, github, xHandle },
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      const updated = await apiFetch<FullProfile>("/profile", {
        method: "PUT",
        body: JSON.stringify({
          name: parsed.data.name,
          passoutYear: parsed.data.passoutYear,
          bio: nullable(parsed.data.bio),
          isAnonymous: parsed.data.isAnonymous,
          workExperience: parsed.data.workExperience.map((item) => ({
            company: item.company,
            role: item.role,
            startDate: item.startDate,
            endDate: item.isCurrent ? null : nullable(item.endDate ?? ""),
            isCurrent: item.isCurrent,
          })),
          socialLinks: {
            leetcode: nullable(parsed.data.socialLinks.leetcode),
            linkedin: nullable(parsed.data.socialLinks.linkedin),
            github: nullable(parsed.data.socialLinks.github),
            xHandle: nullable(parsed.data.socialLinks.xHandle),
          },
        }),
      });
      setProfile(updated);
      setSavedMsg("Profile saved.");
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  }

  const displayYear = Number(passoutYear) || profile.user.passoutYear;

  return (
    <section aria-labelledby="profile-heading" className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 id="profile-heading" className="font-heading text-2xl font-bold text-foreground sm:text-3xl">
            Profile Editor
          </h1>
          <p className="font-subheading text-sm text-muted-foreground">
            Manage your MANIT MCA presence, career timeline, and privacy preferences.
          </p>
        </div>
        <ManitBadge degree={profile.user.degree} passoutYear={displayYear} />
      </div>

      <Card className="border-primary/25 bg-primary/[0.03]">
        <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-lg">
              {isAnonymous ? (
                <EyeOff className="h-5 w-5 text-primary" aria-hidden="true" />
              ) : (
                <Eye className="h-5 w-5 text-primary" aria-hidden="true" />
              )}
              <span>Anonymity Mode</span>
            </CardTitle>
            <CardDescription>
              When enabled, public views display &ldquo;Anonymous Alumni&rdquo; and hide your batch, email, avatar,
              company, work experience, and social links.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <Label htmlFor="profile-anon-switch" className="text-xs uppercase tracking-wide text-muted-foreground">
              {isAnonymous ? "Anonymous" : "Public"}
            </Label>
            <Switch id="profile-anon-switch" checked={isAnonymous} onCheckedChange={setIsAnonymous} />
          </div>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Profile Photo</CardTitle>
          <CardDescription>Stored securely in S3; hidden from public views when Anonymous Mode is active.</CardDescription>
        </CardHeader>
        <CardContent>
          <AvatarUpload />
        </CardContent>
      </Card>

      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Basic Details</CardTitle>
            <CardDescription>Your identity, MANIT MCA passout year, and bio.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="prof-name">
                  Full name <span aria-hidden="true" className="text-destructive">*</span>
                </Label>
                <Input
                  id="prof-name"
                  value={name}
                  aria-invalid={Boolean(fieldErrors.name)}
                  onChange={(e) => setName(e.target.value)}
                />
                {fieldErrors.name && <p className="text-xs font-medium text-destructive">{fieldErrors.name}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-year">
                  MANIT MCA passout year <span aria-hidden="true" className="text-destructive">*</span>
                </Label>
                <Input
                  id="prof-year"
                  type="text"
                  inputMode="numeric"
                  value={passoutYear}
                  aria-invalid={Boolean(fieldErrors.passoutYear)}
                  onChange={(e) => setPassoutYear(e.target.value)}
                />
                {fieldErrors.passoutYear && (
                  <p className="text-xs font-medium text-destructive">{fieldErrors.passoutYear}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/50 px-3.5 py-2.5 text-xs font-semibold text-foreground">
              <GraduationCap className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Education: MCA from MANIT Bhopal &bull; Class of {displayYear}</span>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prof-bio">Bio</Label>
              <Textarea
                id="prof-bio"
                placeholder="Share what you build, mentor on, or are exploring..."
                value={bio}
                maxLength={500}
                aria-invalid={Boolean(fieldErrors.bio)}
                onChange={(e) => setBio(e.target.value)}
              />
              {fieldErrors.bio && <p className="text-xs font-medium text-destructive">{fieldErrors.bio}</p>}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Career &amp; Work Experience</CardTitle>
            <CardDescription>Your current company appears on your Playground message bubbles when public.</CardDescription>
          </CardHeader>
          <CardContent>
            <WorkExperienceFields
              items={workExperience}
              onChange={setWorkExperience}
              errors={fieldErrors}
              idPrefix="prof-work"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Link2 className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>Social Links</span>
            </CardTitle>
            <CardDescription>Coding profiles and professional links.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="social-leetcode">LeetCode</Label>
              <Input
                id="social-leetcode"
                placeholder="https://leetcode.com/u/handle"
                value={leetcode}
                onChange={(e) => setLeetcode(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="social-linkedin">LinkedIn</Label>
              <Input
                id="social-linkedin"
                placeholder="https://linkedin.com/in/handle"
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="social-github">GitHub</Label>
              <Input
                id="social-github"
                placeholder="https://github.com/handle"
                value={github}
                onChange={(e) => setGithub(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="social-x">X handle</Label>
              <Input
                id="social-x"
                placeholder="@handle"
                value={xHandle}
                onChange={(e) => setXHandle(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-h-6">
            {serverError && (
              <p role="alert" className="flex items-center gap-1.5 text-sm font-medium text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{serverError}</span>
              </p>
            )}
            {savedMsg && (
              <p role="status" className="flex items-center gap-1.5 text-sm font-medium text-primary">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{savedMsg}</span>
              </p>
            )}
          </div>

          <Button type="submit" size="lg" disabled={saving}>
            <Save className="h-4 w-4" aria-hidden="true" />
            {saving ? "Saving..." : "Save profile"}
          </Button>
        </div>
      </form>
    </section>
  );
}
