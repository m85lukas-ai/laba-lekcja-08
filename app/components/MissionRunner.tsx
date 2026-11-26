"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import type { MissionField } from "@/lib/missions";

type MissionInfo = { id: string; nazwa: string; opis: string; pola: MissionField[] };
type Source = { url: string; title: string };
type Result =
  | { rodzaj: "raport"; tekst: string; zrodla: Source[] | null }
  | {
      rodzaj: "tabela";
      firmy: string[];
      wiersze: { kryterium: string; wartosci: string[] }[];
      rekomendacja: { firma: string; uzasadnienie: string };
      zrodla: Source[];
    };

// Zamienia tekst raportu na nagłówki, listy i akapity.
// Model pisze nagłówki jako "## …" i punkty jako "- …".
function renderReport(text: string): ReactNode[] {
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) {
      blocks.push(
        <ul key={`l${blocks.length}`}>
          {list.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#")) {
      flush();
      blocks.push(<h3 key={`h${blocks.length}`}>{line.replace(/^#+\s*/, "").replace(/\*\*/g, "")}</h3>);
    } else if (/^[-*•]\s+/.test(line)) {
      list.push(line.replace(/^[-*•]\s+/, "").replace(/\*\*/g, ""));
    } else {
      flush();
      blocks.push(<p key={`p${blocks.length}`}>{line.replace(/\*\*/g, "")}</p>);
    }
  }
  flush();
  return blocks;
}

export default function MissionRunner({ missions }: { missions: MissionInfo[] }) {
  const [activeId, setActiveId] = useState(missions[0]?.id ?? "");
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  const mission = missions.find((m) => m.id === activeId);

  function choose(id: string) {
    if (busy) return;
    setActiveId(id);
    setValues({});
    setError("");
    setResult(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!mission) return;
    setError("");
    const empty = mission.pola.find((field) => !(values[field.name] ?? "").trim());
    if (empty) return setError(`Uzupełnij pole „${empty.label}”.`);

    setBusy(true);
    setResult(null);
    try {
      const res = await fetch("/api/misje", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ misja: mission.id, dane: values }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Misja się nie udała. Spróbuj ponownie.");
        return;
      }
      setResult(data);
    } catch {
      setError("Brak połączenia z serwerem. Sprawdź, czy działa npm run dev.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="tabs">
        {missions.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`tab${m.id === activeId ? " active" : ""}`}
            onClick={() => choose(m.id)}
            disabled={busy}
          >
            {m.nazwa}
          </button>
        ))}
      </div>

      {mission && (
        <form className="upload-form" onSubmit={submit}>
          <p className="muted">{mission.opis}</p>
          {mission.pola.map((field) => (
            <label key={field.name}>
              {field.label}
              {field.multiline ? (
                <textarea
                  value={values[field.name] ?? ""}
                  onChange={(e) => setValues({ ...values, [field.name]: e.target.value })}
                  placeholder={field.placeholder}
                  maxLength={field.maxLength}
                  rows={10}
                />
              ) : (
                <input
                  value={values[field.name] ?? ""}
                  onChange={(e) => setValues({ ...values, [field.name]: e.target.value })}
                  placeholder={field.placeholder}
                  maxLength={field.maxLength}
                />
              )}
            </label>
          ))}
          <button type="submit" disabled={busy}>
            {busy ? "Agent pracuje…" : "Uruchom misję"}
          </button>
          {error && <p className="error">{error}</p>}
        </form>
      )}

      {result && (
        <section className="mission-result">
          {result.rodzaj === "raport" && renderReport(result.tekst)}
          {result.rodzaj === "tabela" && (
            <>
              <div className="table-wrap">
                <table className="comparison">
                  <thead>
                    <tr>
                      <th>Kryterium</th>
                      {result.firmy.map((firma) => (
                        <th key={firma}>{firma}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.wiersze.map((row) => (
                      <tr key={row.kryterium}>
                        <th>{row.kryterium}</th>
                        {row.wartosci.map((value, i) => (
                          <td key={i} className={value === "brak danych" ? "muted" : undefined}>
                            {value}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h3>Rekomendacja</h3>
              <p>
                <strong>{result.rekomendacja.firma}</strong> — {result.rekomendacja.uzasadnienie}
              </p>
            </>
          )}
          {result.zrodla && <h3>Źródła</h3>}
          {!result.zrodla ? null : result.zrodla.length > 0 ? (
            <ol>
              {result.zrodla.map((source) => (
                <li key={source.url}>
                  <a href={source.url} target="_blank" rel="noreferrer">
                    {source.title}
                  </a>
                </li>
              ))}
            </ol>
          ) : (
            <p className="muted">Wyszukiwanie nie zwróciło żadnych stron — raport nie ma źródeł.</p>
          )}
        </section>
      )}
    </>
  );
}
