import { z } from "zod";

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Tell us your name.").max(80),
  email: z.email("That doesn't look like an email address.").max(255),
  password: z
    .string()
    .min(8, "Use at least 8 characters.")
    .max(200, "That password is too long."),
});

export const loginSchema = z.object({
  email: z.email("That doesn't look like an email address.").max(255),
  password: z.string().min(1, "Enter your password."),
});

export const createProjectSchema = z.object({
  name: z.string().trim().min(1, "Give the project a name.").max(120),
  websiteUrl: z.string().trim().min(1, "Enter a website URL.").max(2000),
  description: z
    .string()
    .trim()
    .min(10, "Describe what you want to build in a sentence or two.")
    .max(2000),
  targetCustomer: z.string().trim().max(500).default(""),
});

export const chatSchema = z.object({
  instruction: z
    .string()
    .trim()
    .min(2, "Type an instruction.")
    .max(1000, "Keep instructions under 1000 characters."),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
