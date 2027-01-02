const WINTER_MONTHS = [11, 0, 1]

/** December, January, and February by the computer's local date. */
export const isWinter = (date: Date) => WINTER_MONTHS.includes(date.getMonth())
