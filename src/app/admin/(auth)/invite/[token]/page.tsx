import { and, eq, gt, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import { getDb } from "@/db";
import { adminInvites } from "@/db/schema";
import { sha256 } from "@/lib/admin/crypto";
import { InviteForm } from "./invite-form";

export const metadata: Metadata = { title: "Invitación" };

const ROLE = { owner: "propietario", workshop: "taller", support: "atención al cliente" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = await getDb();
  const [invite] = await db
    .select()
    .from(adminInvites)
    .where(and(eq(adminInvites.id, sha256(token)), isNull(adminInvites.usedAt), gt(adminInvites.expiresAt, new Date())));

  return (
    <main className="a-auth">
      <div className="a-card">
        {invite ? (
          <>
            <h1>Únete al equipo de Nanudi</h1>
            <p>
              Te han invitado como <strong>{ROLE[invite.role]}</strong> con el email {invite.email}. Elige una contraseña y después activa la verificación en dos pasos.
            </p>
            <InviteForm token={token} name={invite.name} />
          </>
        ) : (
          <>
            <h1>Invitación no válida</h1>
            <p>Esta invitación ya se ha usado o ha caducado. Pide a la persona propietaria que te envíe una nueva.</p>
          </>
        )}
      </div>
    </main>
  );
}
