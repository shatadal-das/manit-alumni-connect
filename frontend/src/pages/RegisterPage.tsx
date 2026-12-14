import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, Eye, EyeOff, GraduationCap, UserPlus } from "lucide-react";
import { WorkExperienceFields, type WorkDraft } from "@/components/profile/WorkExperienceFields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { registerSchema } from "@/lib/schemas";
import { useAuthStore } from "@/stores/authStore";

export function RegisterPage() {
  const navigate = useNavigate();
  const register = useAuthStore((s) => s.register);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passoutYear, setPassoutYear] = useState("");
  const [bio, setBio] = useState("");
  const [workExperience, setWorkExperience] = useState<WorkDraft[]>([]);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const yearRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = "Create Account | Manit Connect";
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError("");

    const parsed = registerSchema.safeParse({
      name,
      email,
      password,
      passoutYear,
      bio,
      workExperience,
    });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      if (nextErrors.name) nameRef.current?.focus();
      else if (nextErrors.email) emailRef.current?.focus();
      else if (nextErrors.passoutYear) yearRef.current?.focus();
      else if (nextErrors.password) passwordRef.current?.focus();
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await register({
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
        passoutYear: parsed.data.passoutYear,
        bio: parsed.data.bio.trim() || null,
        workExperience: parsed.data.workExperience.map((item) => ({
          company: item.company,
          role: item.role,
          startDate: item.startDate,
          endDate: item.isCurrent ? null : item.endDate?.trim() || null,
          isCurrent: item.isCurrent,
        })),
      });
      navigate("/playground", { replace: true });
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : "Unable to register. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <section className="w-full max-w-lg" aria-labelledby="register-heading">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-heading text-lg font-extrabold text-foreground">Manit Connect</p>
            <p className="font-subheading text-xs text-muted-foreground">MANIT MCA Alumni Network</p>
          </div>
        </div>

        <Card className="border-border/80">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle id="register-heading" className="text-2xl">
                Create account
              </CardTitle>
              <Badge variant="gold">MCA &bull; MANIT Bhopal</Badge>
            </div>
            <CardDescription>Join with your MANIT MCA batch and optional work history.</CardDescription>
          </CardHeader>

          <CardContent>
            {serverError && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{serverError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-name">
                    Full name <span aria-hidden="true" className="text-destructive">*</span>
                  </Label>
                  <Input
                    ref={nameRef}
                    id="reg-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    enterKeyHint="next"
                    required
                    value={name}
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={errors.name ? "reg-name-error" : undefined}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (errors.name) setErrors((prev) => ({ ...prev, name: undefined as unknown as string }));
                    }}
                  />
                  {errors.name && (
                    <p id="reg-name-error" className="text-xs font-medium text-destructive">
                      {errors.name}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-email">
                    Email <span aria-hidden="true" className="text-destructive">*</span>
                  </Label>
                  <Input
                    ref={emailRef}
                    id="reg-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    spellCheck={false}
                    enterKeyHint="next"
                    required
                    value={email}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? "reg-email-error" : undefined}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errors.email) setErrors((prev) => ({ ...prev, email: undefined as unknown as string }));
                    }}
                  />
                  {errors.email && (
                    <p id="reg-email-error" className="text-xs font-medium text-destructive">
                      {errors.email}
                    </p>
                  )}
                </div>
              </div>

              <fieldset className="space-y-3 rounded-xl border border-border bg-background/40 p-4">
                <legend className="px-1.5 text-xs font-bold uppercase tracking-wider text-primary">
                  MANIT MCA Details
                </legend>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-passout">
                      Passout year <span aria-hidden="true" className="text-destructive">*</span>
                    </Label>
                    <Input
                      ref={yearRef}
                      id="reg-passout"
                      name="passoutYear"
                      type="text"
                      inputMode="numeric"
                      pattern="\d{4}"
                      placeholder="2025"
                      enterKeyHint="next"
                      required
                      value={passoutYear}
                      aria-invalid={Boolean(errors.passoutYear)}
                      aria-describedby={errors.passoutYear ? "reg-passout-error" : undefined}
                      onChange={(e) => setPassoutYear(e.target.value)}
                    />
                    {errors.passoutYear && (
                      <p id="reg-passout-error" className="text-xs font-medium text-destructive">
                        {errors.passoutYear}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <span className="inline-block text-sm font-semibold text-foreground">Program</span>
                    <div className="flex min-h-12 items-center rounded-lg border border-border bg-muted/60 px-3.5 text-sm font-semibold text-foreground">
                      MCA &bull; MANIT Bhopal
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-bio">Short bio (optional)</Label>
                  <Textarea
                    id="reg-bio"
                    rows={2}
                    placeholder="Role, interests, or what you'd like to discuss..."
                    value={bio}
                    maxLength={500}
                    onChange={(e) => setBio(e.target.value)}
                  />
                  {errors.bio && <p className="text-xs font-medium text-destructive">{errors.bio}</p>}
                </div>
              </fieldset>

              <WorkExperienceFields
                items={workExperience}
                onChange={setWorkExperience}
                errors={errors}
                idPrefix="reg-work"
              />

              <div className="space-y-1.5">
                <Label htmlFor="reg-password">
                  Password <span aria-hidden="true" className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <Input
                    ref={passwordRef}
                    id="reg-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    enterKeyHint="done"
                    required
                    value={password}
                    className="pr-12"
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={errors.password ? "reg-password-error" : "reg-password-help"}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-pressed={showPassword}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-0 right-1 flex w-10 items-center justify-center rounded-md text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {errors.password ? (
                  <p id="reg-password-error" className="text-xs font-medium text-destructive">
                    {errors.password}
                  </p>
                ) : (
                  <p id="reg-password-help" className="text-xs text-muted-foreground">
                    Minimum 6 characters.
                  </p>
                )}
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                {submitting ? "Creating account..." : "Create account"}
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-muted-foreground">
              Already registered?{" "}
              <Link to="/login" className="font-semibold text-primary underline underline-offset-4">
                Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
