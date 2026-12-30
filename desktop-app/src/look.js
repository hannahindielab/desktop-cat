// The appearance window: how the cat and its cans look, and where the cat is,
// on two pages under a live picture of them. Each choice is asked of the main
// program, which keeps it and tells the cat; the window shows what it says
// came of the ask.
const stand = document.getElementById('stand')
const cat = document.getElementById('cat')
const canSpot = document.getElementById('cans')
const picker = document.getElementById('picker')
const wheel = picker.querySelector('hex-color-picker')
const hexBox = picker.querySelector('hex-input')
const slotsRow = document.querySelector('[data-slots]')

// The picture's cat at the sizes it may be, against the medium one.
const SIZES = { small: 0.82, medium: 1, large: 1.12 }
// A colour of one's own: the coat's custom colourway, the cushion's and the
// label's. The main program works out the lines that follow it.
const CUSTOM = 'custom'
// A custom coat's furs, in the order its slots are named.
const SLOT_WORDS = ['look.slotMain', 'look.slotSecond', 'look.slotThird']
// The furs' colour variables the poses take; any not set shows as drawn. Another
// animal's (--animal-<role>) differ by animal: those set last are cleared too.
const FUR_VARIABLES = ['white', 'orange', 'dark'].flatMap(fur => [`--fur-${fur}`, `--fur-${fur}-line`])
let paintedLast = []
// While a colour is dragged, it is asked for this often, and the last always.
const PICK_EVERY_MS = 40

let now = null
let choices = null
// The window's words, once the main program has sent them (src/text.js).
let t = () => ''
// Where each choice's names are in the tables: the cushions and the cans'
// labels share the colour names.
const NAMES = {
  animal: 'animal',
  coat: 'coat',
  coatWay: 'colourway',
  size: 'size',
  cushion: 'colour',
  bed: 'bed',
  canLabel: 'colour',
  canFood: 'food',
  place: 'place',
  placeVolume: 'volume',
}
const nameOf = (name, id) => (id === CUSTOM ? t('look.custom') : t(`${NAMES[name]}.${id}`))
// Sitting beside the cans; asleep on the cushion while its colour, or the
// place that brings one, is chosen.
const RESTING_FOR = ['cushion', 'cushionCustom', 'bed', 'bedCustom', 'place']
let picturePose = 'working'
let drawn = ''

const drawingOf = source =>
  document.adoptNode(new DOMParser().parseFromString(source, 'image/svg+xml').documentElement)
const find = (list, id) => list.find(choice => choice.id === id) ?? list[0]
const placeNow = () => find(choices.places, now.place)
// In a place, the cat lies on the place's cushion, not the one chosen.
const cushionNow = () => placeNow().cushion ?? now.paint.cushion

/** The drawing worn now, by the name its poses go by: the cat's coat, or the other animal. */
const lookNow = () => (now.animal === 'cat' ? now.coat : now.animal)

function paintPicture() {
  const wanted = `${lookNow()} ${picturePose} ${now.place}`

  // Drawn again only when it changes, so its moves keep going; dressed for its place.
  if (wanted !== drawn) {
    cat.replaceChildren(drawingOf(window.dressed(window.POSES[lookNow()][picturePose], now.place)))
    drawn = wanted
  }

  const cushion = cushionNow()
  const food = find(choices.foods, now.canFood)
  stand.classList.toggle('lying', picturePose === 'resting' && cat.firstElementChild?.dataset.frame !== 'sitting')
  // The coat's furs in their colourway (or another animal's colours and its
  // bed's): only those that differ from the drawing.
  for (const variable of [...FUR_VARIABLES, ...paintedLast]) {
    stand.style.removeProperty(variable)
  }
  for (const [variable, colour] of Object.entries(now.paint.fur)) {
    stand.style.setProperty(variable, colour)
  }
  paintedLast = Object.keys(now.paint.fur)
  stand.style.setProperty('--cushion', cushion.colour)
  stand.style.setProperty('--cushion-seam', cushion.seam)
  stand.style.setProperty('--label', now.paint.label)
  stand.style.setProperty('--food', food.food)
  stand.style.setProperty('--food-dark', food.dark)
  stand.style.setProperty('--food-light', food.light)
  stand.style.transform = `scale(${SIZES[now.size] ?? 1})`
  canSpot.style.opacity = now.cansShown ? '1' : '0'
  // Beside it what it eats: the cans, or a cockatiel's millet sprays.
  const eats = foodOf(lookNow())
  if (canSpot.dataset.food !== eats) {
    canSpot.replaceChildren(drawingOf((eats === 'millet' ? window.MILLET : window.CANS)['5 full']))
    canSpot.dataset.food = eats
  }
}

/** What the drawing worn eats: millet for a cockatiel, cans for any other (src/cans.js). */
function foodOf(look) {
  return window.FOOD_OF[look] ?? 'cans'
}

/**
 * The cans' words, or the millet's beside an animal that eats it: each such
 * element names both (data-i18n for the cans, data-millet for the millet),
 * and keeps the one shown in data-i18n, so a change of language keeps it. The
 * cans' flavour has no millet to match, so it is put away.
 */
function wordsFor(food) {
  for (const element of document.querySelectorAll('[data-millet]')) {
    element.dataset.cans ??= element.dataset.i18n
    element.dataset.i18n = food === 'millet' ? element.dataset.millet : element.dataset.cans
    for (const part of element.dataset.i18n.split(';')) {
      const [, attribute, key] = part.trim().match(/^(?:\[([\w-]+)\])?(.+)$/)
      if (attribute === undefined) {
        element.textContent = t(key)
      } else {
        element.setAttribute(attribute, t(key))
      }
    }
  }
  document.querySelectorAll('[data-cans-only]').forEach(row => {
    row.hidden = food !== 'cans'
  })
}

function ask(name, value) {
  if (name !== 'placeVolume') {
    picturePose = RESTING_FOR.includes(name) ? 'resting' : 'working'
  }

  window.look.set({ [name]: value })
}

// A picked colour is asked for a moment later, so dragging across the picker
// asks a few times a second, not at every move, and always for where it stops.
let pickWaiting = null
let pickTimer = 0
function askSoon(name, value) {
  pickWaiting = { name, value }
  if (pickTimer === 0) {
    pickTimer = setTimeout(askWaiting, PICK_EVERY_MS)
  }
}

/** Asks for the colour still waiting, at once: before whatever is chosen next. */
function askWaiting() {
  clearTimeout(pickTimer)
  pickTimer = 0
  if (pickWaiting !== null) {
    const { name, value } = pickWaiting
    pickWaiting = null
    ask(name, value)
  }
}

/** Fits the window to its page: the picker, when open, inside it too. */
function fit() {
  const page = document.body.getBoundingClientRect().height
  const pickerEnd = picker.hidden ? 0 : picker.offsetTop + picker.offsetHeight + 12
  window.look.fit(Math.max(page, pickerEnd))
}

/** Shows one page, and fits the window to it. */
function showPage(name) {
  for (const tab of document.querySelectorAll('[data-tab]')) {
    const isThis = tab.dataset.tab === name
    tab.classList.toggle('on', isThis)
    tab.setAttribute('aria-selected', String(isThis))
  }

  for (const page of document.querySelectorAll('[data-page]')) {
    page.hidden = page.dataset.page !== name
  }

  closePicker()
  fit()
}

/** Buttons side by side, one chosen. */
function segments(name, options) {
  return options.map(option => {
    const button = document.createElement('button')
    button.className = 'segment'
    button.dataset.value = option.id
    button.textContent = nameOf(name, option.id)
    button.addEventListener('click', () => ask(name, option.id))

    return button
  })
}

/** Round colours in a row, one ringed; each says its name. */
function swatches(name, options, colourOf) {
  return options.map(option => {
    const button = document.createElement('button')
    button.className = 'swatch'
    button.dataset.value = option.id
    button.title = nameOf(name, option.id)
    button.setAttribute('aria-label', nameOf(name, option.id))
    button.style.setProperty('--swatch', colourOf(option))
    button.addEventListener('click', () => {
      closePicker()
      ask(name, option.id)
    })

    return button
  })
}

/** A colourway's swatch: its colours round the circle, in slot order. */
function wayFill(colours) {
  if (colours.length === 3) {
    return `conic-gradient(${colours[0]} 0 120deg, ${colours[1]} 0 240deg, ${colours[2]} 0)`
  }

  return `linear-gradient(135deg, ${colours[0]} 50%, ${colours[1]} 50%)`
}

/** The furs of the coat (or the other animal's roles) worn now, in a colourway's colours or its own. */
const wayColours = fur => {
  const { slots, drawn } = choices.coatColours[lookNow()]
  return slots.map(slot => fur[slot] ?? drawn[slot])
}

/** The rainbow-ringed swatch that ends a row: a colour of one's own. */
function customSwatch(onClick) {
  const button = document.createElement('button')
  button.className = 'swatch custom'
  button.dataset.value = CUSTOM
  button.title = t('look.custom')
  button.setAttribute('aria-label', t('look.custom'))
  button.addEventListener('click', () => onClick(button))

  return button
}

// The coat whose colourways and slots are shown, to fill them anew for another.
let waysOf = null

/** The coat's (or other animal's) colourways, its custom one last, and the custom one's slots; and another animal's beds. */
function fillWays() {
  waysOf = lookNow()
  fillBeds()
  const { slots, ways } = choices.coatColours[lookNow()]
  const buttons = ways.map(way => {
    const button = document.createElement('button')
    button.className = 'swatch way'
    button.dataset.value = way.id
    button.title = nameOf('coatWay', way.id)
    button.setAttribute('aria-label', nameOf('coatWay', way.id))
    button.style.setProperty('--way', wayFill(wayColours(way.fur)))
    button.addEventListener('click', () => {
      closePicker()
      ask('coatWay', way.id)
    })

    return button
  })
  // Its own colourway opens on its first fur at once, ready to be picked.
  buttons.push(
    customSwatch(() => {
      ask('coatWay', CUSTOM)
      showSlots(true)
      slotsRow.querySelector('.slot').click()
    }),
  )
  document.querySelector('[data-look="coatWay"]').replaceChildren(...buttons)

  slotsRow.replaceChildren(
    ...slots.map((fur, at) => {
      const button = document.createElement('button')
      button.className = 'slot'
      button.dataset.fur = fur
      // A part's own name where the animal has one (the cockatiel's body, head and
      // cheeks), else the slot's place: main, second, third.
      const part = `look.part.${lookNow()}.${fur}`
      button.append(document.createElement('i'), t(window.i18next.exists(part) ? part : SLOT_WORDS[at]))
      button.addEventListener('click', () =>
        openPicker(button, now.coatCustom[fur], colour => askSoon('coatFur', { fur, colour })),
      )

      return button
    }),
  )
}

/**
 * Another animal's beds (the cockatiel's branch, say): each in
 * its colour, the first as drawn, and a colour of one's own last.
 */
function fillBeds() {
  const colours = choices.coatColours[lookNow()]
  const row = document.querySelector('[data-look="bed"]')
  if (colours?.bed === undefined) {
    row.replaceChildren()
    return
  }
  const drawnBed = colours.drawn[colours.bed.role]
  row.replaceChildren(
    ...swatches('bed', colours.bed.beds, bed => bed.colour ?? drawnBed),
    customSwatch(ownColour('bedCustom', () => colours.bed.beds.find(bed => bed.id === now.bed)?.colour ?? drawnBed)),
  )
}

/** Shows the custom colourway's slots under the colourways, or puts them away. */
function showSlots(shown) {
  if (slotsRow.hidden === shown) {
    slotsRow.hidden = !shown
    if (!shown && picker.dataset.for === 'coat') {
      closePicker()
    }
    fit()
  }
}

/** The custom swatches and slots in the colours chosen now. */
function showCustom() {
  const ownWay = document.querySelector('[data-look="coatWay"] .custom')
  ownWay.style.setProperty('--swatch', wayFill(wayColours(now.coatCustom)))
  for (const slot of slotsRow.children) {
    slot.querySelector('i').style.setProperty('--swatch', now.coatCustom[slot.dataset.fur])
  }
  // The slots show while the coat wears its own colourway.
  showSlots(now.coatWay === CUSTOM)

  for (const [name, colour] of [
    ['cushion', now.cushionCustom],
    ['canLabel', now.canLabelCustom],
    ['bed', now.bedCustom],
  ]) {
    const swatch = document.querySelector(`[data-look="${name}"] .custom`)
    if (swatch === null) {
      continue
    }
    swatch.classList.toggle('empty', colour === null)
    if (colour === null) {
      swatch.style.removeProperty('--swatch')
    } else {
      swatch.style.setProperty('--swatch', colour)
    }
  }
}

// The picker: under what opened it, or over it where the window ends sooner
// and the picture stays in sight; what is picked is asked for as it is dragged.
let picking = null

function openPicker(anchor, colour, onPick) {
  closePicker()
  picking = onPick
  picker.dataset.for = anchor.classList.contains('slot') ? 'coat' : 'colour'
  anchor.classList.add('open')
  wheel.color = colour
  hexBox.color = colour
  picker.hidden = false

  const box = anchor.getBoundingClientRect()
  const width = document.documentElement.clientWidth
  const left = Math.min(Math.max(8, box.left + box.width / 2 - picker.offsetWidth / 2), width - picker.offsetWidth - 8)
  // Under it if the page has room; over it if that keeps clear of the
  // picture; else under it, the window growing to hold it.
  const pictureEnd = document.querySelector('.preview').getBoundingClientRect().bottom + scrollY
  const under = box.bottom + scrollY + 8
  const over = box.top + scrollY - 8 - picker.offsetHeight
  const page = document.body.getBoundingClientRect().height
  const top = under + picker.offsetHeight <= page - 8 || over < pictureEnd + 8 ? under : over
  picker.style.left = `${left}px`
  picker.style.top = `${top}px`
  fit()
}

function closePicker() {
  askWaiting()
  if (picker.hidden) {
    return
  }

  picker.hidden = true
  picking = null
  delete picker.dataset.for
  document.querySelectorAll('.open').forEach(opened => opened.classList.remove('open'))
  fit()
}

function picked(colour) {
  // Typed short, as #abc, it is the colour #aabbcc.
  const full = /^#[0-9a-f]{3}$/i.test(colour) ? colour.replace(/[0-9a-f]/gi, digit => digit + digit) : colour
  if (picking !== null && /^#[0-9a-f]{6}$/i.test(full)) {
    picking(full.toUpperCase())
  }
}

function showNow(next) {
  now = next

  for (const group of document.querySelectorAll('[data-look]')) {
    for (const button of group.children) {
      button.classList.toggle('on', button.dataset.value === now[group.dataset.look])
    }
  }

  // Another coat (or animal) has its own colourways, and an animal its own beds.
  if (waysOf !== lookNow()) {
    closePicker()
    fillWays()
    showNow(now)
    return
  }

  const names = { cushion: choices.cushions, canLabel: choices.labels, canFood: choices.foods }
  for (const [name, list] of Object.entries(names)) {
    const id = now[name] === CUSTOM ? CUSTOM : find(list, now[name]).id
    document.querySelector(`[data-named="${name}"]`).textContent = nameOf(name, id)
  }
  document.querySelector('[data-named="coatWay"]').textContent = nameOf('coatWay', now.coatWay)
  if (now.bed !== null) {
    // What it sleeps on is its own: the cockatiel's perch, say.
    document.querySelector('[data-bed-label]').textContent = t(`look.bed.${now.animal}`)
    document.querySelector('[data-named="bed"]').textContent = nameOf('bed', now.bed)
  }
  showCustom()

  for (const toggle of document.querySelectorAll('[data-switch]')) {
    const isOn = now[toggle.dataset.switch] === true
    toggle.classList.toggle('on', isOn)
    toggle.setAttribute('aria-checked', String(isOn))
  }
  document.querySelectorAll('[data-needs-cans]').forEach(row => row.classList.toggle('is-off', !now.cansShown))
  wordsFor(foodOf(lookNow()))

  // In a place, its cushion is the place's, and its volume can be set.
  const isInPlace = now.place !== 'none'
  if (isInPlace) {
    document.querySelector('[data-named="cushion"]').textContent = t('look.cushionFollowsPlace', {
      place: nameOf('place', placeNow().id),
    })
  }
  document.querySelectorAll('[data-follows-place]').forEach(row => row.classList.toggle('is-off', isInPlace))
  // Only the cat has coats and a cushion to choose; another animal has its bed.
  document.querySelectorAll('[data-cat-only]').forEach(row => {
    row.hidden = now.animal !== 'cat'
  })
  document.querySelectorAll('[data-animal-only]').forEach(row => {
    row.hidden = now.animal === 'cat'
  })
  document.querySelectorAll('[data-needs-place]').forEach(row => row.classList.toggle('is-off', !isInPlace))
  paintPicture()
}

// A colour of one's own ends the cushions, the beds and the labels: chosen at
// once, in the colour last picked or else the one chosen now, and the picker
// opens on it.
const ownColour = (keptAs, colourNow) => swatch => {
  const colour = now[keptAs] ?? colourNow()
  ask(keptAs, colour)
  openPicker(swatch, colour, picked => askSoon(keptAs, picked))
}

async function start() {
  t = await window.startText(window.look.text)
  const answer = await window.look.get()
  choices = answer.choices
  // With no places in this copy there is only the one page: no tabs at all.
  if (choices.places.length <= 1) {
    document.querySelector('.tabs').style.display = 'none'
  }

  const fill = (name, buttons) => document.querySelector(`[data-look="${name}"]`).replaceChildren(...buttons)
  fill('animal', segments('animal', choices.animals))
  fill('coat', segments('coat', choices.coats))
  fill('size', segments('size', choices.sizes))
  fill('cushion', [
    ...swatches('cushion', choices.cushions, cushion => cushion.colour),
    customSwatch(ownColour('cushionCustom', () => now.paint.cushion.colour)),
  ])
  fill('canLabel', [
    ...swatches('canLabel', choices.labels, label => label.colour),
    customSwatch(ownColour('canLabelCustom', () => now.paint.label)),
  ])
  fill('canFood', swatches('canFood', choices.foods, food => food.food))
  fill('place', segments('place', choices.places))
  fill('placeVolume', segments('placeVolume', choices.placeVolumes))
  document.querySelector('[data-switch="cansShown"]').addEventListener('click', () => {
    picturePose = 'working'
    window.look.set({ cansShown: !now.cansShown })
  })
  document.querySelector('[data-switch="effectsOn"]').addEventListener('click', () => window.look.set({ effectsOn: !now.effectsOn }))
  for (const tab of document.querySelectorAll('[data-tab]')) {
    tab.addEventListener('click', () => showPage(tab.dataset.tab))
  }
  wheel.addEventListener('color-changed', event => {
    hexBox.color = event.detail.value
    picked(event.detail.value)
  })
  hexBox.addEventListener('color-changed', event => {
    wheel.color = event.detail.value
    picked(event.detail.value)
  })
  picker.querySelector('.done').addEventListener('click', closePicker)
  // A click anywhere else puts the picker away; so does Esc.
  document.addEventListener('pointerdown', event => {
    if (!picker.hidden && !picker.contains(event.target) && event.target.closest('.swatch.custom, .slot') === null) {
      closePicker()
    }
  })
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      closePicker()
    }
  })
  canSpot.replaceChildren(drawingOf(window.CANS['5 full']))
  canSpot.dataset.food = 'cans'

  window.look.onNow(showNow)
  showNow(answer.now)
  fit()
}

start()
