// The colours people may pick for the cat themselves (the designer's choice,
// 2026-11-20): for each coat, ready-made colourways named as real cats are,
// or a custom one, where they pick each of the coat's furs; and a custom
// colour for the cushion. The desktop cat offers them in its appearance window
// and writes what is chosen where this cat reads it.
//
// Only the furs are picked. The fur lines on each fur follow it, a step
// lighter or darker as the drawing has them, so any colour keeps the
// drawing's look, and the cushion's seams follow the cushion the same way.
// The desktop cat works them out in src/colours.js the same way; its tests
// hold the two together.
import type { AnimalArt, AnimalName } from './animal-art'
import type { CoatArt, CoatName, Colours, Fur } from './coat-art'

/** The furs a coat is picked by, in the order they are offered: its main colour, its second, and a calico's third. */
export const COAT_SLOTS: Record<CoatName, readonly Fur[]> = {
  calico: ['orange', 'white', 'dark'],
  tuxedo: ['dark', 'white'],
  siamese: ['white', 'dark'],
}

/** A colour for some of a coat's furs; the rest as drawn. */
export type FurColours = Partial<Record<Fur, string>>

// Each coat's colourways, the first the coat as it is drawn. Their names are
// in the desktop cat's word tables (colourway.<id>).
export const COLOURWAYS: Record<CoatName, readonly { id: string; fur: FurColours }[]> = {
  calico: [
    { id: 'calico', fur: {} },
    { id: 'dilute-calico', fur: { orange: '#E9C29A', dark: '#8C929C' } },
    { id: 'chocolate-calico', fur: { orange: '#D9A57A', white: '#F7F1E8', dark: '#6B5246' } },
  ],
  tuxedo: [
    { id: 'tuxedo', fur: {} },
    { id: 'grey-and-white', fur: { dark: '#8A909A' } },
    { id: 'cream-and-white', fur: { dark: '#E7C9A0' } },
  ],
  siamese: [
    { id: 'seal-point', fur: {} },
    { id: 'blue-point', fur: { white: '#ECEBEA', dark: '#8A93A3' } },
    { id: 'lilac-point', fur: { white: '#F0ECEA', dark: '#B6A6AE' } },
  ],
}
/** The colourway whose furs the person picks. */
export const CUSTOM = 'custom'

/** A colour as people pick it: # and six hex digits. */
export const isColour = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)

/** The furs a coat wears in a colourway, or in the custom one with the person's picks (any not picked as drawn). */
export function furIn(coat: CoatName, way: unknown, custom: unknown): FurColours {
  if (way === CUSTOM) {
    const picked = (typeof custom === 'object' && custom !== null ? custom : {}) as Record<string, unknown>

    return Object.fromEntries(
      COAT_SLOTS[coat].flatMap(fur => {
        const colour = picked[fur]

        return isColour(colour) ? [[fur, colour.toUpperCase()]] : []
      }),
    )
  }

  return (COLOURWAYS[coat].find(colourway => colourway.id === way) ?? COLOURWAYS[coat][0])?.fur ?? {}
}

// ---- OKLab, the lightness people see, for a line a step from its colour ----

const linear = (channel: number) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
const gamma = (channel: number) => (channel <= 0.0031308 ? channel * 12.92 : 1.055 * channel ** (1 / 2.4) - 0.055)

function toLab(colour: string): [number, number, number] {
  const channel = (at: number) => linear(parseInt(colour.slice(at, at + 2), 16) / 255)
  const [r, g, b] = [channel(1), channel(3), channel(5)]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)

  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function fromLab([lightness, a, b]: [number, number, number]): string {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]

  return `#${rgb
    .map(channel => Math.round(255 * gamma(Math.min(1, Math.max(0, channel)))).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`
}

/**
 * The line on a colour, from the line the drawing has on the colour it had:
 * as far from it in lightness, the same way unless that runs off the end (a
 * dark line on a fur picked nearly black turns light), in the colour's own hue
 * with the drawing's share of colour. On the colour it had, the line it had.
 */
export function lineFor(colour: string, colourWas: string, lineWas: string): string {
  if (colour.toUpperCase() === colourWas.toUpperCase()) {
    return lineWas
  }

  const [lightness, a, b] = toLab(colour)
  const was = toLab(colourWas)
  const line = toLab(lineWas)
  const step = line[0] - was[0]
  const stepped = lightness + step < 0.18 || lightness + step > 0.96 ? lightness - step : lightness + step
  const share = Math.min(1.5, Math.max(0.5, Math.hypot(line[1], line[2]) / Math.max(Math.hypot(was[1], was[2]), 0.02)))

  return fromLab([stepped, a * share, b * share])
}

// The cushion it starts on, whose seams a custom cushion's follow.
const MATCHA = { colour: '#9FAB87', seam: '#7D8565' }

/** A custom cushion's colours: the seams follow it as the starting cushion's follow it. */
export const customCushion = (colour: string) => ({ colour, seam: lineFor(colour, MATCHA.colour, MATCHA.seam) })

/** The line that lies on each fur. */
export const LINE_ON: Record<Fur, 'line' | 'tickDark' | 'tickLight'> = { white: 'line', orange: 'tickDark', dark: 'tickLight' }

/**
 * A coat in other colours: each fur it has, and the line on it, as these give
 * them. Each is told the colour the pose drew it in (asleep, a few are drawn a
 * shade apart from sitting), and a line also the fur and the line as drawn
 * sitting, which a picked colour's line is worked out from in either pose. The
 * paws and a pointed coat's points go with their fur.
 */
export function repainted(
  art: CoatArt,
  paint: {
    fur: (fur: Fur, was: string) => string
    line: (fur: Fur, was: string, drawn: { fur: string; line: string }) => string
  },
): CoatArt {
  const drawn = art.colours
  const furs = (['white', 'orange', 'dark'] as const).filter(fur => drawn[fur] !== undefined)
  const coloured = (colours: Colours): Colours => {
    const out = { ...colours }

    for (const fur of furs) {
      const furDrawn = drawn[fur] as string
      const line = LINE_ON[fur]
      const lineDrawn = drawn[line]
      out[fur] = paint.fur(fur, colours[fur] ?? furDrawn)

      if (lineDrawn !== undefined) {
        out[line] = paint.line(fur, colours[line] ?? lineDrawn, { fur: furDrawn, line: lineDrawn })
      }
    }

    return out
  }
  // A paw is the colour of the fur it was drawn in.
  const furOfPaw = (paw: string) => furs.find(fur => drawn[fur]?.toUpperCase() === paw.toUpperCase())

  return {
    ...art,
    colours: coloured(drawn),
    paws: art.paws.map(paw => {
      const fur = furOfPaw(paw)

      return fur === undefined ? paw : paint.fur(fur, paw)
    }),
    lying: { ...art.lying, colours: coloured(art.lying.colours) },
    points: art.points === undefined ? undefined : { ...art.points, colour: paint.fur('dark', art.points.colour) },
  }
}

/** The furs picked that differ from the coat as drawn: a fur picked as drawn is no change. */
export const changedFur = (art: CoatArt, picked: FurColours): FurColours =>
  Object.fromEntries(
    Object.entries(picked).filter(([fur, colour]) => colour !== undefined && colour.toUpperCase() !== art.colours[fur as Fur]?.toUpperCase()),
  )

/** A coat in the furs picked, the rest as drawn. */
export function inFur(art: CoatArt, picked: FurColours): CoatArt {
  const changed = changedFur(art, picked)

  return Object.keys(changed).length === 0
    ? art
    : repainted(art, {
        fur: (fur, was) => changed[fur] ?? was,
        line: (fur, was, drawn) => {
          const colour = changed[fur]

          return colour === undefined ? was : lineFor(colour, drawn.fur, drawn.line)
        },
      })
}

/**
 * A coat whose furs and lines a page colours: each a CSS variable,
 * --fur-<fur> and --fur-<fur>-line, falling back to the colour drawn, so a
 * page that sets none shows the coat as drawn. The desktop cat's poses are
 * built this way, and it sets the variables from what is chosen.
 */
export const furFromPage = (art: CoatArt): CoatArt =>
  repainted(art, {
    fur: (fur, was) => `var(--fur-${fur}, ${was})`,
    line: (fur, was) => `var(--fur-${fur}-line, ${was})`,
  })

// ---- The other animals' colours (the designer's request, 2026-11-20: people
// pick a main and a second colour for each animal, and its bed's colour) ----
//
// An animal's drawing names each layer by its role. The roles picked are the
// parts whose colour differs from one of its kind to the next (the cockatiel's
// body, its head and crest, and its cheeks). Each line on one of them follows
// it a step lighter or darker, as the cat's fur lines do; the rest keep the
// colours they are drawn in. Its bed (the cockatiel's branch) takes one
// colour, its lines following. A colourway may set some other role too, as
// that variety has it: the white wing patch, the beak and feet.
//
// An animal not out yet sits between marks that the public copy's export
// takes out with all between them.
//
// The cockatiel's parts, from how its varieties differ (2026-11-23, her note
// 「只有兩色可以選感覺不夠」): the body is grey, near white with yellow
// (lutino), brown (cinnamon) or white (albino); the head and crest yellow, or
// white (whiteface, albino); the cheeks orange, or none (whiteface, albino:
// the face's colour), or yellow (yellowcheek). The wing patch is white in
// nearly every variety, and the beak and feet are grey, or pink where the
// bird has no dark colour (lutino, albino): so the colourways set those, and
// people are not asked. Its eyes stay black, as every animal's here do.
// Pearl and pied are patterns, not colours: a drawing of their own, not a
// colourway.

/** The roles an animal is picked by, in the order offered: its main colour first. */
export const ANIMAL_SLOTS: Record<AnimalName, readonly string[]> = {
  cockatiel: ['grey', 'yellow', 'cheek'],
}

/** The lines on each role, by role: a line follows the role named. */
export const ANIMAL_LINES: Record<AnimalName, Record<string, string>> = {
  cockatiel: { 'grey-line': 'grey', 'yellow-line': 'yellow', 'cream-line': 'cream', 'feet-line': 'beak' },
}

// Each animal's colourways, named as their kind is, the first as drawn; their
// names are in the desktop cat's word tables (colourway.<id>). The cockatiel's
// are the varieties people in Taiwan keep most that differ in colour (原生灰,
// 黃化, 白面, 肉桂, 白子).
export const ANIMAL_COLOURWAYS: Record<AnimalName, readonly { id: string; fur: Record<string, string> }[]> = {
  cockatiel: [
    { id: 'normal-grey', fur: {} },
    // Pale yellow, its wing patch whiter still; pink beak and feet.
    { id: 'lutino', fur: { grey: '#F3E6C4', cream: '#FBF5E8', beak: '#E9B8AE' } },
    // No yellow or orange at all: a white head and cheeks, a cooler grey, a white wing patch.
    { id: 'whiteface', fur: { grey: '#8E8C93', yellow: '#F4F2EE', cheek: '#F4F2EE', cream: '#F4F2EE' } },
    { id: 'cinnamon', fur: { grey: '#A68B76' } },
    // White all over (a whiteface lutino): a warm white body, so it shows on a
    // light desk, its head and wing patch whiter; pink beak and feet.
    { id: 'albino', fur: { grey: '#ECE4D7', yellow: '#F6F1E9', cheek: '#F6F1E9', cream: '#F9F6F1', beak: '#E9B8AE' } },
  ],
}

/** An animal's bed: the role whose colour is picked, and its lines, which follow it. */
export const BED_ROLES: Record<AnimalName, { colour: string; lines: readonly string[] }> = {
  cockatiel: { colour: 'perch', lines: ['perch-end', 'perch-line'] },
}

/** Each animal's beds, the first as drawn; their names are in the word tables (bed.<id>). */
export const BEDS: Record<AnimalName, readonly { id: string; colour: string | null }[]> = {
  cockatiel: [
    { id: 'natural-branch', colour: null },
    { id: 'birch-branch', colour: '#E3D2B6' },
    { id: 'walnut-branch', colour: '#7E573F' },
    { id: 'grey-branch', colour: '#A9A19B' },
  ],
}

/** The colours an animal is drawn in, by role: sitting's, and asleep's for roles only there (its bed). */
export function drawnColours(art: AnimalArt): Record<string, string> {
  const of = (layers: { role: string; colour: string }[]) => Object.fromEntries(layers.map(layer => [layer.role, layer.colour]))
  return { ...of(art.asleep.layers), ...of(art.sitting.layers) }
}

/** The roles an animal wears in a colourway, or in the custom one with the person's picks (any not picked as drawn). */
export function animalFurIn(animal: AnimalName, way: unknown, custom: unknown): Record<string, string> {
  if (way === CUSTOM) {
    const picked = (typeof custom === 'object' && custom !== null ? custom : {}) as Record<string, unknown>

    return Object.fromEntries(
      ANIMAL_SLOTS[animal].flatMap(role => {
        const colour = picked[role]

        return isColour(colour) ? [[role, colour.toUpperCase()]] : []
      }),
    )
  }

  return (ANIMAL_COLOURWAYS[animal].find(colourway => colourway.id === way) ?? ANIMAL_COLOURWAYS[animal][0])?.fur ?? {}
}

/** The bed's colour in the bed chosen, or the custom colour; null as drawn. */
export function bedColourIn(animal: AnimalName, bed: unknown, custom: unknown): string | null {
  if (bed === CUSTOM) {
    return isColour(custom) ? custom.toUpperCase() : null
  }

  return (BEDS[animal].find(each => each.id === bed) ?? BEDS[animal][0])?.colour ?? null
}

/**
 * Each role's colour for an animal in the roles picked and its bed's colour:
 * a picked role, the lines on it (worked out from the line and role as drawn),
 * the bed and its lines. Only those that differ from the drawing.
 */
export function animalColours(animal: AnimalName, art: AnimalArt, fur: Record<string, string>, bed: string | null): Record<string, string> {
  const drawn = drawnColours(art)
  const out: Record<string, string> = {}
  const set = (role: string, colour: string) => {
    if (drawn[role] !== undefined && colour.toUpperCase() !== drawn[role]?.toUpperCase()) {
      out[role] = colour.toUpperCase()
    }
  }

  for (const [role, colour] of Object.entries(fur)) {
    if (!isColour(colour) || drawn[role] === undefined) {
      continue
    }
    set(role, colour)
    for (const [line, on] of Object.entries(ANIMAL_LINES[animal])) {
      if (on === role && drawn[line] !== undefined && drawn[role] !== undefined) {
        set(line, lineFor(colour, drawn[role], drawn[line]))
      }
    }
  }
  const { colour: bedRole, lines } = BED_ROLES[animal]
  if (bed !== null && isColour(bed) && drawn[bedRole] !== undefined) {
    set(bedRole, bed)
    for (const line of lines) {
      if (drawn[line] !== undefined) {
        set(line, lineFor(bed, drawn[bedRole], drawn[line]))
      }
    }
  }

  return out
}

/** Every role an animal's colours may change, to clear and to make page variables of. */
export const changeableRoles = (animal: AnimalName): string[] => [
  ...new Set([
    ...ANIMAL_SLOTS[animal],
    ...Object.keys(ANIMAL_LINES[animal]),
    ...ANIMAL_COLOURWAYS[animal].flatMap(way => Object.keys(way.fur)),
    BED_ROLES[animal].colour,
    ...BED_ROLES[animal].lines,
  ]),
]

/** An animal's drawing with its layers in other colours, by role; the rest as drawn. */
export function animalIn(art: AnimalArt, colourOf: (role: string, was: string) => string): AnimalArt {
  const layers = <T extends { role: string; colour: string }>(list: T[]): T[] =>
    list.map(layer => ({ ...layer, colour: colourOf(layer.role, layer.colour) }))
  const part = <T extends { layers: { role: string; colour: string; d: string }[] }>(p: T): T => ({ ...p, layers: layers(p.layers) })

  return {
    ...art,
    sitting: { ...art.sitting, layers: layers(art.sitting.layers) },
    asleep: { ...art.asleep, layers: layers(art.asleep.layers) },
    calling:
      art.calling === undefined
        ? undefined
        : { ...art.calling, body: part(art.calling.body), head: part(art.calling.head), wings: art.calling.wings.map(part) },
  }
}

/** An animal in the colours picked (the Claude cat draws it so). */
export const animalInColours = (animal: AnimalName, art: AnimalArt, fur: Record<string, string>, bed: string | null): AnimalArt => {
  const colours = animalColours(animal, art, fur, bed)
  return Object.keys(colours).length === 0 ? art : animalIn(art, (role, was) => colours[role] ?? was)
}

/**
 * An animal whose changeable roles a page colours: each a CSS variable,
 * --animal-<role>, falling back to the colour drawn, so a page that sets none
 * shows it as drawn. The desktop cat's poses are built this way.
 */
export const animalFromPage = (animal: AnimalName, art: AnimalArt): AnimalArt => {
  const roles = new Set(changeableRoles(animal))
  return animalIn(art, (role, was) => (roles.has(role) ? `var(--animal-${role}, ${was})` : was))
}
