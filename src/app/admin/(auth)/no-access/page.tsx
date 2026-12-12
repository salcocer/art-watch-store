import Link from "next/link";

export default function NoAccessPage() {
  return (
    <main className="a-auth">
      <div className="a-card">
        <h1>Sin acceso</h1>
        <p>Tu rol no permite abrir esta sección. Si la necesitas, pide a la persona propietaria que cambie tu rol.</p>
        <Link className="a-btn" href="/admin">
          Volver al inicio
        </Link>
      </div>
    </main>
  );
}
