// Rebuilds src/cans.js and src/can-choices.json from the cans' drawing
// (tools/can-art.mjs): every stack the cans can show, from five cans down to
// the one empty can, its open can full, low or eaten; and the label colours
// and meats a person may give them.
//
// Run from the desktop app's folder: node tools/build-cans.mjs
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { FOODS, LABEL_COLOURS, stack } from './can-art.mjs'
import { EATS_MILLET, millet } from './millet-art.mjs'

const app = join(dirname(fileURLToPath(import.meta.url)), '..')
const LEVELS = ['full', 'low', 'empty']

// Keyed by how many cans are left and how full the open one is: "3 low".
const stacks = {}
// The millet sprays the same way: "3 low" is three sprays, the next to go half eaten.
const sprays = {}
for (let count = 0; count <= 5; count += 1) {
  for (const level of LEVELS) {
    stacks[`${count} ${level}`] = stack(count * 20, level)
    sprays[`${count} ${level}`] = millet(count * 20, level)
  }
}
// What an animal eats that is not cans.
const eats = Object.fromEntries(EATS_MILLET.map(animal => [animal, 'millet']))

writeFileSync(
  join(app, 'src', 'cans.js'),
  '// The cans beside the cat, built from tools/can-art.mjs: each stack they can show;\n' +
    '// and the millet sprays beside an animal that eats them (tools/millet-art.mjs).\n' +
    `window.CANS = ${JSON.stringify(stacks)}\nwindow.MILLET = ${JSON.stringify(sprays)}\nwindow.FOOD_OF = ${JSON.stringify(eats)}\n`,
)
// The app knows each choice by its id; its names are in src/locales (colour.coral, food.tuna).
const withoutNames = choices => choices.map(({ label, ...choice }) => choice)
writeFileSync(
  join(app, 'src', 'can-choices.json'),
  `${JSON.stringify({ labels: withoutNames(LABEL_COLOURS), foods: withoutNames(FOODS) }, null, 2)}\n`,
)
console.log(`src/cans.js rebuilt: ${Object.keys(stacks).length} stacks, ${Object.keys(sprays).length} millet bundles; src/can-choices.json: ${LABEL_COLOURS.length} labels, ${FOODS.length} foods`)
