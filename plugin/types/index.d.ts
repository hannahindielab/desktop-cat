// 'delegating': the conversation's turn is over, but helpers it sent off are
// still at work in the background.
export type Mood = 'resting' | 'waiting' | 'delegating' | 'calling' | 'thinking' | 'working' | 'talking'
export type Coat = 'calico' | 'tuxedo' | 'siamese'
// The animal it is: the cat, in its coat, or another animal in its own drawing (hooks/animals.ts).
export type Animal =
  | 'cat'
  | 'cockatiel'
// 'custom': the colour the person picked, kept as cushionCustom.
export type Cushion = 'matcha' | 'milk-tea' | 'dusty-pink' | 'dusty-blue' | 'lavender' | 'night-sky' | 'berry' | 'cement' | 'custom'
// The colours of a coat's furs where they differ from the coat as drawn
// (hooks/colours.ts), each # and six hex digits.
export type Fur = { white?: string; orange?: string; dark?: string }
// 'none' for home, or the name of a place in hooks/place-art.ts (none in a copy
// without them). Plain text: a contract holds no import, and so names no place.
export type Place = string
// A language tag there is a table for in hooks/text.ts, such as 'zh-Hant'.
export type Language = string

declare module 'claude-code' {
  interface PluginState {
    'desktop-cat': {
      mood: Mood
      lastPraise: number
      sad: boolean
      animal: Animal
      coat: Coat
      fur: Fur
      cushion: Cushion
      // A custom cushion's colour, or '' when none was picked.
      cushionCustom: string
      place: Place
      // Another animal's colours where they differ from its drawing, by role,
      // and its bed's colour ('' as drawn).
      animalColours: { fur: Record<string, string>; bed: string }
      language: Language
      // When the desktop cat is to call the person again for this
      // conversation, which they put off; 0 when they did not.
      remindAt: number
    }
  }
}
