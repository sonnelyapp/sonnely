export const GENRES = [
  { id: "hiphop", label: "힙합" },
  { id: "rnb", label: "R&B" },
  { id: "ballad", label: "발라드" },
  { id: "band", label: "인디/밴드" },
  { id: "electronic", label: "일렉트로닉" },
  { id: "pop", label: "팝" },
  { id: "lofi", label: "로파이" },
  { id: "acoustic", label: "어쿠스틱" },
] as const

export type GenreId = (typeof GENRES)[number]["id"]

export function isGenreId(value: unknown): value is GenreId {
  return GENRES.some((genre) => genre.id === value)
}

export function genreLabel(id: GenreId): string {
  return GENRES.find((genre) => genre.id === id)?.label ?? id
}
