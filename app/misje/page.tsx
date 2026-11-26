import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { MISSIONS } from "@/lib/missions";
import MissionRunner from "../components/MissionRunner";

// Strona misji: wybierasz misję, wypełniasz pola, agent przygotowuje wynik.
async function Gate() {
  await connection();
  // Najpierw sesja. Bez zalogowanej osoby — strona logowania.
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  // Do przeglądarki wysyłamy tylko to, co potrzebne do formularza (bez instrukcji dla modelu).
  const missions = MISSIONS.map(({ id, nazwa, opis, pola }) => ({ id, nazwa, opis, pola }));

  return (
    <div className="card">
      <header>
        <h1>Misje</h1>
        <nav className="nav">
          <Link href="/">← Wróć do czatu</Link>
        </nav>
      </header>
      <p className="muted">
        Misja to zadanie od danych wejściowych do gotowego wyniku. Agent niczego nie wysyła — wynik czytasz
        i sprawdzasz Ty.
      </p>
      <MissionRunner missions={missions} />
    </div>
  );
}

export default function MissionsPage() {
  return (
    <main className="app">
      <Suspense fallback={<p className="muted">Ładowanie…</p>}>
        <Gate />
      </Suspense>
    </main>
  );
}
