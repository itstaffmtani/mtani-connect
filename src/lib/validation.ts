import { z } from "zod";

const emailList = z
  .string()
  .optional()
  .default("")
  .transform((v) =>
    Array.from(
      new Set(
        v
          .split(/[\s,;]+/)
          .map((e) => e.trim().toLowerCase())
          .filter(Boolean),
      ),
    ),
  )
  .pipe(z.array(z.email("Ada email peserta yang tidak valid")).max(200, "Maksimal 200 email peserta"));

export const NewBookingSchema = z.object({
  title: z.string().trim().min(3, "Nama meeting minimal 3 karakter").max(120),
  organizerName: z.string().trim().min(2, "Nama pembuat minimal 2 karakter").max(80),
  contact: z.string().trim().min(5, "Isi kontak (WA / email) yang bisa dihubungi").max(100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid"),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Jam mulai tidak valid"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "Jam selesai tidak valid"),
  participantEmails: emailList,
  accessCode: z.string().optional(),
});

export type NewBookingInput = z.infer<typeof NewBookingSchema>;

export const PreviewSchema = NewBookingSchema.pick({ date: true, startTime: true, endTime: true });

export function firstZodMessage(err: z.ZodError): string {
  return err.issues[0]?.message ?? "Input tidak valid";
}
