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
  instrukcja: string; // instrukcja (prompt) misji
  // Zamienia wypełnione pola na tekst zadania dla modelu.
  zadanie: (dane: Record<string, string>) => string;
};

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
];

export function findMission(id: unknown): Mission | undefined {
  return MISSIONS.find((mission) => mission.id === id);
}
