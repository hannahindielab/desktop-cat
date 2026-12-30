// The colours people pick for the cat themselves, worked out for the page:
// each coat's colourways and custom furs (src/coat-colours.json, from the
// Claude cat's plugin/hooks/colours.ts), the lines that follow each fur, and a
// custom cushion's seams. The poses take them as CSS variables
// (--fur-orange, --fur-orange-line and so on); with none set they show the
// coat as drawn. This is the same reckoning as colours.ts, so both cats look
// alike: test/colours.test.js holds the two together.
const COAT_COLOURS = require('./coat-colours.json')
const CUSHIONS = require('./cushions.json')

/** The colourway whose furs the person picks. */
const CUSTOM = 'custom'
// The line that lies on each fur.
const LINE_ON = { white: 'line', orange: 'tickDark', dark: 'tickLight' }

/** A colour as people pick it: # and six hex digits. */
const isColour = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)

const linear = channel => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
const gamma = channel => (channel <= 0.0031308 ? channel * 12.92 : 1.055 * channel ** (1 / 2.4) - 0.055)

function toLab(colour) {
  const channel = at => linear(parseInt(colour.slice(at, at + 2), 16) / 255)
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

function fromLab([lightness, a, b]) {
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
 * as far from it in lightness, the same way unless that runs off the end, in
 * the colour's own hue with the drawing's share of colour.
 */
function lineFor(colour, colourWas, lineWas) {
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

/** A custom cushion's colours: its seams follow it as the first cushion's follow it. */
const customCushion = colour => ({ id: CUSTOM, colour, seam: lineFor(colour, CUSHIONS[0].colour, CUSHIONS[0].seam) })

const waysOf = coat => COAT_COLOURS[coat]?.ways ?? [{ id: coat, fur: {} }]

/** A colourway this coat has, or the custom one; any other is the coat as drawn. */
const wayOf = (coat, way) => (way === CUSTOM || waysOf(coat).some(each => each.id === way) ? way : waysOf(coat)[0].id)

/** The furs picked for a custom coat, the coat's own colour for any not picked. */
function customOf(coat, custom) {
  const { slots, drawn } = COAT_COLOURS[coat]
  const picked = typeof custom === 'object' && custom !== null ? custom : {}

  return Object.fromEntries(slots.map(fur => [fur, isColour(picked[fur]) ? picked[fur].toUpperCase() : drawn[fur]]))
}

/** The furs a coat wears in a colourway, or in the custom one. */
const furIn = (coat, way, custom) =>
  way === CUSTOM ? customOf(coat, custom) : (waysOf(coat).find(each => each.id === way) ?? waysOf(coat)[0]).fur

/** The bed's colour for another animal: a bed it has, or the custom colour; null as drawn. */
function bedColourOf(look, bed, custom) {
  const beds = COAT_COLOURS[look]?.bed?.beds ?? []
  if (bed === CUSTOM) {
    return isColour(custom) ? custom.toUpperCase() : null
  }
  return (beds.find(each => each.id === bed) ?? beds[0])?.colour ?? null
}

/** The bed chosen for another animal: one it has, or custom; its first for any other. */
function bedIdOf(look, bed, custom) {
  const beds = COAT_COLOURS[look]?.bed?.beds ?? []
  if (bed === CUSTOM && isColour(custom)) {
    return CUSTOM
  }
  return (beds.find(each => each.id === bed) ?? beds[0])?.id ?? null
}

/**
 * The page's colour variables for another animal (colours.ts animalColours):
 * each role picked that differs from the drawing, the lines that follow it,
 * any other role a colourway sets, and its bed and the bed's lines, as
 * --animal-<role>. The rest are left unset, to show as drawn.
 */
function animalVariables(look, fur, bed) {
  const { drawn = {}, lines = {}, bed: bedRoles } = COAT_COLOURS[look] ?? {}
  const variables = {}
  const set = (role, colour) => {
    if (drawn[role] !== undefined && colour.toUpperCase() !== drawn[role].toUpperCase()) {
      variables[`--animal-${role}`] = colour.toUpperCase()
    }
  }

  for (const [role, colour] of Object.entries(fur)) {
    if (!isColour(colour) || drawn[role] === undefined) {
      continue
    }
    set(role, colour)
    for (const [line, on] of Object.entries(lines)) {
      if (on === role && drawn[line] !== undefined) {
        set(line, lineFor(colour, drawn[role], drawn[line]))
      }
    }
  }
  if (bedRoles !== undefined && isColour(bed) && drawn[bedRoles.role] !== undefined) {
    set(bedRoles.role, bed)
    for (const line of bedRoles.lines) {
      if (drawn[line] !== undefined) {
        set(line, lineFor(bed, drawn[bedRoles.role], drawn[line]))
      }
    }
  }

  return variables
}

/**
 * The page's colour variables for a coat in these furs: each fur that differs
 * from the coat as drawn, and the line on it. The rest are left unset, to
 * show as drawn. Another animal's are its own (animalVariables).
 */
function furVariables(coat, fur, bed = null) {
  if (COAT_COLOURS[coat]?.animal === true) {
    return animalVariables(coat, fur, bed)
  }
  const drawn = COAT_COLOURS[coat]?.drawn ?? {}
  const variables = {}

  for (const [name, colour] of Object.entries(fur)) {
    if (isColour(colour) && drawn[name] !== undefined && colour.toUpperCase() !== drawn[name].toUpperCase()) {
      variables[`--fur-${name}`] = colour.toUpperCase()
      variables[`--fur-${name}-line`] = lineFor(colour, drawn[name], drawn[LINE_ON[name]])
    }
  }

  return variables
}

/** Every fur variable a page may hold, to clear those a new coat leaves unset. */
const FUR_VARIABLES = ['white', 'orange', 'dark'].flatMap(fur => [`--fur-${fur}`, `--fur-${fur}-line`])

module.exports = {
  COAT_COLOURS,
  CUSTOM,
  FUR_VARIABLES,
  animalVariables,
  bedColourOf,
  bedIdOf,
  customCushion,
  customOf,
  furIn,
  furVariables,
  isColour,
  lineFor,
  wayOf,
}
