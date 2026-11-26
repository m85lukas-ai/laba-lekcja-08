import { Output, generateText, isStepCount } from "ai";
import { getCurrentUser } from "@/lib/auth";
import { COMPARISON_TABLE_INSTRUCTIONS, NO_DATA, comparisonSchema, parseCriteria } from "@/lib/comparison";
import { findMission, type Mission } from "@/lib/missions";
import { chatModel, isModelConfigured, webSearchTool } from "@/lib/model";
import { MAX_STEPS } from "@/lib/tools";

export const maxDuration = 60;

type Source = { url: string; title: string };

// Endpoint misji: wybiera misję po id, sprawdza pola formularza i uruchamia agenta.
// Niczego nie zapisuje w bazie i niczego nie wysyła — wynik to tekst do przeczytania.
export async function POST(req: Request) {
  // 1. Najpierw sesja. Bez zalogowanej osoby nie wołamy modelu.
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Brak dostępu. Zaloguj się." }, { status: 401 });
  }

  if (!isModelConfigured()) {
    return Response.json({ error: "Brak OPENROUTER_API_KEY w konfiguracji." }, { status: 500 });
  }

  // 2. Która misja i czy pola są wypełnione poprawnie.
  const body = await req.json().catch(() => null);
  const mission = findMission(body?.misja);
  if (!mission) {
    return Response.json({ error: "Nie ma takiej misji." }, { status: 400 });
  }

  const dane: Record<string, string> = {};
  for (const field of mission.pola) {
    const raw = body?.dane?.[field.name];
    const value = typeof raw === "string" ? raw.trim() : "";
    if (!value) {
      return Response.json({ error: `Uzupełnij pole „${field.label}”.` }, { status: 400 });
    }
    if (value.length > field.maxLength) {
      return Response.json(
        { error: `Pole „${field.label}” jest za długie (limit ${field.maxLength} znaków).` },
        { status: 400 },
      );
    }
    dane[field.name] = value;
  }
  const problem = mission.sprawdz?.(dane);
  if (problem) {
    return Response.json({ error: problem }, { status: 400 });
  }

  // 3. Agent pracuje. Cała misja (wszystkie kroki) ma najwyżej 55 sekund.
  const signal = AbortSignal.timeout(55_000);
  try {
    const research = await gather(mission, dane, signal);

    if (mission.wynik === "raport") {
      if (!research.tekst) {
        return Response.json({ error: "Agent nie przygotował wyniku. Uruchom misję jeszcze raz." }, { status: 502 });
      }
      // Misja bez internetu nie ma źródeł — wtedy nie pokazujemy tej sekcji wcale.
      const zrodla = mission.narzedzia === "internet" ? research.zrodla : null;
      return Response.json({ rodzaj: "raport", tekst: research.tekst, zrodla });
    }

    // Tabela: krok 2 — notatki z kroku 1 układamy w ustalone pola.
    const firmy = [dane.firma1, dane.firma2, dane.firma3];
    const kryteria = parseCriteria(dane.kryteria);
    const { output } = await generateText({
      model: chatModel(),
      instructions: COMPARISON_TABLE_INSTRUCTIONS,
      prompt: [
        `Firmy (w tej kolejności): ${firmy.map((f, i) => `${i + 1}) ${f}`).join(", ")}`,
        `Kryteria (w tej kolejności): ${kryteria.join("; ")}`,
        "",
        "NOTATKI Z WYSZUKIWANIA:",
        research.tekst || "(brak notatek — wyszukiwanie nic nie zwróciło)",
      ].join("\n"),
      output: Output.object({ schema: comparisonSchema }),
      abortSignal: signal,
    });

    // Modelowi nie ufamy na słowo: sprawdzamy kształt i sami pilnujemy wierszy i kolumn.
    const checked = comparisonSchema.safeParse(output);
    if (!checked.success) {
      return Response.json({ error: "Model zwrócił tabelę w złym formacie. Uruchom misję jeszcze raz." }, { status: 502 });
    }
    const wiersze = kryteria.map((kryterium, index) => {
      const row =
        checked.data.wiersze.find((w) => w.kryterium.trim().toLowerCase() === kryterium.toLowerCase()) ??
        checked.data.wiersze[index];
      const wartosci = firmy.map((_, i) => row?.wartosci[i]?.trim() || NO_DATA);
      return { kryterium, wartosci };
    });

    return Response.json({
      rodzaj: "tabela",
      firmy,
      wiersze,
      rekomendacja: checked.data.rekomendacja,
      zrodla: research.zrodla,
    });
  } catch (error) {
    console.error(`Misja ${mission.id}:`, error);
    const timeout = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return Response.json(
      {
        error: timeout
          ? "Misja trwała za długo i została przerwana. Spróbuj ponownie albo zawęź temat."
          : "Misja się nie udała. Spróbuj ponownie za chwilę.",
      },
      { status: 502 },
    );
  }
}

// Krok 1 każdej misji: agent pracuje z narzędziami i pisze tekst.
// Źródła bierzemy z wyników wyszukiwania, a nie z tekstu modelu — tych adresów model nie wymyślił.
async function gather(mission: Mission, dane: Record<string, string>, signal: AbortSignal) {
  const result = await generateText({
    model: chatModel(),
    instructions: mission.instrukcja,
    prompt: mission.zadanie(dane),
    tools: mission.narzedzia === "internet" ? { wyszukiwanie: webSearchTool() } : {},
    stopWhen: isStepCount(MAX_STEPS),
    abortSignal: signal,
  });

  const seen = new Set<string>();
  const zrodla: Source[] = [];
  for (const source of result.sources) {
    if (source.sourceType !== "url" || seen.has(source.url)) continue;
    seen.add(source.url);
    zrodla.push({ url: source.url, title: source.title || source.url });
  }
  return { tekst: result.text.trim(), zrodla };
}
