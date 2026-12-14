import { Briefcase, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface WorkDraft {
  company: string;
  role: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

interface WorkExperienceFieldsProps {
  items: WorkDraft[];
  onChange: (next: WorkDraft[]) => void;
  errors?: Record<string, string>;
  idPrefix?: string;
}

export function WorkExperienceFields({
  items,
  onChange,
  errors = {},
  idPrefix = "work",
}: WorkExperienceFieldsProps) {
  function updateAt(idx: number, patch: Partial<WorkDraft>) {
    onChange(items.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Briefcase className="h-4 w-4 text-primary" aria-hidden="true" />
          <span className="text-sm font-semibold text-foreground">Work Experience</span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            onChange([...items, { company: "", role: "", startDate: "", endDate: "", isCurrent: true }])
          }
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add experience
        </Button>
      </div>

      {items.length === 0 && (
        <p className="text-xs text-muted-foreground">No work experience added yet (optional for students).</p>
      )}

      {items.map((item, idx) => (
        <div key={idx} className="space-y-3 rounded-xl border border-border bg-background/50 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Experience #{idx + 1}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`Remove experience ${idx + 1}`}
              onClick={() => onChange(items.filter((_, i) => i !== idx))}
              className="h-8 text-destructive hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor={`${idPrefix}-comp-${idx}`}>Company</Label>
              <Input
                id={`${idPrefix}-comp-${idx}`}
                value={item.company}
                placeholder="Acme Corp"
                onChange={(e) => updateAt(idx, { company: e.target.value })}
              />
              {errors[`workExperience.${idx}.company`] && (
                <p className="text-xs text-destructive">{errors[`workExperience.${idx}.company`]}</p>
              )}
            </div>

            <div className="space-y-1">
              <Label htmlFor={`${idPrefix}-role-${idx}`}>Role</Label>
              <Input
                id={`${idPrefix}-role-${idx}`}
                value={item.role}
                placeholder="Software Engineer"
                onChange={(e) => updateAt(idx, { role: e.target.value })}
              />
              {errors[`workExperience.${idx}.role`] && (
                <p className="text-xs text-destructive">{errors[`workExperience.${idx}.role`]}</p>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor={`${idPrefix}-start-${idx}`}>Start date</Label>
              <Input
                id={`${idPrefix}-start-${idx}`}
                type="date"
                value={item.startDate}
                onChange={(e) => updateAt(idx, { startDate: e.target.value })}
              />
              {errors[`workExperience.${idx}.startDate`] && (
                <p className="text-xs text-destructive">{errors[`workExperience.${idx}.startDate`]}</p>
              )}
            </div>

            <div className="space-y-1">
              <Label htmlFor={`${idPrefix}-end-${idx}`}>End date</Label>
              <Input
                id={`${idPrefix}-end-${idx}`}
                type="date"
                disabled={item.isCurrent}
                value={item.isCurrent ? "" : item.endDate}
                onChange={(e) => updateAt(idx, { endDate: e.target.value })}
              />
              {errors[`workExperience.${idx}.endDate`] && (
                <p className="text-xs text-destructive">{errors[`workExperience.${idx}.endDate`]}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              id={`${idPrefix}-current-${idx}`}
              type="checkbox"
              checked={item.isCurrent}
              className="h-4 w-4 accent-primary"
              onChange={(e) => updateAt(idx, { isCurrent: e.target.checked })}
            />
            <Label htmlFor={`${idPrefix}-current-${idx}`} className="font-normal">
              Currently working here
            </Label>
          </div>
        </div>
      ))}
    </div>
  );
}
