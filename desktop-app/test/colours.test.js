// The colours people pick: the desktop cat's reckoning (src/colours.js) is
// held to the Claude cat's (plugin/hooks/colours.ts), so both cats look alike.
const assert = require('node:assert/strict')
const path = require('node:path')
const { test } = require('node:test')
const { pathToFileURL } = require('node:url')

const {
  COAT_COLOURS,
  CUSTOM,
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
} = require('../src/colours')

// Node reads the plugin's TypeScript as it is, its types set aside.
const hooks = name => import(pathToFileURL(path.join(__dirname, '..', '..', 'plugin', 'hooks', name)).href)
const plugin = () => hooks('colours.ts')

// The cat's coats, and the other animals, which are picked by roles of their own.
const CATS = Object.keys(COAT_COLOURS).filter(look => COAT_COLOURS[look].animal !== true)
const ANIMALS = Object.keys(COAT_COLOURS).filter(look => COAT_COLOURS[look].animal === true)

// Colours to try: pale, dark, nearly black, nearly white, bright, grey.
const TRIES = ['#FFFFFF', '#000000', '#2F2B2A', '#F7F1E8', '#3A6EA5', '#E9C29A', '#808080', '#5B8C5A', '#B84C67', '#FF0000']

test('each coat\'s slots and colourways are the plugin\'s (rebuild with npm run poses)', async () => {
  const { COAT_SLOTS, COLOURWAYS } = await plugin()

  assert.deepEqual(CATS, Object.keys(COAT_SLOTS))
  for (const coat of Object.keys(COAT_SLOTS)) {
    assert.deepEqual(COAT_COLOURS[coat].slots, [...COAT_SLOTS[coat]], coat)
    assert.deepEqual(COAT_COLOURS[coat].ways, COLOURWAYS[coat].map(way => ({ id: way.id, fur: { ...way.fur } })), coat)
  }
})

test('a line follows its fur as the plugin works it out, and a cushion\'s seams too', async () => {
  const ts = await plugin()

  for (const coat of CATS) {
    const { drawn } = COAT_COLOURS[coat]
    for (const fur of COAT_COLOURS[coat].slots) {
      const line = drawn[ts.LINE_ON[fur]]
      for (const colour of TRIES) {
        assert.equal(lineFor(colour, drawn[fur], line), ts.lineFor(colour, drawn[fur], line), `${coat} ${fur} in ${colour}`)
      }
      assert.equal(lineFor(drawn[fur], drawn[fur], line), line, 'the drawn colour keeps the drawn line')
    }
  }
  for (const colour of TRIES) {
    assert.deepEqual(customCushion(colour), { id: CUSTOM, ...ts.customCushion(colour) }, colour)
  }
})

test('a coat wears the same furs as in the plugin, for every colourway and any picks', async () => {
  const ts = await plugin()
  const picks = [undefined, null, 'red', [], { orange: '#2f2b2a' }, { white: '#3A6EA5', dark: 'black', tail: '#123456' }]

  for (const coat of CATS) {
    const { slots, drawn } = COAT_COLOURS[coat]
    // The plugin leaves out the furs not picked; they are as drawn.
    const asWorn = fur => Object.fromEntries(slots.map(slot => [slot, fur[slot] ?? drawn[slot]]))
    for (const way of [...COAT_COLOURS[coat].ways.map(each => each.id), CUSTOM, 'lion', undefined]) {
      for (const custom of picks) {
        assert.deepEqual(asWorn(furIn(coat, wayOf(coat, way), custom)), asWorn(ts.furIn(coat, way, custom)), `${coat} ${way} ${JSON.stringify(custom)}`)
      }
    }
  }
})

test("each other animal's roles, colourways, lines, beds and drawn colours are the plugin's (rebuild with npm run poses)", async () => {
  const ts = await plugin()
  const { ANIMAL_ART } = await hooks('animal-art.ts')

  assert.deepEqual(ANIMALS, Object.keys(ts.ANIMAL_SLOTS))
  for (const animal of ANIMALS) {
    const colours = COAT_COLOURS[animal]
    assert.deepEqual(colours.slots, [...ts.ANIMAL_SLOTS[animal]], animal)
    assert.deepEqual(colours.ways, ts.ANIMAL_COLOURWAYS[animal].map(way => ({ id: way.id, fur: { ...way.fur } })), animal)
    assert.deepEqual(colours.lines, ts.ANIMAL_LINES[animal], animal)
    assert.deepEqual(colours.bed, { role: ts.BED_ROLES[animal].colour, lines: [...ts.BED_ROLES[animal].lines], beds: ts.BEDS[animal].map(bed => ({ ...bed })) }, animal)
    assert.deepEqual(colours.drawn, ts.drawnColours(ANIMAL_ART[animal]), animal)
  }
})

test('another animal wears the same colours and bed as in the plugin, for every colourway, bed and any picks', async () => {
  const ts = await plugin()
  const { ANIMAL_ART } = await hooks('animal-art.ts')
  const tries = [undefined, null, 'red', [], { orange: '#2f2b2a', grey: '#2f2b2a' }, { white: '#3A6EA5', yellow: 'black', cheek: '#123456' }, { orange: '#FFFFFF', grey: '#000000', white: '#808080', yellow: '#FF0000' }]
  const bedTries = [undefined, null, 'blue', '#5B8C5A', '#000000', '#FFFFFF']

  for (const animal of ANIMALS) {
    const { ways, bed } = COAT_COLOURS[animal]
    for (const way of [...ways.map(each => each.id), CUSTOM, 'lion', undefined]) {
      for (const custom of tries) {
        for (const chosen of [...bed.beds.map(each => each.id), CUSTOM, 'sofa', undefined]) {
          for (const bedCustom of bedTries) {
            const page = animalVariables(animal, furIn(animal, wayOf(animal, way), custom), bedColourOf(animal, chosen, bedCustom))
            const drawn = ts.animalColours(animal, ANIMAL_ART[animal], ts.animalFurIn(animal, way, custom), ts.bedColourIn(animal, chosen, bedCustom))
            const label = `${animal} ${way} ${JSON.stringify(custom)} ${chosen} ${bedCustom}`
            assert.deepEqual(page, Object.fromEntries(Object.entries(drawn).map(([role, colour]) => [`--animal-${role}`, colour])), label)
          }
        }
      }
    }
  }
})

test("another animal's bed: one it has, or custom with a colour; its first for any other", () => {
  assert.equal(bedIdOf('cockatiel', 'walnut-branch'), 'walnut-branch')
  assert.equal(bedColourOf('cockatiel', 'walnut-branch'), '#7E573F')
  assert.equal(bedIdOf('cockatiel', 'sofa'), 'natural-branch', 'a bed it does not have: its first, as drawn')
  assert.equal(bedColourOf('cockatiel', 'sofa'), null)
  assert.equal(bedIdOf('cockatiel', CUSTOM, '#a1b2c3'), CUSTOM)
  assert.equal(bedColourOf('cockatiel', CUSTOM, '#a1b2c3'), '#A1B2C3')
  assert.equal(bedIdOf('cockatiel', CUSTOM, 'red'), 'natural-branch', 'custom with no colour is as drawn')
  assert.equal(bedColourOf('cockatiel', CUSTOM, 'red'), null)

  // As drawn, nothing is set; the walnut branch sets the branch and its lines.
  assert.deepEqual(animalVariables('cockatiel', furIn('cockatiel', 'normal-grey'), null), {})
  assert.deepEqual(Object.keys(animalVariables('cockatiel', {}, '#7E573F')).sort(), ['--animal-perch', '--animal-perch-end', '--animal-perch-line'])
  // The whiteface's cheeks are its face's white; a lutino's wing patch is whiter and its beak
  // and feet pink, roles a colourway sets beyond those picked, their lines following.
  assert.equal(animalVariables('cockatiel', furIn('cockatiel', 'whiteface'), null)['--animal-cheek'], '#F4F2EE')
  const lutino = animalVariables('cockatiel', furIn('cockatiel', 'lutino'), null)
  assert.equal(lutino['--animal-cream'], '#FBF5E8')
  assert.equal(lutino['--animal-beak'], '#E9B8AE')
  assert.match(lutino['--animal-feet-line'], /^#[0-9A-F]{6}$/, 'the toes follow the feet')
  assert.match(lutino['--animal-cream-line'], /^#[0-9A-F]{6}$/, 'the wing patch lines follow it')
  // Its variables go through furVariables, which the page is painted from.
  assert.deepEqual(furVariables('cockatiel', furIn('cockatiel', 'cinnamon'), '#7E573F'), animalVariables('cockatiel', furIn('cockatiel', 'cinnamon'), '#7E573F'))
})

test('the page is told only the furs that differ from the drawing, with their lines', () => {
  assert.deepEqual(furVariables('calico', furIn('calico', 'calico')), {}, 'the calico as drawn sets nothing')
  assert.deepEqual(furVariables('calico', customOf('calico', {})), {}, 'nor does a custom coat with nothing picked')

  const dilute = furVariables('calico', furIn('calico', 'dilute-calico'))
  assert.deepEqual(Object.keys(dilute).sort(), ['--fur-dark', '--fur-dark-line', '--fur-orange', '--fur-orange-line'])
  assert.equal(dilute['--fur-orange'], '#E9C29A')
  assert.equal(dilute['--fur-orange-line'], lineFor('#E9C29A', '#E58B3F', '#87542B'))

  // A nearly black fur gets a lighter line, not one darker still.
  const black = furVariables('tuxedo', customOf('tuxedo', { dark: '#111111' }))['--fur-dark-line']
  assert.ok(parseInt(black.slice(1, 3), 16) > 0x11, black)
  assert.deepEqual(furVariables('tuxedo', { dark: 'black', tail: '#123456' }), {}, 'no colour, no fur: nothing')
})

test('a colour is # and six hex digits', () => {
  assert.deepEqual(['#a1B2c3', '#ABC', 'ABCDEF', '#GGGGGG', 12, null].map(isColour), [true, false, false, false, false, false])
})
