import { generateText, isStepCount } from "ai";
import { getCurrentUser } from "@/lib/auth";
import { findMission } from "@/lib/missions";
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

  // 3. Agent pracuje. Limit kroków jak w czacie, żeby misja na pewno się skończyła.
  try {
    const result = await generateText({
      model: chatModel(),
      instructions: mission.instrukcja,
      prompt: mission.zadanie(dane),
      tools: mission.narzedzia === "internet" ? { wyszukiwanie: webSearchTool() } : {},
      stopWhen: isStepCount(MAX_STEPS),
      abortSignal: AbortSignal.timeout(55_000),
    });

    // Źródła bierzemy z wyników wyszukiwania, a nie z tekstu modelu — tych adresów model nie wymyślił.
    const seen = new Set<string>();
    const zrodla: Source[] = [];
    for (const source of result.sources) {
      if (source.sourceType !== "url" || seen.has(source.url)) continue;
      seen.add(source.url);
      zrodla.push({ url: source.url, title: source.title || source.url });
    }

    if (!result.text.trim()) {
      return Response.json({ error: "Agent nie przygotował wyniku. Uruchom misję jeszcze raz." }, { status: 502 });
    }
    return Response.json({ tekst: result.text.trim(), zrodla });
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
