import { match, P } from "ts-pattern";
import { duration, genreName } from "./labels";
import type { Filters } from "./picker";

export type FilterKey = keyof Filters;

type Option = { label: string; isOn: boolean; change: Partial<Filters> };

const EARLIEST_DECADE = 1950;
const MAX_MINUTES = [90, 100, 110, 120, 130, 150, 180, null];
const MIN_PERCENTS = [null, 50, 60, 65, 70, 75, 80, 85];

export const titles = {
  genres: "Genres, choose several",
  fromYear: "From year",
  toYear: "To year",
  maxMinutes: "Maximum duration",
  minPercent: "Minimum Trakt rating",
} satisfies Record<FilterKey, string>;

const nameGenres = (genres: string[]) =>
  match(genres.map(genreName))
    .with([], () => "any genre")
    .with([P._], [P._, P._], (names) => names.join(" or "))
    .otherwise(([first, ...rest]) => `${first} +${rest.length}`);

export const phrase = ({ genres, fromYear, toYear, maxMinutes, minPercent }: Filters, thisYear: number) =>
  [
    { key: "genres", name: "Genres", before: "Tonight", value: nameGenres(genres), isSet: genres.length > 0 },
    {
      key: "fromYear",
      name: "From year",
      before: "from",
      value: fromYear === null ? "any year" : String(fromYear),
      isSet: fromYear !== null,
    },
    { key: "toYear", name: "To year", before: "to", value: String(toYear ?? thisYear), isSet: toYear !== null },
    {
      key: "maxMinutes",
      name: "Maximum duration",
      before: maxMinutes === null ? "of" : "up to",
      value: maxMinutes === null ? "any length" : duration(maxMinutes),
      isSet: maxMinutes !== null,
    },
    {
      key: "minPercent",
      name: "Minimum Trakt rating",
      before: "rated",
      value: minPercent === null ? "anything" : `${minPercent}%+`,
      isSet: minPercent !== null,
    },
  ] as const;

const decadesAfterEarliest = (thisYear: number) =>
  Array.from(
    { length: Math.floor((thisYear - EARLIEST_DECADE) / 10) },
    (_, index) => EARLIEST_DECADE + (index + 1) * 10,
  );

const raise = (toYear: number | null, fromYear: number | null, thisYear: number) => {
  if (toYear === null || fromYear === null || fromYear <= toYear) return toYear;
  return fromYear === thisYear ? null : fromYear;
};

const lower = (fromYear: number | null, toYear: number | null) =>
  fromYear === null || toYear === null ? fromYear : Math.min(fromYear, toYear - 9);

export const options = (key: FilterKey, filters: Filters, found: string[], thisYear: number): Option[] =>
  match(key)
    .with("genres", () =>
      [...new Set([...found, ...filters.genres])].sort().map((genre) => {
        const isOn = filters.genres.includes(genre);
        return {
          label: genreName(genre),
          isOn,
          change: {
            genres: isOn ? filters.genres.filter((chosen) => chosen !== genre) : [...filters.genres, genre],
          },
        };
      }),
    )
    .with("fromYear", () =>
      [null, ...decadesAfterEarliest(thisYear)].map((fromYear) => ({
        label: fromYear === null ? "Any" : String(fromYear),
        isOn: filters.fromYear === fromYear,
        change: { fromYear, toYear: raise(filters.toYear, fromYear, thisYear) },
      })),
    )
    .with("toYear", () =>
      [...decadesAfterEarliest(thisYear).slice(0, -1).map((decade) => decade + 9), null].map((toYear) => ({
        label: String(toYear ?? thisYear),
        isOn: filters.toYear === toYear,
        change: { toYear, fromYear: lower(filters.fromYear, toYear) },
      })),
    )
    .with("maxMinutes", () =>
      MAX_MINUTES.map((maxMinutes) => ({
        label: maxMinutes === null ? "Any" : duration(maxMinutes),
        isOn: filters.maxMinutes === maxMinutes,
        change: { maxMinutes },
      })),
    )
    .with("minPercent", () =>
      MIN_PERCENTS.map((minPercent) => ({
        label: minPercent === null ? "Any" : `${minPercent}%`,
        isOn: filters.minPercent === minPercent,
        change: { minPercent },
      })),
    )
    .exhaustive();
