export type Kind = 'book' | 'movie' | 'series';

export type BookStatus = 'read' | 'reading' | 'want' | 'dropped';
export type MovieStatus = 'watched' | 'want';
export type SeriesStatus = 'watching' | 'watched' | 'want' | 'dropped';
export type Status = BookStatus | MovieStatus | SeriesStatus;

/** Una vez que lo has leído o visto (relecturas y revisionados son entradas nuevas). */
export interface LogEntry {
  id: string;
  date?: string; // AAAA-MM-DD; vacío si no se sabe
  rating?: number; // 0,25 a 5 en cuartos
  where?: string; // cine, Netflix, papel, Kindle…
  withWho?: string;
  note?: string;
  season?: number; // solo series
  rewatch?: boolean;
}

export interface Item {
  id: string;
  kind: Kind;
  title: string;
  originalTitle?: string;
  year?: number;
  creator?: string; // autor o director
  cover?: string; // URL de portada / póster
  pages?: number; // libros
  runtime?: number; // minutos (pelis) o minutos por episodio (series)
  seasons?: number; // series: temporadas totales
  genres?: string[];
  isbn?: string;
  tmdbId?: number;
  goodreadsId?: string;
  letterboxdUri?: string;
  status: Status;
  rating?: number; // valoración actual (la de la última vez)
  tags?: string[];
  progress?: number; // página actual (libro) o temporada.episodio (serie, texto libre)
  progressText?: string;
  curSeason?: number; // serie: temporada por la que vas
  curEpisode?: number; // serie: capítulo por el que vas
  log: LogEntry[];
  addedAt: string; // ISO
  updatedAt: string;
  source?: 'goodreads' | 'letterboxd' | 'manual' | 'scan';
  /** No se pudo encontrar la portada automáticamente. */
  coverMissing?: boolean;
}

export interface Goal {
  id: string; // 'AAAA-kind'
  year: number;
  kind: Kind;
  target: number;
  /** Solo series: contar temporadas vistas o series terminadas. */
  unit?: 'seasons' | 'series';
}

export interface Settings {
  theme: 'dark' | 'light';
  tmdbKey?: string;
  hiddenAchievements: string[];
  customAchievements: CustomAchievement[];
  defaultWhere: { book?: string; movie?: string; series?: string };
}

/** Logros que te pones tú (editables). */
export interface CustomAchievement {
  id: string;
  title: string;
  kind: Kind | 'any';
  count: number;
  year?: number;
  tag?: string;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  hiddenAchievements: [],
  customAchievements: [],
  defaultWhere: {},
};

export const STATUS_LABEL: Record<Kind, Record<string, string>> = {
  book: { read: 'Leído', reading: 'Leyendo', want: 'Quiero leer', dropped: 'Abandonado' },
  movie: { watched: 'Vista', want: 'Quiero ver' },
  series: { watching: 'Viendo', watched: 'Vista', want: 'Quiero ver', dropped: 'Abandonada' },
};

export const KIND_LABEL: Record<Kind, { one: string; many: string }> = {
  book: { one: 'Libro', many: 'Libros' },
  movie: { one: 'Película', many: 'Películas' },
  series: { one: 'Serie', many: 'Series' },
};

export const isDone = (i: Item) => i.status === 'read' || i.status === 'watched';
