import { z } from "zod"

// Shared by the login form (browser) and the sign-in action (server).
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "أدخلي بريدكِ الإلكتروني.")
    .pipe(z.email("اكتبي بريداً إلكترونياً صحيحاً.")),
  password: z.string().min(1, "أدخلي كلمة المرور.").max(200, "كلمة المرور أطول من المسموح."),
})

export type LoginValues = z.infer<typeof loginSchema>
