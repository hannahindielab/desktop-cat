const fs = require('node:fs')
const path = require('node:path')

// The choices the desktop cat shares with the Claude cat: the coat both wear,
// the colour of the cushion they sleep on, and whether Claude talks like a
// cat. This cat's menu and /cat-voice write them, each keeping what the other
// wrote. The cushions come from the Claude cat's drawings
// (tools/build-poses.mjs), the first being the one it starts on. Every choice
// here is known by its id; its name in each language is in src/locales
// (coat.calico, colour.matcha, food.tuna).
const CUSHIONS = require('./cushions.json')
const COATS = [{ id: 'calico' }, { id: 'tuxedo' }, { id: 'siamese' }]
const DEFAULT_COAT = 'calico'
// The animal it is, shared too: the cat, in its coat, or another animal in
// its own drawing (the Claude cat's plugin/hooks/animals.ts), the cat first.
// The other animals are those this copy has colours for (tools/build-poses.mjs
// writes them from the drawings), so a copy without one offers none of it.
const ANIMALS = [
  { id: 'cat' },
  ...Object.entries(require('./coat-colours.json'))
    .filter(([, colours]) => colours.animal === true)
    .map(([id]) => ({ id })),
]
const DEFAULT_ANIMAL = 'cat'
// How the cans beside the cat look, the desktop cat's own choice: the colour
// of their labels and the meat in them, from the cans' drawing
// (tools/build-cans.mjs), the first of each being the one they start with.
const { labels: CAN_LABELS, foods: CAN_FOODS } = require('./can-choices.json')
// Where the cat is, also shared: none at first, or a place with its own
// sounds, where the cat dresses for it and lies on the place's own cushion
// instead of the one chosen. The places are in scenes.js; a copy without them
// has home alone.
const PLACES = [{ id: 'none' }, ...require('./scenes').PLACES]
// The colours people pick themselves (src/colours.js): for each coat, a
// colourway or custom furs, kept per coat (coatWay, coatCustom), so each coat
// keeps its own; a custom cushion (cushion 'custom', cushionCustom); and a
// custom label for the cans, the desktop cat's own (canLabel 'custom',
// canLabelCustom in its settings).
const { CUSTOM, bedColourOf, bedIdOf, customCushion, customOf, furIn, isColour, wayOf } = require('./colours')

function readPrefs(file) {
  try {
    const prefs = JSON.parse(fs.readFileSync(file, 'utf8'))

    return typeof prefs === 'object' && prefs !== null && !Array.isArray(prefs) ? prefs : {}
  } catch {
    // Not there yet, or not ours to read: as if nothing were chosen.
    return {}
  }
}

function writePrefs(file, change) {
  const prefs = { ...readPrefs(file), ...change }
  const draft = `${file}.${process.pid}.tmp`

  fs.mkdirSync(path.dirname(file), { recursive: true })
  // Written whole beside it, then swapped in, so the Claude cat never reads half.
  fs.writeFileSync(draft, JSON.stringify(prefs, null, 2))
  fs.renameSync(draft, file)
}

const coatOf = prefs => (COATS.some(coat => coat.id === prefs.coat) ? prefs.coat : DEFAULT_COAT)
const animalOf = prefs => (ANIMALS.some(animal => animal.id === prefs.animal) ? prefs.animal : DEFAULT_ANIMAL)
/** The drawing worn now, by the name its poses go by: the cat's coat, or the other animal. */
const lookOf = prefs => (animalOf(prefs) === DEFAULT_ANIMAL ? coatOf(prefs) : animalOf(prefs))
const cushionOf = prefs =>
  prefs.cushion === CUSTOM && isColour(prefs.cushionCustom)
    ? customCushion(prefs.cushionCustom.toUpperCase())
    : (CUSHIONS.find(cushion => cushion.id === prefs.cushion) ?? CUSHIONS[0])
/** One coat's entry in a choice kept for each coat. */
const forCoat = (perCoat, coat) => (typeof perCoat === 'object' && perCoat !== null ? perCoat[coat] : undefined)
/** The colourway a coat is in: one it has, or custom; the coat as drawn for any other. */
const coatWayOf = (prefs, coat) => wayOf(coat, forCoat(prefs.coatWay, coat))
/** The furs picked for a coat's custom colourway, its own colour for any not picked. */
const coatCustomOf = (prefs, coat) => customOf(coat, forCoat(prefs.coatCustom, coat))
/** The furs a coat (or another animal, by its roles) wears now. */
const furOf = (prefs, coat) => furIn(coat, coatWayOf(prefs, coat), forCoat(prefs.coatCustom, coat))
/** Another animal's bed, kept for each animal: the one chosen, or custom; its colour, null as drawn. */
const bedOf = (prefs, animal) => ({
  id: bedIdOf(animal, forCoat(prefs.bed, animal), forCoat(prefs.bedCustom, animal)),
  colour: bedColourOf(animal, forCoat(prefs.bed, animal), forCoat(prefs.bedCustom, animal)),
  custom: isColour(forCoat(prefs.bedCustom, animal)) ? forCoat(prefs.bedCustom, animal).toUpperCase() : null,
})
const isVoiceOn = prefs => prefs.voice !== false
const canLabelOf = (id, custom) =>
  id === CUSTOM && isColour(custom)
    ? { id: CUSTOM, colour: custom.toUpperCase() }
    : (CAN_LABELS.find(label => label.id === id) ?? CAN_LABELS[0])
const canFoodOf = id => CAN_FOODS.find(food => food.id === id) ?? CAN_FOODS[0]
const placeOf = prefs => PLACES.find(place => place.id === prefs.place) ?? PLACES[0]
/** The cushion the cat lies on now: its place's, or else the one chosen. */
const cushionNow = prefs => placeOf(prefs).cushion ?? cushionOf(prefs)

module.exports = {
  ANIMALS,
  CAN_FOODS,
  CAN_LABELS,
  COATS,
  CUSHIONS,
  DEFAULT_ANIMAL,
  DEFAULT_COAT,
  PLACES,
  animalOf,
  bedOf,
  canFoodOf,
  canLabelOf,
  coatCustomOf,
  coatOf,
  coatWayOf,
  cushionNow,
  cushionOf,
  furOf,
  isVoiceOn,
  lookOf,
  placeOf,
  readPrefs,
  writePrefs,
}
