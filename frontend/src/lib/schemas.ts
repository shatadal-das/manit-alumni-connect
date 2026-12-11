import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80, "Name is too long"),
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  passoutYear: z.coerce
    .number({ message: "Enter your MANIT MCA passout year" })
    .int("Passout year must be a whole number")
    .min(1980, "Passout year must be 1980 or later")
    .max(2035, "Passout year must be 2035 or earlier"),
});

export const educationItemSchema = z.object({
  institution: z.string().trim().min(2, "Institution is required"),
  degree: z.string().trim().min(2, "Degree is required"),
  field: z.string().trim().optional(),
  startYear: z.coerce
    .number({ message: "Start year is required" })
    .int()
    .min(1960, "Invalid start year")
    .max(2035, "Invalid start year"),
  endYear: z
    .union([z.literal(""), z.coerce.number().int().min(1960).max(2040)])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v)),
});

export const workExperienceItemSchema = z
  .object({
    company: z.string().trim().min(2, "Company is required"),
    role: z.string().trim().min(2, "Role is required"),
    startDate: z.string().trim().min(1, "Start date is required"),
    endDate: z.string().trim().optional(),
    isCurrent: z.boolean(),
  })
  .refine((data) => data.isCurrent || Boolean(data.endDate && data.endDate.length > 0), {
    message: "End date is required unless currently working here",
    path: ["endDate"],
  });

export const socialLinksSchema = z.object({
  leetcode: z.string().trim().max(200, "Too long"),
  linkedin: z.string().trim().max(200, "Too long"),
  github: z.string().trim().max(200, "Too long"),
  xHandle: z.string().trim().max(100, "Too long"),
});

export const profileEditorSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80, "Name is too long"),
  passoutYear: z.coerce
    .number({ message: "Enter your MANIT MCA passout year" })
    .int("Passout year must be a whole number")
    .min(1980, "Passout year must be 1980 or later")
    .max(2035, "Passout year must be 2035 or earlier"),
  bio: z.string().trim().max(500, "Bio cannot exceed 500 characters"),
  isAnonymous: z.boolean(),
  education: z.array(educationItemSchema),
  workExperience: z.array(workExperienceItemSchema),
  socialLinks: socialLinksSchema,
});

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type ProfileEditorValues = z.infer<typeof profileEditorSchema>;
