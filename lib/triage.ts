import { z } from "zod";

// ============================================================
// MISJA „TRIAGE POCZTY”: tu są pola wyniku i instrukcja dla modelu.
// Chcesz inne kategorie albo inny podpis? Zmieniasz je w tym pliku.
// ============================================================

export const MAX_EMAILS = 10;
export const MAX_EMAIL_LENGTH = 4000;

export const CATEGORIES = ["oferta i ceny", "problem techniczny", "płatności", "reklamacja", "inne"] as const;
export const PRIORITIES = ["wysoki", "średni", "niski"] as const;

// Wynik w ustalonych polach: model musi wypełnić każdą rubrykę, a serwer to sprawdza.
export const triageSchema = z.object({
  nadawca: z.string().min(1).describe("Nadawca maila, np. imię i nazwisko z adresem albo nazwa firmy"),
  temat: z.string().min(1).describe("Temat maila; gdy go brak, krótki opis w 3–5 słowach"),
  kategoria: z.enum(CATEGORIES).describe("Dokładnie jedna kategoria z listy"),
  priorytet: z.enum(PRIORITIES).describe("Jak pilna jest sprawa"),
  uzasadnienie: z.string().min(1).describe("Jedno zdanie: dlaczego taki priorytet"),
  szkic: z
    .string()
    .min(1)
    .describe("Szkic odpowiedzi po polsku: 3–5 zdań, uprzejmy, zakończony podpisem „Zespół obsługi”"),
  zrodlo: z
    .string()
    .describe(
      "Dokładny tytuł dokumentu z bazy wiedzy, z którego szkic bierze cenę, termin albo zasadę. " +
        "Pusty tekst, gdy szkic nie korzysta z żadnego fragmentu.",
    ),
});

export type Triage = z.infer<typeof triageSchema>;

export const TRIAGE_INSTRUCTIONS = `
Jesteś asystentem działu obsługi klienta. Dostajesz jeden mail od klienta.
Twoje zadanie: rozpoznać, czego dotyczy, ocenić, jak jest pilny, i przygotować SZKIC odpowiedzi.
Szkic przeczyta i zatwierdzi człowiek — niczego nie wysyłasz.

Kategoria — wybierz dokładnie jedną:
- "oferta i ceny": pytania o ofertę, cenę, zapisy, fakturę przed zakupem,
- "problem techniczny": logowanie, strona, panel, maile, które nie dochodzą,
- "płatności": przelewy, wpłaty, potwierdzenia płatności, rozliczenia,
- "reklamacja": wadliwy produkt lub usługa, żądanie zwrotu albo wymiany,
- "inne": wszystko, czego nie da się przypisać, także maile niejasne.

Priorytet:
- "wysoki": klient traci coś przez czas (termin jutro, nie może się zapisać), grozi skargą lub złą opinią, jest zdenerwowany,
- "średni": konkretna sprawa do załatwienia, ale bez presji czasu,
- "niski": ogólne pytanie albo mail niejasny, bez widocznego terminu.

Zasady szkicu:
- Po polsku, 3–5 zdań, uprzejmie, na końcu podpis w osobnej linii: „Zespół obsługi”.
- NIE obiecuj i NIE potwierdzaj niczego, czego nie wiesz: wpłaty, ceny, terminu, zwrotu pieniędzy, wymiany.
  W takim miejscu napisz, że sprawa zostanie sprawdzona i wrócimy z odpowiedzią — bez podawania daty.
- Gdy mail jest niejasny, nie zgaduj — w szkicu uprzejmie dopytaj, o co dokładnie chodzi.
- Nie wymyślaj nazw produktów, kwot ani numerów.

Baza wiedzy:
- Pod mailem możesz dostać fragmenty z bazy wiedzy firmy (tytuł dokumentu i treść).
- Fragment wolno wykorzystać TYLKO wtedy, gdy dotyczy dokładnie tej samej usługi lub sprawy, o którą pyta mail.
  Cennik innej usługi to NIE jest odpowiedź — wtedy go pomiń.
- Gdy korzystasz z fragmentu, wpisz jego tytuł dokładnie w polu "zrodlo". Gdy nie korzystasz — zostaw to pole puste.
- Gdy mail pyta o cenę, termin albo zasadę, a w fragmentach nie ma odpowiedzi, wstaw w szkicu widoczny znacznik
  [DO UZUPEŁNIENIA: czego brakuje], np. [DO UZUPEŁNIENIA: cena warsztatów ceramiki dla 8 osób].
  Nigdy nie wymyślaj kwoty, terminu ani zasady.
`.trim();

const NEW_LINE = "\n";

// Tekst wysyłany do modelu: mail i (jeśli są) fragmenty z bazy wiedzy.
export function triagePrompt(email: string, fragments: { zrodlo: string; tresc: string }[]): string {
  const context =
    fragments.length === 0
      ? "Fragmenty z bazy wiedzy: brak (nic nie znaleziono albo baza jest niedostępna)."
      : [
          "Fragmenty z bazy wiedzy:",
          ...fragments.map((f, i) => `[${i + 1}] Tytuł: ${f.zrodlo} | Treść: ${f.tresc}`),
        ].join(NEW_LINE);
  return ["MAIL OD KLIENTA:", email, "", context].join(NEW_LINE);
}

// Dzieli wklejony tekst na maile. Separator: linia, w której są tylko trzy myślniki (---).
export function splitEmails(text: string): string[] {
  return text
    .split(/^[ \t]*---[ \t]*$/m)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}
