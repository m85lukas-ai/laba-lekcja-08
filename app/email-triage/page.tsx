import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import TriageForm from "../components/TriageForm";

// Misja „Triage poczty”: wklejasz maile, agent sortuje je i przygotowuje szkice odpowiedzi.
async function Gate() {
  await connection();
  // Najpierw sesja. Bez zalogowanej osoby — strona logowania.
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="card">
      <header>
        <h1>Triage poczty</h1>
        <nav className="nav">
          <Link href="/">← Wróć do czatu</Link>
        </nav>
      </header>
      <p className="muted">
        Wklej maile i oddziel je linią z samymi trzema myślnikami (---). Agent nada każdemu kategorię i
        priorytet oraz przygotuje szkic odpowiedzi. Niczego nie wysyła — szkice czytasz i zatwierdzasz Ty.
      </p>
      <TriageForm />
    </div>
  );
}

export default function EmailTriagePage() {
  return (
    <main className="app">
      <Suspense fallback={<p className="muted">Ładowanie…</p>}>
        <Gate />
      </Suspense>
    </main>
  );
}
