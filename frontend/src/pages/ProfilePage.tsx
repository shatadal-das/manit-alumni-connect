import { useEffect, useState } from "react";
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Link2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { AvatarUpload } from "@/components/profile/AvatarUpload";
import { ManitBadge } from "@/components/profile/ManitBadge";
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

interface EduDraft {
  institution: string;
  degree: string;
  field: string;
  startYear: string;
  endYear: string;
}

interface WorkDraft {
  company: string;
  role: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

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
  const [education, setEducation] = useState<EduDraft[]>([]);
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
    setEducation(
      profile.education.map((e) => ({
        institution: e.institution,
        degree: e.degree,
        field: e.field ?? "",
        startYear: String(e.startYear),
        endYear: e.endYear ? String(e.endYear) : "",
      }))
    );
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
      education,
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
          education: parsed.data.education.map((item) => ({
            institution: item.institution,
            degree: item.degree,
            field: nullable(item.field ?? ""),
            startYear: item.startYear,
            endYear: item.endYear,
          })),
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
        <ManitBadge degree={profile.user.degree} passoutYear={Number(passoutYear) || profile.user.passoutYear} />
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
              When enabled, public views display &ldquo;Anonymous Alumni&rdquo; and hide your email, avatar,
              education, work experience, and social links.
            </CardDescription>
            <p className="text-xs font-semibold text-foreground">
              Your &ldquo;{profile.user.degree} &bull; {Number(passoutYear) || profile.user.passoutYear}&rdquo; passout
              badge remains visible everywhere.
            </p>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <Label htmlFor="profile-anon-switch" className="text-xs uppercase tracking-wide text-muted-foreground">
              {isAnonymous ? "Anonymous" : "Public"}
            </Label>
            <Switch
              id="profile-anon-switch"
              checked={isAnonymous}
              onCheckedChange={setIsAnonymous}
            />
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
            <CardDescription>Your core identity and short introduction.</CardDescription>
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
                  Passout year <span aria-hidden="true" className="text-destructive">*</span>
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
          <CardHeader className="flex-row items-center justify-between gap-4 space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <GraduationCap className="h-5 w-5 text-primary" aria-hidden="true" />
                <span>Education</span>
              </CardTitle>
              <CardDescription>Degrees and academic milestones.</CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setEducation((prev) => [
                  ...prev,
                  { institution: "", degree: "", field: "", startYear: "", endYear: "" },
                ])
              }
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add education
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {education.length === 0 && (
              <p className="text-sm text-muted-foreground">No education entries added yet.</p>
            )}
            {education.map((item, idx) => (
              <div key={idx} className="space-y-3 rounded-xl border border-border bg-background/50 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Education #{idx + 1}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={`Remove education ${idx + 1}`}
                    onClick={() => setEducation((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor={`edu-inst-${idx}`}>Institution</Label>
                    <Input
                      id={`edu-inst-${idx}`}
                      value={item.institution}
                      placeholder="MANIT Bhopal"
                      onChange={(e) =>
                        setEducation((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, institution: e.target.value } : row))
                        )
                      }
                    />
                    {fieldErrors[`education.${idx}.institution`] && (
                      <p className="text-xs text-destructive">{fieldErrors[`education.${idx}.institution`]}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`edu-deg-${idx}`}>Degree</Label>
                    <Input
                      id={`edu-deg-${idx}`}
                      value={item.degree}
                      placeholder="MCA"
                      onChange={(e) =>
                        setEducation((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, degree: e.target.value } : row))
                        )
                      }
                    />
                    {fieldErrors[`education.${idx}.degree`] && (
                      <p className="text-xs text-destructive">{fieldErrors[`education.${idx}.degree`]}</p>
                    )}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label htmlFor={`edu-field-${idx}`}>Field</Label>
                    <Input
                      id={`edu-field-${idx}`}
                      value={item.field}
                      placeholder="Computer Applications"
                      onChange={(e) =>
                        setEducation((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, field: e.target.value } : row))
                        )
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`edu-start-${idx}`}>Start year</Label>
                    <Input
                      id={`edu-start-${idx}`}
                      inputMode="numeric"
                      value={item.startYear}
                      placeholder="2021"
                      onChange={(e) =>
                        setEducation((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, startYear: e.target.value } : row))
                        )
                      }
                    />
                    {fieldErrors[`education.${idx}.startYear`] && (
                      <p className="text-xs text-destructive">{fieldErrors[`education.${idx}.startYear`]}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`edu-end-${idx}`}>End year</Label>
                    <Input
                      id={`edu-end-${idx}`}
                      inputMode="numeric"
                      value={item.endYear}
                      placeholder="2024"
                      onChange={(e) =>
                        setEducation((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, endYear: e.target.value } : row))
                        )
                      }
                    />
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between gap-4 space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Briefcase className="h-5 w-5 text-primary" aria-hidden="true" />
                <span>Work Experience</span>
              </CardTitle>
              <CardDescription>Roles, organizations, and current positions.</CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setWorkExperience((prev) => [
                  ...prev,
                  { company: "", role: "", startDate: "", endDate: "", isCurrent: false },
                ])
              }
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add experience
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {workExperience.length === 0 && (
              <p className="text-sm text-muted-foreground">No work experience entries added yet.</p>
            )}
            {workExperience.map((item, idx) => (
              <div key={idx} className="space-y-3 rounded-xl border border-border bg-background/50 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Experience #{idx + 1}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={`Remove experience ${idx + 1}`}
                    onClick={() => setWorkExperience((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor={`work-comp-${idx}`}>Company</Label>
                    <Input
                      id={`work-comp-${idx}`}
                      value={item.company}
                      placeholder="Acme Corp"
                      onChange={(e) =>
                        setWorkExperience((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, company: e.target.value } : row))
                        )
                      }
                    />
                    {fieldErrors[`workExperience.${idx}.company`] && (
                      <p className="text-xs text-destructive">{fieldErrors[`workExperience.${idx}.company`]}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`work-role-${idx}`}>Role</Label>
                    <Input
                      id={`work-role-${idx}`}
                      value={item.role}
                      placeholder="Software Engineer"
                      onChange={(e) =>
                        setWorkExperience((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, role: e.target.value } : row))
                        )
                      }
                    />
                    {fieldErrors[`workExperience.${idx}.role`] && (
                      <p className="text-xs text-destructive">{fieldErrors[`workExperience.${idx}.role`]}</p>
                    )}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor={`work-start-${idx}`}>Start date</Label>
                    <Input
                      id={`work-start-${idx}`}
                      type="date"
                      value={item.startDate}
                      onChange={(e) =>
                        setWorkExperience((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, startDate: e.target.value } : row))
                        )
                      }
                    />
                    {fieldErrors[`workExperience.${idx}.startDate`] && (
                      <p className="text-xs text-destructive">{fieldErrors[`workExperience.${idx}.startDate`]}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`work-end-${idx}`}>End date</Label>
                    <Input
                      id={`work-end-${idx}`}
                      type="date"
                      disabled={item.isCurrent}
                      value={item.isCurrent ? "" : item.endDate}
                      onChange={(e) =>
                        setWorkExperience((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, endDate: e.target.value } : row))
                        )
                      }
                    />
                    {fieldErrors[`workExperience.${idx}.endDate`] && (
                      <p className="text-xs text-destructive">{fieldErrors[`workExperience.${idx}.endDate`]}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    id={`work-current-${idx}`}
                    type="checkbox"
                    checked={item.isCurrent}
                    className="h-4 w-4 accent-primary"
                    onChange={(e) =>
                      setWorkExperience((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, isCurrent: e.target.checked } : row))
                      )
                    }
                  />
                  <Label htmlFor={`work-current-${idx}`} className="font-normal">
                    Currently working here
                  </Label>
                </div>
              </div>
            ))}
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
