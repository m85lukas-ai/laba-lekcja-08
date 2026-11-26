// ============================================================
// MISJE: jedno miejsce, w którym dopisujesz kolejne misje.
// Każda misja ma: nazwę, opis, pola formularza i instrukcję dla modelu.
// Ten plik czyta też strona /misje (bez instrukcji), więc nie ma tu nic tajnego ani serwerowego.
// ============================================================

export type MissionField = {
  name: string; // nazwa pola w danych wysyłanych do serwera
  label: string; // napis nad polem
  placeholder?: string;
  maxLength: number;
  multiline?: boolean; // true = duże pole tekstowe
};

export type Mission = {
  id: string;
  nazwa: string;
  opis: string;
  pola: MissionField[];
  narzedzia: "internet" | "brak";
  // "raport" = tekst z sekcjami; "tabela" = porównanie w ustalonych polach (lib/comparison.ts).
  wynik: "raport" | "tabela";
  instrukcja: string; // instrukcja (prompt) misji
  // Zamienia wypełnione pola na tekst zadania dla modelu.
  zadanie: (dane: Record<string, string>) => string;
  // Dodatkowe sprawdzenie danych; zwraca komunikat błędu albo null, gdy wszystko w porządku.
  sprawdz?: (dane: Record<string, string>) => string | null;
};

function countCriteria(text: string): number {
  return new Set(
    text
      .split(",")
      .map((c) => c.trim().toLowerCase())
      .filter(Boolean),
  ).size;
}

export const MISSIONS: Mission[] = [
  {
    id: "raport",
    nazwa: "Raport",
    opis: "Wpisz temat — agent poszuka w internecie i napisze krótki raport ze źródłami.",
    pola: [
      {
        name: "temat",
        label: "Temat raportu",
        placeholder: "np. Jak małe firmy w Polsce używają agentów AI do obsługi klienta",
        maxLength: 200,
      },
    ],
    narzedzia: "internet",
    wynik: "raport",
    instrukcja: `
Jesteś analitykiem. Przygotowujesz krótki raport po polsku na zadany temat.
Najpierw użyj wyszukiwania w internecie, potem pisz raport WYŁĄCZNIE na podstawie znalezionych stron.

Raport ma dokładnie trzy sekcje, w tej kolejności, z nagłówkami zaczynającymi się od "## ":
## Podsumowanie
(dokładnie 3 zdania)
## Najważniejsze informacje
(4–6 punktów, każdy w osobnej linii zaczynającej się od "- ")
## Wnioski
(2–3 punkty, każdy w osobnej linii zaczynającej się od "- ")

Zasady:
- NIE pisz sekcji ze źródłami i nie wpisuj adresów stron — listę źródeł dołączy serwer.
- Nie wymyślaj liczb, nazw ani faktów. Czego nie znalazłeś, tego nie piszesz.
- Gdy wyszukiwanie nic nie zwróciło, napisz to wprost w Podsumowaniu.
- Bez wstępów i bez zwrotów do czytelnika — od razu pierwszy nagłówek.
`.trim(),
    zadanie: (dane) => `Temat raportu: ${dane.temat}`,
  },
  {
    id: "porownanie",
    nazwa: "Porównanie trzech firm",
    opis: "Wpisz trzy firmy lub produkty i kryteria — agent poszuka w internecie i pokaże tabelę z rekomendacją.",
    pola: [
      { name: "firma1", label: "Firma 1", placeholder: "np. Duolingo", maxLength: 80 },
      { name: "firma2", label: "Firma 2", placeholder: "np. Babbel", maxLength: 80 },
      { name: "firma3", label: "Firma 3", placeholder: "np. Busuu", maxLength: 80 },
      {
        name: "kryteria",
        label: "Kryteria (po przecinku, od 2 do 5)",
        placeholder: "np. cena miesięczna w Polsce, liczba języków, czy jest wersja darmowa",
        maxLength: 300,
      },
    ],
    narzedzia: "internet",
    wynik: "tabela",
    // Krok 1: zebranie informacji ze źródłami. Krok 2 (układanie w tabelę) jest w lib/comparison.ts.
    instrukcja: `
Jesteś analitykiem. Zbierasz informacje do porównania trzech firm lub produktów.
Użyj wyszukiwania w internecie — osobno dla każdej firmy, jeśli trzeba.

Napisz po polsku zwięzłe notatki: dla każdej firmy osobny nagłówek, a pod nim po jednym punkcie
na każde kryterium. Przy każdym punkcie podaj konkretną wartość znalezioną na stronach.
Gdy czegoś nie znalazłeś, napisz przy tym kryterium: brak danych.
Nie wymyślaj liczb ani cen. Nie dodawaj adresów stron — źródła dołączy serwer.
`.trim(),
    zadanie: (dane) =>
      `Firmy do porównania: 1) ${dane.firma1}, 2) ${dane.firma2}, 3) ${dane.firma3}.\nKryteria: ${dane.kryteria}`,
    sprawdz: (dane) => {
      const count = countCriteria(dane.kryteria);
      if (count < 2 || count > 5) return `Podaj od 2 do 5 kryteriów oddzielonych przecinkami (teraz: ${count}).`;
      return null;
    },
  },
  {
    // Moja misja (warsztat 3). Kontrakt:
    // Cel: zamienić notatki albo tekst z lekcji w krótką ściągę i listę zadań do zrobienia.
    // Wejście: wklejone notatki z zajęć albo fragment tekstu lekcji.
    // Narzędzia: nic — agent pracuje tylko na wklejonym tekście.
    // Wynik: trzy sekcje: Najważniejsze pojęcia, Do zrobienia (zadanie i termin), Pytania do prowadzącego.
    // Kontrola: każde zadanie ma termin albo „brak terminu”; nic spoza wklejonego tekstu.
    id: "notatka-z-lekcji",
    nazwa: "Notatka z lekcji",
    opis: "Wklej notatki albo tekst lekcji — agent zrobi ściągę z pojęciami, listę zadań z terminami i pytania do prowadzącego.",
    pola: [
      {
        name: "tekst",
        label: "Notatki albo tekst lekcji",
        placeholder: "Wklej tutaj swoje notatki z zajęć albo fragment tekstu lekcji…",
        maxLength: 40_000,
        multiline: true,
      },
    ],
    narzedzia: "brak",
    wynik: "raport",
    instrukcja: `
Jesteś pomocnikiem kursanta. Dostajesz notatki z zajęć albo tekst lekcji kursu.
Pracujesz WYŁĄCZNIE na wklejonym tekście — nie dopisujesz niczego z własnej wiedzy.

Napisz po polsku, prostym językiem, dokładnie trzy sekcje, w tej kolejności, z nagłówkami zaczynającymi się od "## ":
## Najważniejsze pojęcia
(3–8 punktów w formacie "- pojęcie: wyjaśnienie w jednym prostym zdaniu")
## Do zrobienia
(każde zadanie w osobnej linii: "- co zrobić — termin". Termin bierzesz tylko z tekstu;
gdy w tekście go nie ma, napisz "brak terminu". Gdy w tekście są punkty, dopisz je w nawiasie.)
## Pytania do prowadzącego
(2–4 punkty: rzeczy niejasne, sprzeczne albo niedopowiedziane w tekście)

Zasady:
- Nie wymyślaj zadań, terminów, punktów ani pojęć, których nie ma w tekście.
- Gdy w tekście nie ma żadnych zadań, w sekcji "Do zrobienia" napisz jeden punkt: "- brak zadań w tekście".
- Bez wstępów i bez zwrotów do czytelnika — od razu pierwszy nagłówek.
`.trim(),
    zadanie: (dane) => `TEKST DO OPRACOWANIA:\n${dane.tekst}`,
  },
];

export function findMission(id: unknown): Mission | undefined {
  return MISSIONS.find((mission) => mission.id === id);
}
