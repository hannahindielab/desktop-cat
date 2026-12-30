// Rebuilds src/poses.js and src/cushions.json from the cat drawings in the
// Claude plugin, so the desktop cat and the plugin's cat always look the same,
// in every coat and on every cushion, and the other animals' poses beside the
// coats' (plugin/hooks/animals.ts); src/coat-colours.json, the colours
// people may pick for each coat (plugin/hooks/colours.ts); and
// src/place-art.js and src/place-cushions.json, what the cat wears and lies on
// in each place.
//
// Run from the desktop app's folder: node tools/build-poses.mjs [plugin hooks folder]
// (the hooks folder defaults to ../plugin/hooks, beside this app).
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const app = join(dirname(fileURLToPath(import.meta.url)), '..')
const hooks = resolve(process.argv[2] ?? join(app, '..', 'plugin', 'hooks'))
const MODULES = ['cats', 'coat-art', 'fish-art', 'place-art', 'colours', 'animal-art', 'animals']

// Node runs TypeScript as modules only under .mts names, so copy them aside,
// each importing the others under those names.
const work = mkdtempSync(join(tmpdir(), 'desktop-cat-poses-'))
try {
  for (const name of MODULES) {
    let source = readFileSync(join(hooks, `${name}.ts`), 'utf8')
    for (const other of MODULES) {
      source = source.replaceAll(`'./${other}'`, `'./${other}.mts'`)
    }
    writeFileSync(join(work, `${name}.mts`), source)
  }
  const { COATS, CUSHIONS, posesWearing } = await import(pathToFileURL(join(work, 'cats.mts')).href)
  const { ANIMAL_NAMES, animalPosesWearing } = await import(pathToFileURL(join(work, 'animals.mts')).href)
  const { PLACE_ART } = await import(pathToFileURL(join(work, 'place-art.mts')).href)
  const { COAT_SLOTS, COLOURWAYS, ANIMAL_SLOTS, ANIMAL_LINES, ANIMAL_COLOURWAYS, BED_ROLES, BEDS, drawnColours } = await import(
    pathToFileURL(join(work, 'colours.mts')).href
  )
  const { ANIMAL_ART } = await import(pathToFileURL(join(work, 'animal-art.mts')).href)
  const { CALICO, TUXEDO, SIAMESE } = await import(pathToFileURL(join(work, 'coat-art.mts')).href)

  // The cushion takes its colours from the page, so one drawing serves them all.
  const [starting] = CUSHIONS
  const anyCushion = {
    colour: `var(--cushion, ${starting.colour})`,
    seam: `var(--cushion-seam, ${starting.seam})`,
  }
  // Each pose keeps a mark where a place's things go, and the page fills it
  // in for where the cat is (src/dress.js), so one drawing serves every place.
  const mark = (where, pose) => `<!--dress:${where}:${pose}-->`
  const MARKS = {
    head: { sitting: mark('head', 'sitting'), lying: mark('head', 'lying') },
    beside: { sitting: mark('beside', 'sitting'), lying: mark('beside', 'lying') },
  }
  // The furs and their lines take their colours from the page too
  // (--fur-orange, --fur-orange-line and so on), set from what is chosen.
  const posesOf = coat => {
    const all = posesWearing(coat, anyCushion, MARKS, 'page')

    return {
      resting: all.RESTING,
      dozing: all.DOZING,
      waiting: all.WAITING,
      calling: all.CALLING,
      thinking: all.THINKING,
      working: all.WORKING,
      talking: all.TALKING,
      sad: all.SAD,
      'pet-head': all.PET_HEAD,
      'rest-head': all.REST_HEAD,
    }
  }
  // The other animals, by their own names beside the coats'; places dress them as the cat.
  const animalPosesOf = name => {
    // Their colours, like the coats', from the page (--animal-orange and so on).
    const all = animalPosesWearing(name, MARKS, 'page')
    return {
      resting: all.RESTING,
      dozing: all.DOZING,
      waiting: all.WAITING,
      calling: all.CALLING,
      thinking: all.THINKING,
      working: all.WORKING,
      talking: all.TALKING,
      sad: all.SAD,
      'pet-head': all.PET_HEAD,
      'rest-head': all.REST_HEAD,
    }
  }
  const poses = Object.fromEntries([
    ...Object.keys(COATS).map(coat => [coat, posesOf(coat)]),
    ...ANIMAL_NAMES.map(name => [name, animalPosesOf(name)]),
  ])
  writeFileSync(
    join(app, 'src', 'poses.js'),
    `// The cat's poses in each coat, built from the same drawings as the Claude mod.\nwindow.POSES = ${JSON.stringify(poses)}\n`,
  )
  // The app knows each cushion by its id; its names are in src/locales (colour.matcha).
  const unnamed = CUSHIONS.map(({ label, ...cushion }) => cushion)
  writeFileSync(join(app, 'src', 'cushions.json'), `${JSON.stringify(unnamed, null, 2)}\n`)

  // Each coat's furs as people pick them, in order, the colours it is drawn in
  // sitting (the lines' colours worked out from them, src/colours.js), and its
  // colourways; their names are in src/locales (colourway.dilute-calico).
  const drawn = { calico: CALICO, tuxedo: TUXEDO, siamese: SIAMESE }
  const coatColours = Object.fromEntries(
    Object.keys(COATS).map(coat => {
      const { white, orange, dark, line, tickDark, tickLight } = drawn[coat].colours
      return [coat, { slots: COAT_SLOTS[coat], drawn: { white, orange, dark, line, tickDark, tickLight }, ways: COLOURWAYS[coat] }]
    }),
  )
  // The other animals the same way, by role: the roles picked, every role's
  // colour as drawn, the lines that follow each, the colourways, and the bed
  // (its role, its lines, its colours; their names are bed.<id>).
  for (const name of ANIMAL_NAMES) {
    coatColours[name] = {
      animal: true,
      slots: ANIMAL_SLOTS[name],
      drawn: drawnColours(ANIMAL_ART[name]),
      lines: ANIMAL_LINES[name],
      ways: ANIMAL_COLOURWAYS[name],
      bed: { role: BED_ROLES[name].colour, lines: BED_ROLES[name].lines, beds: BEDS[name] },
    }
  }
  writeFileSync(join(app, 'src', 'coat-colours.json'), `${JSON.stringify(coatColours, null, 2)}
`)

  const places = Object.keys(PLACE_ART)
  const worn = Object.fromEntries(
    places.map(place => [place, { head: PLACE_ART[place].head, beside: PLACE_ART[place].beside, effects: PLACE_ART[place].effects }]),
  )
  writeFileSync(
    join(app, 'src', 'place-art.js'),
    `// What the cat wears and has beside it in each place, and where the effects on its things play, from the same drawings as the Claude mod.\nwindow.PLACE_ART = ${JSON.stringify(worn)}\n`,
  )
  const cushions = Object.fromEntries(places.map(place => [place, PLACE_ART[place].cushion]))
  writeFileSync(join(app, 'src', 'place-cushions.json'), `${JSON.stringify(cushions, null, 2)}\n`)
  console.log(
    `src/poses.js rebuilt: ${Object.keys(poses).join(', ')}; src/cushions.json: ${CUSHIONS.length} cushions; src/place-art.js: ${places.join(', ')}`,
  )
} finally {
  rmSync(work, { recursive: true, force: true })
}
