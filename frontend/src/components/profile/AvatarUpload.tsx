import { useRef, useState } from "react";
import { AlertCircle, Camera, CheckCircle2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/profile/UserAvatar";
import { ApiError, apiFetch } from "@/lib/api";
import { useAuthStore } from "@/stores/authStore";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"]);

export function AvatarUpload() {
  const user = useAuthStore((s) => s.user);
  const fetchMe = useAuthStore((s) => s.fetchMe);

  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  if (!user) return null;

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError("");
    setStatus("");

    if (!ALLOWED_TYPES.has(file.type)) {
      setError("Use PNG, JPEG, WebP, or GIF image files.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("Image must be 5 MB or smaller.");
      return;
    }

    const body = new FormData();
    body.append("avatar", file);

    setUploading(true);
    try {
      await apiFetch<{ avatarUrl: string }>("/profile/avatar", {
        method: "POST",
        body,
      });
      await fetchMe();
      setStatus("Profile photo updated.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="relative">
        <UserAvatar name={user.name} avatarUrl={user.avatarUrl} isAnonymous={false} size="lg" />
        <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-primary shadow-xs">
          <Camera className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>

      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={inputRef}
            id="avatar-file-input"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="visually-hidden"
            onChange={(e) => void handleFileChange(e)}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            {uploading ? "Uploading..." : "Upload photo"}
          </Button>
          <span className="text-xs text-muted-foreground">PNG, JPG, WebP, GIF up to 5 MB</span>
        </div>

        {error && (
          <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-destructive">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}
        {status && (
          <p role="status" className="flex items-center gap-1.5 text-xs font-medium text-primary">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{status}</span>
          </p>
        )}
      </div>
    </div>
  );
}
