"use client";

import { useState, type FormEvent } from "react";

type Triage = {
  nadawca: string;
  temat: string;
  kategoria: string;
  priorytet: string;
  uzasadnienie: string;
  szkic: string;
};

type CardResult = { ok: true; wynik: Triage } | { ok: false; blad: string };

// Formularz misji „Triage poczty” i karty z wynikami.
export default function TriageForm() {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<CardResult[]>([]);
  const [copied, setCopied] = useState<number | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!text.trim()) return setError("Wklej przynajmniej jeden mail.");

    setBusy(true);
    setResults([]);
    try {
      const res = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Nie udało się posortować maili. Spróbuj ponownie.");
        return;
      }
      setResults(data.results ?? []);
    } catch {
      setError("Brak połączenia z serwerem. Sprawdź, czy działa npm run dev.");
    } finally {
      setBusy(false);
    }
  }

  async function copy(index: number, draft: string) {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(index);
      setTimeout(() => setCopied((current) => (current === index ? null : current)), 2000);
    } catch {
      setError("Nie udało się skopiować. Zaznacz szkic myszką i naciśnij Ctrl+C.");
    }
  }

  return (
    <>
      <form className="upload-form" onSubmit={submit}>
        <label>
          Maile
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={"Od: …\nTemat: …\nTreść maila…\n---\nOd: …"}
            rows={14}
          />
        </label>
        <button type="submit" disabled={busy}>
          {busy ? "Agent sortuje…" : "Posortuj"}
        </button>
        {error && <p className="error">{error}</p>}
      </form>

      {results.length > 0 && (
        <div className="triage-cards">
          {results.map((card, index) =>
            card.ok ? (
              <article key={index} className={`triage-card prio-${card.wynik.priorytet}`}>
                <h2>
                  {index + 1}. {card.wynik.temat}
                </h2>
                <p className="small">{card.wynik.nadawca}</p>
                <div className="labels">
                  <span className="label">{card.wynik.kategoria}</span>
                  <span className="label prio">priorytet: {card.wynik.priorytet}</span>
                </div>
                <p className="muted">{card.wynik.uzasadnienie}</p>
                <pre className="draft">{card.wynik.szkic}</pre>
                <button type="button" className="ghost" onClick={() => copy(index, card.wynik.szkic)}>
                  {copied === index ? "Skopiowano ✓" : "Kopiuj szkic"}
                </button>
              </article>
            ) : (
              <article key={index} className="triage-card">
                <h2>{index + 1}. Mail nieprzetworzony</h2>
                <p className="error">{card.blad}</p>
              </article>
            ),
          )}
        </div>
      )}
    </>
  );
}
