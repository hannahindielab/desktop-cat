const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { test } = require('node:test')

const {
  ANIMALS,
  CAN_FOODS,
  CAN_LABELS,
  COATS,
  CUSHIONS,
  DEFAULT_ANIMAL,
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
} = require('../src/prefs')
const { customCushion } = require('../src/colours')

function prefsFile(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'desktop-cat-prefs-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))

  return path.join(root, '.desktop-cat', 'prefs.json')
}

test('nothing chosen yet: a calico cat that talks like a cat', t => {
  const prefs = readPrefs(prefsFile(t))

  assert.deepEqual(prefs, {})
  assert.equal(coatOf(prefs), 'calico')
  assert.equal(isVoiceOn(prefs), true)
})

test('a coat chosen here keeps the voice /cat-voice chose', t => {
  const file = prefsFile(t)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify({ voice: false }))

  writePrefs(file, { coat: 'tuxedo' })

  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { voice: false, coat: 'tuxedo' })
  assert.deepEqual(fs.readdirSync(path.dirname(file)), ['prefs.json'], 'no draft left behind')
})

test('the voice switched here keeps the coat', t => {
  const file = prefsFile(t)

  writePrefs(file, { coat: 'tuxedo' })
  writePrefs(file, { voice: false })

  const prefs = readPrefs(file)
  assert.equal(coatOf(prefs), 'tuxedo')
  assert.equal(isVoiceOn(prefs), false)
})

test('three coats to choose from, the Siamese among them, each with a poses set', t => {
  const file = prefsFile(t)

  assert.deepEqual(COATS.map(coat => coat.id), ['calico', 'tuxedo', 'siamese'])
  writePrefs(file, { coat: 'siamese' })
  assert.equal(coatOf(readPrefs(file)), 'siamese')

  // The poses built from the Claude cat's drawings hold every coat offered
  // here, and every other animal by its own name.
  const window = {}
  new Function('window', fs.readFileSync(path.join(__dirname, '..', 'src', 'poses.js'), 'utf8'))(window)
  assert.deepEqual(Object.keys(window.POSES), [
    ...COATS.map(coat => coat.id),
    ...ANIMALS.filter(animal => animal.id !== DEFAULT_ANIMAL).map(animal => animal.id),
  ])
})

test('the animal: the cat at first, another one chosen by name, the cat for one it does not know', t => {
  const file = prefsFile(t)

  // The cat first, then the animals this copy has colours for: the cockatiel among them.
  assert.equal(ANIMALS[0].id, 'cat')
  assert.ok(ANIMALS.some(animal => animal.id === 'cockatiel'))
  assert.deepEqual(ANIMALS.slice(1).map(animal => animal.id), Object.keys(require('../src/coat-colours.json')).filter(look => require('../src/coat-colours.json')[look].animal === true))
  assert.equal(animalOf(readPrefs(file)), 'cat', 'nothing chosen yet')
  writePrefs(file, { coat: 'tuxedo' })
  assert.equal(lookOf(readPrefs(file)), 'tuxedo', 'the cat wears its coat')
  writePrefs(file, { animal: 'cockatiel' })
  assert.equal(lookOf(readPrefs(file)), 'cockatiel', 'another animal is its own drawing')
  assert.equal(coatOf(readPrefs(file)), 'tuxedo', 'the coat kept for when it is the cat again')
  writePrefs(file, { animal: 'lion' })
  assert.equal(animalOf(readPrefs(file)), 'cat')
  assert.equal(lookOf(readPrefs(file)), 'tuxedo')
})

test('a coat it does not know, or a broken file, falls back to calico', t => {
  const file = prefsFile(t)
  fs.mkdirSync(path.dirname(file), { recursive: true })

  fs.writeFileSync(file, JSON.stringify({ coat: 'tabby' }))
  assert.equal(coatOf(readPrefs(file)), 'calico')

  fs.writeFileSync(file, '{"coat": "tux')
  assert.deepEqual(readPrefs(file), {})

  fs.writeFileSync(file, '["tuxedo"]')
  assert.deepEqual(readPrefs(file), {})
})

test('the cushion: its colours by name, the first one when unknown, kept beside the coat', t => {
  const file = prefsFile(t)

  assert.equal(cushionOf(readPrefs(file)).id, 'matcha', 'nothing chosen yet')
  writePrefs(file, { coat: 'tuxedo' })
  writePrefs(file, { cushion: 'berry' })

  const prefs = readPrefs(file)
  assert.equal(coatOf(prefs), 'tuxedo')
  assert.deepEqual(cushionOf(prefs), { id: 'berry', colour: '#B84C67', seam: '#903B4D' })
  assert.equal(cushionOf({ cushion: 'plaid' }).id, 'matcha')
  assert.equal(CUSHIONS.length, 8)
})

// The places' own checks are in scenes-unit.js, in a copy that has places; the
// public copy leaves both out for now, and has home alone.
if (require('../src/scenes').PLACES.length > 0) {
  require('./scenes-unit')
} else {
  test('with no places in this copy there is home alone, on the cushion chosen', t => {
    const file = prefsFile(t)

    assert.deepEqual(PLACES, [{ id: 'none' }])
    writePrefs(file, { cushion: 'berry', place: 'anywhere' })
    assert.equal(placeOf(readPrefs(file)).id, 'none', 'a place there is not: home')
    assert.equal(cushionNow(readPrefs(file)).colour, '#B84C67', 'the cushion chosen')
  })
}

test('the cans start coral with tuna in them, and keep to the colours and meats there are', () => {
  assert.deepEqual([canLabelOf(undefined).id, canFoodOf(undefined).id], ['coral', 'tuna'])
  assert.deepEqual([canLabelOf('berry').colour, canFoodOf('beef').food], ['#B84C67', '#B07D63'])
  assert.deepEqual([canLabelOf('plaid').id, canFoodOf('cake').id], ['coral', 'tuna'])
  assert.deepEqual(CAN_LABELS.map(label => label.id), ['coral', ...CUSHIONS.map(cushion => cushion.id)])
  assert.deepEqual(CAN_FOODS.map(food => food.id), ['tuna', 'salmon', 'chicken', 'beef'])
})

test("each coat keeps its own colourway, and the cushion and the cans' label may be a colour of one's own", t => {
  const file = prefsFile(t)
  writePrefs(file, {
    coat: 'tuxedo',
    coatWay: { calico: 'dilute-calico', tuxedo: 'grey-and-white' },
    coatCustom: { calico: { orange: '#2f2b2a' } },
  })
  const prefs = readPrefs(file)

  assert.equal(coatWayOf(prefs, 'tuxedo'), 'grey-and-white')
  assert.equal(coatWayOf(prefs, 'calico'), 'dilute-calico')
  assert.equal(coatWayOf(prefs, 'siamese'), 'seal-point', 'none kept: as drawn')
  assert.equal(coatWayOf({ coatWay: { tuxedo: 'blue-point' } }, 'tuxedo'), 'tuxedo', "another coat's colourway: as drawn")
  assert.equal(coatWayOf({ coatWay: 'custom' }, 'calico'), 'calico', 'not kept per coat: as drawn')
  assert.deepEqual(furOf(prefs, 'tuxedo'), { dark: '#8A909A' })
  const ownCalico = { orange: '#2F2B2A', white: '#F5F3F3', dark: '#3F3D3D' }
  assert.deepEqual(coatCustomOf(prefs, 'calico'), ownCalico, 'what is not picked is as drawn')
  assert.deepEqual(furOf({ ...prefs, coatWay: { calico: 'custom' } }, 'calico'), ownCalico)

  assert.deepEqual(cushionOf({ cushion: 'custom', cushionCustom: '#3a6ea5' }), customCushion('#3A6EA5'))
  assert.equal(cushionOf({ cushion: 'custom' }).id, 'matcha', 'no colour kept: the first cushion')
  assert.deepEqual(canLabelOf('custom', '#5b8c5a'), { id: 'custom', colour: '#5B8C5A' })
  assert.equal(canLabelOf('custom', 'green').id, 'coral', 'no colour: the first label')
})

test("another animal keeps its own colourway and its own bed, beside the cat's coats", t => {
  const file = prefsFile(t)
  writePrefs(file, {
    animal: 'cockatiel',
    coat: 'tuxedo',
    coatWay: { tuxedo: 'grey-and-white', cockatiel: 'custom' },
    coatCustom: { cockatiel: { grey: '#5b8c5a' } },
    bed: { cockatiel: 'custom' },
    bedCustom: { cockatiel: '#3a6ea5' },
  })
  const prefs = readPrefs(file)

  assert.equal(lookOf(prefs), 'cockatiel')
  assert.equal(coatWayOf(prefs, 'cockatiel'), 'custom')
  assert.equal(coatWayOf({ coatWay: { cockatiel: 'whiteface' } }, 'cockatiel'), 'whiteface')
  assert.deepEqual(furOf({ coatWay: { cockatiel: 'cinnamon' } }, 'cockatiel'), { grey: '#A68B76' })
  assert.equal(furOf(prefs, 'cockatiel').grey, '#5B8C5A')
  assert.equal(furOf(prefs, 'tuxedo').dark, '#8A909A', "the cat's coat keeps its own")

  assert.deepEqual(bedOf({ bed: { cockatiel: 'walnut-branch' } }, 'cockatiel'), { id: 'walnut-branch', colour: '#7E573F', custom: null })
  assert.deepEqual(bedOf(prefs, 'cockatiel'), { id: 'custom', colour: '#3A6EA5', custom: '#3A6EA5' })
  assert.deepEqual(bedOf({}, 'cockatiel'), { id: 'natural-branch', colour: null, custom: null }, 'none kept: as drawn')
  assert.deepEqual(bedOf({ bed: 'walnut-branch' }, 'cockatiel'), { id: 'natural-branch', colour: null, custom: null }, 'not kept per animal: as drawn')
})
