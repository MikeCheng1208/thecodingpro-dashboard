// 頭像與課程色塊的顏色：同一個 id 永遠拿到同一色，列表裡才認得出誰是誰
export const TONES = ['blue', 'teal', 'amber', 'coral', 'green', 'rose', 'sky'] as const
export type Tone = (typeof TONES)[number]

export const toneOf = (id: number): Tone => TONES[Math.abs(id) % TONES.length]!
