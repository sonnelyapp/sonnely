/** The year whose recap is offered on this day: this year in December, last year in January, otherwise none */
export function recapSeasonYear(today: Date): number | null {
  const month = today.getMonth()
  if (month === 11) return today.getFullYear()
  return month === 0 ? today.getFullYear() - 1 : null
}
