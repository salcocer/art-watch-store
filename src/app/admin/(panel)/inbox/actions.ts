"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/components/admin/action-form";
import { getDb } from "@/db";
import { messageReplies, messages } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { sendMail } from "@/lib/mail";

export async function reply(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("inbox");
  const id = Number(form.get("id"));
  const body = String(form.get("body") ?? "").trim();
  if (!body) return { error: "Escribe la respuesta." };
  const db = await getDb();
  const [m] = await db.select().from(messages).where(eq(messages.id, id));
  if (!m) return { error: "Mensaje no encontrado." };
  const es = m.locale !== "en";
  const sent = await sendMail({
    to: m.email,
    subject: es ? "Re: tu mensaje a Nanudi" : "Re: your message to Nanudi",
    text: `${body}\n\n— ${admin.name}, Nanudi\n\n> ${m.body.split("\n").join("\n> ")}`,
  }).catch(() => false);
  await db.insert(messageReplies).values({ messageId: id, authorId: admin.id, body, sent });
  await db.update(messages).set({ status: "answered", updatedAt: new Date() }).where(eq(messages.id, id));
  revalidatePath(`/admin/inbox/${id}`);
  revalidatePath("/admin/inbox");
  return { ok: sent ? "Respuesta enviada." : "Respuesta guardada, pero no se ha enviado el email (revisa Ajustes → Sistema)." };
}

export async function setMessageStatus(form: FormData) {
  await requirePermission("inbox");
  const id = Number(form.get("id"));
  const status = String(form.get("status"));
  const spam = form.get("spam");
  const db = await getDb();
  await db
    .update(messages)
    .set({
      ...(status === "new" || status === "answered" || status === "closed" ? { status } : {}),
      ...(spam != null ? { spam: spam === "1" } : {}),
      updatedAt: new Date(),
    })
    .where(eq(messages.id, id));
  revalidatePath(`/admin/inbox/${id}`);
  revalidatePath("/admin/inbox");
}
