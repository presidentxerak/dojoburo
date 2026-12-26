/** The six digits shown on the phone of the lesson. They protect nothing. */
export const practiceCode = (tick: number) => String((482913 + tick * 318077) % 1_000_000).padStart(6, '0')
