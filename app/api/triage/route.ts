import { Output, generateText } from "ai";
import { getCurrentUser } from "@/lib/auth";
import { chatModel, isModelConfigured } from "@/lib/model";
import {
  MAX_EMAILS,
  MAX_EMAIL_LENGTH,
  TRIAGE_INSTRUCTIONS,
  splitEmails,
  triageSchema,
  type Triage,
} from "@/lib/triage";

export const maxDuration = 60;

type CardResult = { ok: true; wynik: Triage } | { ok: false; blad: string };

// Misja „Triage poczty”: każdy mail osobno trafia do modelu i wraca w ustalonych polach.
// Endpoint niczego nie wysyła — zwraca tylko szkice do przeczytania przez człowieka.
export async function POST(req: Request) {
  // 1. Najpierw sesja. Bez zalogowanej osoby nie wołamy modelu.
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Brak dostępu. Zaloguj się." }, { status: 401 });
  }

  if (!isModelConfigured()) {
    return Response.json({ error: "Brak OPENROUTER_API_KEY w konfiguracji." }, { status: 500 });
  }

  // 2. Sprawdzamy dane wejściowe.
  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text : "";
  const emails = splitEmails(text);

  if (emails.length === 0) {
    return Response.json({ error: "Wklej przynajmniej jeden mail." }, { status: 400 });
  }
  if (emails.length > MAX_EMAILS) {
    return Response.json(
      { error: `Za dużo maili: ${emails.length}. Naraz można posortować najwyżej ${MAX_EMAILS}.` },
      { status: 400 },
    );
  }

  // 3. Każdy mail osobnym wywołaniem modelu, równolegle. Błąd jednego nie psuje pozostałych.
  const results = await Promise.all(emails.map(triageOne));
  return Response.json({ results });
}

async function triageOne(email: string): Promise<CardResult> {
  if (email.length > MAX_EMAIL_LENGTH) {
    return { ok: false, blad: `Ten mail jest za długi (limit ${MAX_EMAIL_LENGTH} znaków).` };
  }
  try {
    const { output } = await generateText({
      model: chatModel(),
      instructions: TRIAGE_INSTRUCTIONS,
      prompt: email,
      output: Output.object({ schema: triageSchema }),
    });

    // Modelowi nie ufamy na słowo — sprawdzamy pola jeszcze raz na serwerze.
    const checked = triageSchema.safeParse(output);
    if (!checked.success) {
      return { ok: false, blad: "Model zwrócił wynik w złym formacie. Kliknij „Posortuj” jeszcze raz." };
    }
    return { ok: true, wynik: checked.data };
  } catch (error) {
    console.error("Triage maila:", error);
    return { ok: false, blad: "Nie udało się przetworzyć tego maila. Kliknij „Posortuj” jeszcze raz." };
  }
}
