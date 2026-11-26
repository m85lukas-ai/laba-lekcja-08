import { z } from "zod";

// ============================================================
// MISJA „PORÓWNANIE TRZECH FIRM” — krok 2: układanie notatek w tabelę.
// Model zwraca wynik w ustalonych polach, a serwer to sprawdza.
// ============================================================

export const NO_DATA = "brak danych";

export const comparisonSchema = z.object({
  wiersze: z
    .array(
      z.object({
        kryterium: z.string().describe("Kryterium dokładnie tak, jak podał użytkownik"),
        wartosci: z
          .array(z.string())
          .describe(`Trzy wartości: dla firmy 1, 2 i 3 w tej kolejności. Gdy brak informacji: "${NO_DATA}"`),
      }),
    )
    .describe("Jeden wiersz na każde kryterium, w kolejności podanej przez użytkownika"),
  rekomendacja: z.object({
    firma: z.string().describe(`Nazwa polecanej firmy albo "${NO_DATA}", gdy nie ma podstaw do wyboru`),
    uzasadnienie: z.string().describe("Jedno zdanie uzasadnienia, oparte na wartościach z tabeli"),
  }),
});

export type ComparisonOutput = z.infer<typeof comparisonSchema>;

export const COMPARISON_TABLE_INSTRUCTIONS = `
Dostajesz notatki z wyszukiwania w internecie o trzech firmach lub produktach i listę kryteriów.
Ułóż je w tabelę porównawczą.

Zasady:
- Każdą firmę oceniasz według tych samych kryteriów.
- Wartości bierzesz WYŁĄCZNIE z notatek. Gdy w notatkach nie ma informacji, wpisz dokładnie "${NO_DATA}".
  Nie zgaduj, nie szacuj i nie wpisuj zera w miejsce braku.
- Wartości krótkie: liczba z jednostką albo kilka słów.
- Rekomendacja wynika z tabeli. Uzasadnienie to jedno zdanie po polsku.
`.trim();

// Kryteria wpisane po przecinku -> lista bez pustych i bez powtórzeń.
export function parseCriteria(text: string): string[] {
  const seen = new Set<string>();
  return text
    .split(",")
    .map((c) => c.trim())
    .filter((c) => c && !seen.has(c.toLowerCase()) && seen.add(c.toLowerCase()));
}
