import { ANIMAL_ART } from './animal-art'
import type { AnimalArt, AnimalName, Drawing, Head, Layer, Moving, Part } from './animal-art'
import {
  CALL_BUBBLE,
  CLOUD,
  CLOUD_HOLD,
  KEYBOARD,
  KEYS,
  RAINCLOUD,
  SCENES,
  TAP_HOLD,
  TAP_PAUSE,
  TAP_REACH_SECONDS,
  TAP_SECONDS,
  TALK_BUBBLE,
  TRAIL,
  WORK_SPARK,
  falling,
  floatingZs,
  hearts,
  move,
  scene,
  spin,
  tapRound,
} from './cats'
import type { Dress } from './cats'
import { animalFromPage, animalInColours } from './colours'

// The other animals' poses, made the cat's way (cats.ts). Each animal is the
// drawing she approved, placed in the cat's own window (sitting, or lying in
// its bed), as tall as the cat and standing where it stands, so whatever is
// placed round the cat is where it is for them too: the bubbles, the thought
// cloud, the keyboard, hearts, Zs and the raincloud, a place's things, the
// cans, where a hand pats its head. A pose draws over the drawing only what it
// changes, as the cat's do: its eyes (open and blinking, shut, smiling, sad)
// and its mouth (open while talking, a frown when sad), sized to its eyes. The
// cockatiel, with no front paws, hops about on the keyboard to type.

const SITTING_FRAME = '45 30 1940 1940'
const LYING_FRAME = '-33 -428 2574 2574'
// The cat's, in those units: its eyes' middle and size, sitting and asleep;
// where its front paws come down on the keyboard; the ground it sits on.
const CAT = {
  eyes: { x: 837.5, y: 540.5, r: 21.5, apart: 258 },
  asleep: { x: 826, y: 1232.5, width: 102.5, apart: 358 },
  paws: { left: 555, right: 760 },
  ground: 1900,
  height: 1814,
}
const BARE: Dress = { head: { sitting: '', lying: '' }, beside: { sitting: '', lying: '' } }

const round = (value: number) => Math.round(value * 100) / 100

/** A point of a drawing, in the cat's window. */
const at = (drawing: Drawing, x: number, y: number): [number, number] => [
  round(drawing.place.x + drawing.place.scale * x),
  round(drawing.place.y + drawing.place.scale * y),
]

/** A drawing in its place, but the layers of the roles left out; before a role's layer, anything given for it; only within what the attribute given (a clip or a mask) lets through, if one is. */
const placed = (drawing: Drawing, without: string[] = [], before: Record<string, string> = {}, within = '') => {
  // A layer taken away leaves its shape painted the colour of the face round it
  // (Drawing.skin), so the layers beneath, reaching under it, do not show there.
  const skin = (layer: Layer) => {
    const role = drawing.skin[layer.role]
    return role === undefined ? '' : `<path ${paintedOver(colourOf(drawing, role))} stroke-width="3" stroke-linejoin="round" d="${layer.d}"/>`
  }
  const layers = drawing.layers
    .map((layer: Layer) =>
      without.includes(layer.role) ? skin(layer) : `${before[layer.role] ?? ''}<path ${painted(layer.colour)} d="${layer.d}"/>`,
    )
    .join('')
  return `<g transform="translate(${drawing.place.x} ${drawing.place.y}) scale(${drawing.place.scale})">${within === '' ? layers : `<g ${within}>${layers}</g>`}</g>`
}

/**
 * How a shape takes a colour: as its fill, or, for a colour a page sets (a
 * CSS variable, as the desktop cat's poses have them), by style, as a
 * variable only works there.
 */
const painted = (colour: string) => (colour.startsWith('var(') ? `style="fill:${colour}"` : `fill="${colour}"`)
/** ...and, for a shape painted a little past its edge, its outline in the same colour. */
const paintedOver = (colour: string) =>
  colour.startsWith('var(') ? `style="fill:${colour};stroke:${colour}"` : `fill="${colour}" stroke="${colour}"`
/** The colour of a drawing's layer of the role named. */
const colourOf = (drawing: Drawing, role: string | undefined) =>
  drawing.layers.find(layer => layer.role === role)?.colour ?? '#000'

/** A closed shape through the points given. */
const polygon = (points: number[][]) => `M${points.map(([x = 0, y = 0]) => `${x} ${y}`).join('L')}Z`

// The head moves as the cat's does (cats.ts): still, nodding down and back up,
// or tilting from side to side about its chin; the body stays. The moves are
// the cat's, sized to the animal.
type HeadMove =
  | { kind: 'still' }
  | { kind: 'nodding'; from: number; to: number; dur: number }
  | { kind: 'tilting'; angle: number; dur: number }
  | { kind: 'glancing'; angle: number; dur: number }
const still: HeadMove = { kind: 'still' }
const nodding = (from: number, to: number, dur: number): HeadMove => ({ kind: 'nodding', from, to, dur })
const tilting = (angle: number, dur: number): HeadMove => ({ kind: 'tilting', angle, dur })
/** Turning to look one way and the other, with its eyes (as the eyes glance while waiting). */
const glancing = (angle: number, dur: number): HeadMove => ({ kind: 'glancing', angle, dur })

// The tail moves as the pose has it: still, held at an angle, a quick shake now
// and then (a short tail's twitch, a long one's wag: once every so many
// seconds, the shake the size given), or a flick at given moments (landing a
// hop). The crest shows the mood: turned up (less than 0) or down, still, or
// fluttering a little about it.
type TailMove =
  | { kind: 'held'; angle: number }
  | { kind: 'shaking'; every: number; size: number; gentle?: boolean }
  | { kind: 'flicking'; at: number[]; loop: number; angle: number }
type CrestMove = { angle: number; swing: number; dur: number }
/**
 * Everything a pose moves of a drawing: its head; its tail; its crest; its nose
 * wiggling now and then (once every so many seconds); its beak opening and
 * closing as it talks (once every so many seconds); its front paw reaching out
 * and tapping, as the cat's does calling.
 */
type Moves = { head: HeadMove; tail?: TailMove; crest?: CrestMove; nose?: number; beak?: number; reach?: boolean }

// A quick shake of a tail: its angles, over this long, then still till the next;
// and a gentle one, a small shake or two, for calm moments.
const SHAKE = { angles: [0, 7, -5, 6, -3, 0, 0], seconds: 0.4 }
const GENTLE_SHAKE = { angles: [0, 4, -3, 2, 0, 0], seconds: 0.35 }
// A nose's wiggle: twitching up twice, squeezed a little, over this long.
const WIGGLE = { scales: ['1 1', '1.1 0.74', '1 1', '1.1 0.74', '1 1', '1 1'], seconds: 0.5 }
// A beak talking opens as the cat's mouth does (cats.ts OPENINGS), at most this far (its drawing's units).
const BEAK_OPENINGS = [0.15, 0.9, 0.35, 1, 0.15]
const BEAK_OPEN = 14
// A paw reaching to tap, as the cat's (cats.ts TAP_*): how far it reaches and lifts (the cat's window).
const REACH = 76
const LIFT = 40
const TAP_ROUND_ANIMAL = tapRound(TAP_SECONDS, TAP_PAUSE)

/** A burst at the start of each round: its values and when they come (shares of the round), still for the rest. */
const burst = (values: string[], seconds: number, every: number) => {
  const share = Math.min(0.45, seconds / every)
  const steps = values.length - 2
  return { values, keyTimes: values.map((_, i) => (i <= steps ? round((share * i) / steps) : 1)) }
}

/** A group turning about a point (the cat's window) as the tail or crest move given says; closed by the caller. */
const turning = (turn: TailMove | CrestMove, about: number[]) => {
  const [x = 0, y = 0] = about
  if ('swing' in turn) {
    return turn.swing === 0
      ? `<g transform="rotate(${turn.angle} ${x} ${y})">`
      : `<g>${spin([turn.angle - turn.swing, turn.angle + turn.swing, turn.angle - turn.swing], `${x} ${y}`, turn.dur)}`
  }
  switch (turn.kind) {
    case 'held':
      return `<g transform="rotate(${turn.angle} ${x} ${y})">`
    case 'shaking': {
      const shake = turn.gentle === true ? GENTLE_SHAKE : SHAKE
      const { values, keyTimes } = burst(
        shake.angles.map(angle => `${round(angle * turn.size)} ${x} ${y}`),
        shake.seconds,
        turn.every,
      )
      return `<g><animateTransform attributeName="transform" type="rotate" values="${values.join(';')}" keyTimes="${keyTimes.join(';')}" dur="${turn.every}s" repeatCount="indefinite"/>`
    }
    case 'flicking': {
      // Up as it lands, and back: still between.
      const points: [number, number][] = [[0, 0]]
      for (const t of turn.at) {
        points.push([t, 0], [t + 0.06, turn.angle], [t + 0.18, 0])
      }
      points.push([turn.loop, 0])
      const times = points.map(([t]) => round(Math.min(1, t / turn.loop)))
      return `<g><animateTransform attributeName="transform" type="rotate" values="${points.map(([, a]) => `${a} ${x} ${y}`).join(';')}" keyTimes="${times.join(';')}" dur="${turn.loop}s" repeatCount="indefinite"/>`
    }
  }
}

/**
 * A drawing with its parts moving apart from its body: the tail behind it
 * (Drawing.tail), and the head in front (Head) carrying what goes on it (its
 * eyes, mouth, tears, what a place puts on its head), its crest (Head.crest),
 * which turns on its own, its nose (Drawing.nose) and its beak (Drawing.beak);
 * and, calling, a front paw reaching out to tap (Drawing.paw). Where a part
 * moves away, what lies beneath it shows (its under). Still, they show the
 * drawing as it is: each part reaches a little past its cut (OVERLAP, through
 * even colour), over the body's edge there, so no seam shows between them. A
 * head lying in a bed (Head.sinks) does not move down into the bed's straw: it
 * sinks from its top toward its lowest edge, which stays where it lies, the
 * head's top moving as far as the cat's head does. Each layer's shape is
 * written once and shown by reference, so the pose is no larger than the
 * drawing. A drawing with no head cut keeps still. The ids are the pose's own,
 * so poses on one page do not take each other's shapes.
 */
const OVERLAP = 5
const withParts = (
  drawing: Drawing,
  id: string,
  moves: Moves,
  share: number,
  onIt: string,
  without: string[] = [],
  before: Record<string, string> = {},
) => {
  const head: Head | undefined = drawing.head
  if (head === undefined) {
    return `${placed(drawing, without, before)}${onIt}`
  }
  const headMove = moves.head
  const scale = drawing.place.scale
  const place = `translate(${drawing.place.x} ${drawing.place.y}) scale(${scale})`
  const placedIn = (within: string, content: string) => `<g transform="${place}"><g ${within}>${content}</g></g>`
  const shape = (k: number) => `#${id}-${k}`
  const shapes = drawing.layers.map((layer, k) => `<path id="${id}-${k}" d="${layer.d}"/>`).join('')
  const colours: Record<string, string> = Object.fromEntries(drawing.layers.map(layer => [layer.role, layer.colour]))
  // The nose wiggling is drawn apart: taken from the drawing, its skin painted there.
  const nose = moves.nose !== undefined && drawing.nose !== undefined ? drawing.nose : undefined
  const taken = nose === undefined ? without : [...without, 'nose']
  // A layer as the pose shows it: taken away (its shape in the face's colour, Drawing.skin), or drawn.
  const shown = (layer: Layer, k: number) => {
    if (taken.includes(layer.role)) {
      const role = drawing.skin[layer.role]
      return role === undefined ? '' : `<use href="${shape(k)}" ${paintedOver(colourOf(drawing, role))} stroke-width="3" stroke-linejoin="round"/>`
    }
    return `${before[layer.role] ?? ''}<use href="${shape(k)}" ${painted(layer.colour)}/>`
  }
  const all = drawing.layers.map(shown).join('')
  // Without its lowest layer, which reaches under all the rest: for a piece laid over the drawing's own
  // colours, so that layer does not show pale along the piece's edge.
  const overlaid = drawing.layers.map((layer, k) => (k === 0 ? '' : shown(layer, k))).join('')
  const under = (part: Moving) =>
    (part.under ?? []).map(({ role, shape: points }) => `<path ${painted(colours[role] ?? '#000')} d="${polygon(points)}"/>`).join('')
  const pivotOf = (part: Moving) => at(drawing, part.pivot[0] ?? 0, part.pivot[1] ?? 0)
  const band = (d: string) => `<path d="${d}" fill="#fff" stroke="#fff" stroke-width="${OVERLAP * 2}" stroke-linejoin="round"/>`
  const mask = (name: string, content: string) =>
    `<mask id="${id}-${name}" maskUnits="userSpaceOnUse" x="-3000" y="-3000" width="8000" height="8000">${content}</mask>`
  // A clip's edge is drawn crisp: soft, it would let the layers stacked beneath show along it, a pale seam.
  const clip = (name: string, d: string) => `<clipPath id="${id}-${name}"><path d="${d}" shape-rendering="crispEdges"/></clipPath>`
  const cut = polygon(head.cut)
  const tail = drawing.tail
  const crest = head.crest
  const paw = moves.reach === true ? drawing.paw : undefined
  const beak = moves.beak !== undefined ? drawing.beak : undefined
  const tailCut = tail === undefined ? '' : polygon(tail.cut)
  const crestCut = crest === undefined ? '' : polygon(crest.cut)

  // Where it tilts or turns to look: its own turning point (Head.turn), or where it nods from.
  const turnAbout = head.turn === undefined ? pivotOf(head) : at(drawing, head.turn[0] ?? 0, head.turn[1] ?? 0)
  // The head's move, opening the group it is drawn in (closed by end).
  let begin = '<g>'
  let end = '</g>'
  if (headMove.kind === 'nodding' && head.sinks !== undefined) {
    const [, base] = at(drawing, 0, head.sinks.base)
    const tall = (head.sinks.base - head.sinks.top) * scale
    const squash = (by: number) => `1 ${round(1 - (by * share) / tall)}`
    begin = `<g transform="translate(0 ${base})"><g><animateTransform attributeName="transform" type="scale" values="${squash(headMove.from)};${squash(headMove.to)};${squash(headMove.from)}" dur="${headMove.dur}s" repeatCount="indefinite"/><g transform="translate(0 ${-base})">`
    end = '</g></g></g>'
  } else if (headMove.kind === 'nodding') {
    begin = `<g>${move(`0 ${round(headMove.from * share)};0 ${round(headMove.to * share)};0 ${round(headMove.from * share)}`, headMove.dur)}`
  } else if (headMove.kind === 'tilting') {
    const [x, y] = turnAbout
    begin = `<g>${spin([-headMove.angle, headMove.angle, -headMove.angle], `${x} ${y}`, headMove.dur)}`
  } else if (headMove.kind === 'glancing') {
    const [x, y] = turnAbout
    const a = headMove.angle
    begin = `<g>${spin([0, a, a, -a, -a, 0], `${x} ${y}`, headMove.dur)}`
  }

  const defs = `<defs>${shapes}
    ${mask('head', `${band(cut)}${crest === undefined ? '' : `<path d="${crestCut}" fill="#000"/>`}`)}
    ${mask('under', band(cut))}
    ${crest === undefined ? '' : mask('crest', band(crestCut))}
    ${tail === undefined ? '' : `${mask('tail', `<path d="${tailCut}" fill="#fff"/>`)}${clip('root', polygon(tail.root))}`}
    ${paw === undefined ? '' : `${clip('leg', polygon(paw.leg))}${clip('paw', polygon(paw.paw))}`}
    ${beak === undefined ? '' : `${clip('beak', polygon(beak.region))}${clip('beak-up', `M-3000 -3000H5000V${beak.split}H-3000Z`)}${clip('beak-down', `M-3000 ${beak.split}H5000V5000H-3000Z`)}`}
    ${mask('body', `<rect x="-3000" y="-3000" width="8000" height="8000" fill="#fff"/><path d="${cut}" fill="#000"/>${tail === undefined ? '' : `<path d="${tailCut}" fill="#000" stroke="#fff" stroke-width="${OVERLAP * 2}" stroke-linejoin="round"/>`}${paw === undefined ? '' : `<path d="${polygon(paw.paw)}" fill="#000"/>`}`)}</defs>`

  // The tail, behind: the body reaches a little over its cut (and stays), so no
  // seam shows and nothing of the body is carried off as it turns; at its root,
  // its own drawing stays put behind it (Tail.root), so it stays joined to the
  // body as it turns.
  const tailPart =
    tail === undefined
      ? ''
      : `${placedIn(`mask="url(#${id}-tail)"`, `<g clip-path="url(#${id}-root)">${all}</g>`)}${turning(moves.tail ?? { kind: 'held', angle: 0 }, pivotOf(tail))}${placedIn(`mask="url(#${id}-tail)"`, all)}</g>`

  // The front paw reaching, as the cat's: the leg stretching from where it
  // leaves the body as the paw reaches, and squashing a little from there as
  // the paw lifts to tap; the paw on its end. The reach plays once, the taps
  // round after round, as the call bubble's paw presses.
  let pawPart = ''
  if (paw !== undefined) {
    const [, top] = at(drawing, 0, paw.top)
    const leg = (paw.joint - paw.top) * scale
    // As far as the cat's paw reaches and lifts, sized to the animal.
    const far = round(REACH * share)
    const up = LIFT * share
    const reached = leg + far
    const lifted = TAP_ROUND_ANIMAL.lifted
    const keyTimes = TAP_ROUND_ANIMAL.keyTimes.join(';')
    const reach = (type: string, values: string) =>
      `<animateTransform attributeName="transform" type="${type}" values="${values}" dur="${TAP_REACH_SECONDS}s" fill="freeze"/>`
    const tap = (type: string, values: string) =>
      `<animateTransform attributeName="transform" type="${type}" values="${values}" keyTimes="${keyTimes}" dur="${TAP_SECONDS + TAP_PAUSE}s" begin="${TAP_REACH_SECONDS + TAP_HOLD}s" repeatCount="indefinite"/>`
    // The paw first, the leg over its top edge.
    pawPart = `<g>${reach('translate', `0 0;0 ${far}`)}<g>${tap('translate', lifted.map(lift => `0 ${round(-lift * up)}`).join(';'))}${placedIn(`clip-path="url(#${id}-paw)"`, all)}</g></g>
      <g transform="translate(0 ${top})"><g>${reach('scale', `1 1;1 ${round(reached / leg)}`)}
        <g>${tap('scale', lifted.map(lift => `1 ${round((reached - lift * up) / reached)}`).join(';'))}
          <g transform="translate(0 ${-top})">${placedIn(`clip-path="url(#${id}-leg)"`, overlaid)}</g>
        </g></g></g>`
  }

  const crestPart =
    crest === undefined
      ? ''
      : `${placedIn(`mask="url(#${id}-crest)"`, under(crest))}${turning(moves.crest ?? { angle: 0, swing: 0, dur: 1 }, pivotOf(crest))}${placedIn(`mask="url(#${id}-crest)"`, all)}</g>`

  // The nose, wiggling now and then, squeezed about its lowest middle so it stays on the mouth's line.
  let nosePart = ''
  if (nose !== undefined && moves.nose !== undefined) {
    const k = drawing.layers.findIndex(layer => layer.role === 'nose')
    const [x, y] = at(drawing, nose.at[0] ?? 0, nose.at[1] ?? 0)
    const { values, keyTimes } = burst(WIGGLE.scales, WIGGLE.seconds, moves.nose)
    nosePart = `<g transform="translate(${x} ${y})"><g><animateTransform attributeName="transform" type="scale" values="${values.join(';')}" keyTimes="${keyTimes.join(';')}" dur="${moves.nose}s" repeatCount="indefinite"/>
        <g transform="translate(${-x} ${-y})">${placedIn('', `<use href="${shape(k)}" ${painted(colours.nose ?? '#000')}/>`)}</g></g></g>`
  }

  // The beak talking: its tip dropping and rising as the cat's mouth opens, the
  // mouth dark in the gap; the face's yellow first over the beak as drawn.
  let beakPart = ''
  if (beak !== undefined && moves.beak !== undefined) {
    const k = drawing.layers.findIndex(layer => layer.role === 'beak')
    const colour = colours.beak ?? '#000'
    const inBeak = (half: string, fill: string) =>
      `<g clip-path="url(#${id}-beak)"><g clip-path="url(#${id}-beak-${half})"><use href="${shape(k)}" ${painted(fill)}/></g></g>`
    const drops = BEAK_OPENINGS.map(open => `0 ${round(open * BEAK_OPEN * scale)}`).join(';')
    beakPart = `${placedIn('', `<path d="${polygon(beak.cover)}" ${painted(colours[beak.face] ?? '#000')}/>${inBeak('down', beak.mouth)}${inBeak('up', colour)}`)}
      <g>${move(drops, moves.beak)}${placedIn('', inBeak('down', colour))}</g>`
  }

  return `${defs}
    ${tailPart}
    ${placedIn(`mask="url(#${id}-under)"`, under(head))}
    ${placedIn(`mask="url(#${id}-body)"`, all)}
    ${pawPart}
    ${begin}${placedIn(`mask="url(#${id}-head)"`, all)}${crestPart}${nosePart}${beakPart}${onIt}${end}`
}

/** A part of a drawing, its layers from where its box sits. */
const partOf = ({ at: [dx = 0, dy = 0], layers }: Part) =>
  `<g transform="translate(${dx} ${dy})">${layers.map(layer => `<path ${painted(layer.colour)} d="${layer.d}"/>`).join('')}</g>`

// Calling with its wings, the cockatiel beats them a little, up and down and
// up again, twice, as the cat taps the table twice, then holds them raised and
// waits, round after round: at most this many degrees each way.
const WING_BEAT = 9
const WING_ROUND = tapRound(TAP_SECONDS, TAP_PAUSE)
// Up, down, up and back for the two taps; still for the rest of the round.
const WING_SHARES = [0, 1, -1, 1, 0, 0, 0, 0]

/**
 * A pose in the cat's window, marked with which window it is (it sleeps
 * standing, or lies down) and, if given, where its head is to be patted there
 * (left top right bottom): the desktop cat takes a touch there for a pat.
 */
const framed = (frame: Drawing['frame'], content: string, pat: number[] = []) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${frame === 'sitting' ? SITTING_FRAME : LYING_FRAME}" data-frame="${frame}"${pat.length === 4 ? ` data-head="${pat.join(' ')}"` : ''}>${content}</svg>`
/** Where a drawing's head is patted, in the cat's window: its Drawing.pat box placed. */
const patOf = (drawing: Drawing) => {
  if (drawing.pat === undefined) {
    return []
  }
  const [x0 = 0, y0 = 0, x1 = 0, y1 = 0] = drawing.pat
  return [...at(drawing, x0, y0), ...at(drawing, x1, y1)]
}

export const posesForAnimal = (animal: AnimalArt, dress: Dress = BARE) => {
  const { sitting, asleep } = animal
  const ink = sitting.layers.find(layer => layer.role === 'ink')?.colour ?? '#030201'
  // Its open eyes in the cat's window, and how big against the cat's.
  const eyes = sitting.eyes.map(({ cx, cy, r }) => {
    const [x, y] = at(sitting, cx, cy)
    return { x, y, r: round(r * sitting.place.scale) }
  })
  const size = eyes.reduce((sum, eye) => sum + eye.r, 0) / eyes.length / CAT.eyes.r
  const f = (value: number) => round(value * size)
  const stroke = (d: string, width: number) =>
    `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`

  // Open eyes blink now and then, as the cat's do.
  const openEyes = (lookX = 0, lookY = 0) =>
    eyes
      .map(
        ({ x, y, r }) => `<ellipse cx="${round(x + f(lookX))}" cy="${round(y + f(lookY))}" rx="${r}" ry="${r}" fill="${ink}">
          <animate attributeName="ry" values="${r};${r};${f(2)};${r}" keyTimes="0;.92;.96;1" dur="3.6s" repeatCount="indefinite"/>
        </ellipse>`,
      )
      .join('')
  // Shut: a curve dipping down (dozing), or up (smiling).
  const arcEyes = (dip: number) =>
    eyes.map(({ x, y }) => stroke(`M${round(x - f(27))} ${round(y - f(dip) / 4)}q${f(27)} ${f(dip)} ${f(54)} 0`, f(10))).join('')
  // Each eye droops under a heavy lid slanting down toward the nose.
  const sadEyes = eyes
    .map(({ x, y, r }, index) => {
      const inward = index === 0 ? 1 : -1
      const [outerX, outerY, innerX, innerY] = [x - inward * f(40), y - f(4), x + inward * f(30), y - f(29)]

      return `<clipPath id="${animal.name}-sad-lid-${index}">
          <path d="M${round(outerX)} ${round(outerY)}L${round(innerX)} ${round(innerY)}V${round(y + f(80))}H${round(outerX)}Z"/>
        </clipPath>
        <ellipse cx="${x}" cy="${round(y + f(8))}" rx="${round(r + f(5))}" ry="${round(r + f(6))}" fill="${ink}" clip-path="url(#${animal.name}-sad-lid-${index})"/>
        ${stroke(`M${round(outerX)} ${round(outerY)}L${round(innerX)} ${round(innerY)}`, f(7))}`
    })
    .join('')
  const tears = eyes.map(({ x, y }, index) => falling(round(x - f(18)), round(y + f(56)), round(0.9 * size), f(170), index * 1.1)).join('')

  // The mouth, for an animal that shows one: open while talking, under its
  // line, and a frown when sad.
  const mouth = sitting.mouth
  const [mouthLeft, mouthBottom] = mouth === undefined ? [0, 0] : at(sitting, mouth[0] ?? 0, mouth[3] ?? 0)
  const [mouthRight] = mouth === undefined ? [0] : at(sitting, mouth[2] ?? 0, 0)
  const mouthX = round((mouthLeft + mouthRight) / 2)
  // Drawn among the drawing's layers, just under the mouth line, so in its units.
  const inDrawing = (value: number) => round(f(value) / sitting.place.scale)
  const openMouth =
    mouth === undefined
      ? ''
      : `<ellipse cx="${round(((mouth[0] ?? 0) + (mouth[2] ?? 0)) / 2)}" cy="${round((mouth[3] ?? 0) - inDrawing(4))}" rx="${inDrawing(22)}" ry="${inDrawing(14)}" fill="#8C3B3B">
          <animate attributeName="ry" values="${inDrawing(8)};${inDrawing(18)};${inDrawing(11)};${inDrawing(20)};${inDrawing(8)}" dur=".9s" repeatCount="indefinite"/>
        </ellipse>`
  const frown =
    mouth === undefined
      ? ''
      : `${stroke(`M${mouthX} ${round(mouthBottom - f(30))}V${round(mouthBottom - f(10))}`, f(7))}
        ${stroke(`M${round(mouthX - f(30))} ${round(mouthBottom + f(12))}L${mouthX} ${round(mouthBottom - f(10))}L${round(mouthX + f(30))} ${round(mouthBottom + f(12))}`, f(10))}`

  // What a place puts on the head goes on this head: the cat's, moved from its
  // eyes onto these and sized by how far apart they are.
  const [eyeA, eyeB] = eyes
  const apart = eyeA !== undefined && eyeB !== undefined ? Math.hypot(eyeB.x - eyeA.x, eyeB.y - eyeA.y) : CAT.eyes.apart
  const eyesX = round(((eyeA?.x ?? 0) + (eyeB?.x ?? 0)) / 2)
  const eyesY = round(((eyeA?.y ?? 0) + (eyeB?.y ?? 0)) / 2)
  const onHead = (worn: string) =>
    worn === ''
      ? ''
      : `<g transform="translate(${eyesX} ${eyesY}) scale(${round(apart / CAT.eyes.apart)}) translate(${-CAT.eyes.x} ${-CAT.eyes.y})">${worn}</g>`

  // The cat's things round it, moved off their place for this animal if need be.
  const [aroundX = 0, aroundY = 0] = animal.around ?? []
  const around = (content: string) =>
    aroundX === 0 && aroundY === 0 ? content : `<g transform="translate(${aroundX} ${aroundY})">${content}</g>`

  /** A sitting pose, with what is beside it behind it and what it wears on its head. */
  const sat = (content: string) => framed('sitting', `${dress.beside.sitting}${content}${onHead(dress.head.sitting)}`, patOf(sitting))
  const body = placed(sitting, ['eye'])
  // How far its head moves against the cat's: its height against the cat's.
  const share = round((CAT.ground - sitting.place.y) / CAT.height)
  // Each drawing of a moving head in this animal's poses gets ids of its own.
  let drawn = 0
  const idFor = (which: string) => `${animal.name}-${which}-${(drawn += 1)}`
  // Each pose is made whole, from what it means and how this animal shows it
  // (動物動作規格.md, 十): what moves and what keeps still, at one pace. The cat
  // swings its tail all the while; these do not. A nose that wiggles does so
  // while it is awake and curious, and stops when it is content, drowsy or sad;
  // a short tail twitches only when it is lively or pleased. A cockatiel's tail
  // keeps still (a tail bobbing with each breath is a sign of illness): it wags
  // quickly now and then when pleased, and flicks as it lands a hop; its crest
  // stands up calling, a little up curious, lies down content or drowsy, droops
  // sad. Here, how often a tail shakes when it does.
  const shake = (every: number): TailMove => ({ kind: 'shaking', every, size: animal.tailMoves === 'wag' ? 0.8 : 1 })
  // In calm moments too, now and then, a gentle shake (her note, 2026-11-23:
  // 「平常偶爾還是動一下」「平常偶爾輕輕抖一兩下」).
  const shakeGently = (every: number): TailMove => ({ ...shake(every), gentle: true } as TailMove)
  const crestAt = (angle: number, swing = 0, dur = 1): CrestMove => ({ angle, swing, dur })
  const hasCrest = sitting.head?.crest !== undefined
  /** A sitting pose with its parts moving as given: what is beside it behind it, then it, its head carrying what goes on it (and what a place puts on its head), then what is round it. */
  const sittingWith = (moves: Moves, onIt: string, roundIt: string, without: string[] = ['eye'], before: Record<string, string> = {}) =>
    framed(
      'sitting',
      `${dress.beside.sitting}${withParts(sitting, idFor('sitting'), moves, share, `${onIt}${onHead(dress.head.sitting)}`, without, before)}${roundIt}`,
      patOf(sitting),
    )

  // Typing: an animal with front paws taps the cat's keyboard with them; the
  // cockatiel stands on it and hops about, lightly, with quick little hops between.
  const typing = () => {
    const paws = animal.paws
    if (paws === undefined) {
      return framed(
        'sitting',
        `${dress.beside.sitting}${animal.feet === undefined ? `${body}${openEyes(0, 10)}${onHead(dress.head.sitting)}${KEYBOARD}${KEYS}` : hopping(animal.feet)}${around(WORK_SPARK)}`,
        patOf(sitting),
      )
    }
    const tap = (x: number, begin: number) => {
      const [cx] = at(sitting, x, 0)
      return `<g>${move(`0 0;0 ${round(-36 * share)};0 0`, 0.44, begin)}
          <ellipse cx="${cx}" cy="1704" rx="${round(74 * share)}" ry="${round(50 * share)}" style="fill:${colourOf(sitting, paws.fill)};stroke:${colourOf(sitting, paws.line)}" stroke-width="6"/>
        </g>`
    }
    const [left = 0, right = 0] = paws.x
    // Its head nods down as it looks at the keys, as the cat's does.
    // Busy at the keys: its head nods as it looks at them, its nose quick, its tail twitching now and then.
    return sittingWith(
      { head: nodding(0, 14, 0.88), nose: 1.76, tail: shake(4.4) },
      openEyes(0, 10),
      `${KEYBOARD}${KEYS}${tap(left, 0)}${tap(right, 0.22)}${around(WORK_SPARK)}`,
    )
  }

  const hopping = (feet: NonNullable<AnimalArt['feet']>) => {
    // Standing on the keyboard by its feet, the size it is in every pose: the
    // keyboard where the cat's is, under the middle of its feet, and its toes on
    // the keys, well inside the keyboard rather than at its top edge (her note,
    // 2026-11-23). Checked over a whole round: the crest stays inside the
    // window's top edge, and the toes stay over the keyboard's flat top.
    const [feetX, feetY] = at(sitting, feet.x, feet.bottom)
    // Its toes on the first row of keys, this far below the keyboard's top edge.
    const ON_KEYS = 84
    const stand = 1722 + ON_KEYS
    const LOOP = 3.6
    const little = (t: number, x: number, high = 16): number[] => [t, t + 0.12, x, x, high]
    // Each hop: start and end (seconds), from x to x and how high (its own units).
    const HOPS = [
      [0.0, 0.3, 0, 0, 55],
      little(0.4, 0),
      little(0.56, 0),
      [0.82, 1.17, 0, -95, 70],
      little(1.28, -95, 13),
      [1.5, 1.85, -95, 70, 80],
      // Two little hops, a pause, then one (her note: not three in a row).
      little(1.96, 70),
      little(2.12, 70, 14),
      little(2.48, 70, 12),
      [2.75, 3.1, 70, 0, 60],
    ]
    const unit = sitting.place.scale
    const STEP = 0.04
    const times: number[] = []
    for (let t = 0; t <= LOOP + 1e-9; t += STEP) times.push(round(t))
    const hopAt = (t: number) => {
      for (const [t0 = 0, t1 = 0, x0 = 0, x1 = 0, high = 0] of HOPS) {
        if (t >= t0 && t <= t1) {
          const u = (t - t0) / (t1 - t0)
          return { x: (x0 + (x1 - x0) * u) * unit, y: -4 * high * u * (1 - u) * unit, air: Math.sin(u * Math.PI), squash: 0 }
        }
      }
      const last = HOPS.filter(([, t1 = 0]) => t1 <= t).pop()
      const landed = last === undefined ? Infinity : t - (last[1] ?? 0)
      return { x: (last?.[3] ?? 0) * unit, y: 0, air: 0, squash: landed < 0.12 ? Math.sin((landed / 0.12) * Math.PI) : 0 }
    }
    const frames = times.map(hopAt)
    const keyTimes = times.map(t => round(t / LOOP)).join(';')
    const translate = frames.map(({ x, y }) => `${round(x)} ${round(y)}`).join(';')
    const squash = frames
      .map(({ air, squash }) => `${round(1 - 0.015 * air + 0.05 * squash)} ${round(1 + 0.02 * air - 0.07 * squash)}`)
      .join(';')
    return `<g transform="translate(${round(feetX - 756)} 0)">${KEYBOARD}${KEYS}</g>
      <g><animateTransform attributeName="transform" type="translate" values="${translate}" keyTimes="${keyTimes}" dur="${LOOP}s" repeatCount="indefinite"/>
        <g transform="translate(${feetX} ${stand})"><g>
          <animateTransform attributeName="transform" type="scale" values="${squash}" keyTimes="${keyTimes}" dur="${LOOP}s" repeatCount="indefinite"/>
          <g transform="translate(${-feetX} ${-feetY})">${withParts(sitting, idFor('sitting'), { head: still, tail: { kind: 'flicking', at: HOPS.filter(([, , , , high = 0]) => high > 40).map(([, t1 = 0]) => t1), loop: LOOP, angle: -5 }, crest: crestAt(0) }, share, `${openEyes(0, 10)}${onHead(dress.head.sitting)}`, ['eye'])}</g>
        </g></g>
      </g>`
  }

  // Both wings raised, each beating about its shoulder, the head in front of them.
  // Calling: its right wing raised, beating in time with the bubble's paw, the
  // left one folded as it sits (her pick, 2026-11-23: 「先把左邊翅膀收下去 舉右邊
  // 翅膀就好」). It is drawn as it sits, its crest raised and fluttering, but
  // where its right wing lies folded (calling.swap) its body's grey shows
  // instead, in its own outline; the raised wing over its shoulder, behind its head.
  const waving = (calling: NonNullable<AnimalArt['calling']>) => {
    const beat = (wing: Part & { pivot: number[] }, side: number) => {
      const [px = 0, py = 0] = wing.pivot
      const values = WING_SHARES.map(share => `${round(side * share * WING_BEAT)} ${px} ${py}`).join(';')
      return `<g><animateTransform attributeName="transform" type="rotate" values="${values}" keyTimes="${WING_ROUND.keyTimes.join(';')}" dur="${TAP_SECONDS + TAP_PAUSE}s" begin="${TAP_REACH_SECONDS + TAP_HOLD}s" repeatCount="indefinite"/>${partOf(wing)}</g>`
    }
    const right = calling.wings[1]
    if (calling.swap !== undefined && right !== undefined) {
      const id = idFor('calling')
      const swap = polygon(calling.swap)
      const placeOf = `translate(${sitting.place.x} ${sitting.place.y}) scale(${sitting.place.scale})`
      const base = sitting.layers[0]
      const headCut = sitting.head === undefined ? '' : polygon(sitting.head.cut)
      const everyLayer = sitting.layers.map(layer => `<path d="${layer.d}"/>`).join('')
      // The grey reaches a little past the swap, under the body's edge there, so no seam shows;
      // the raised wing is hidden where the head itself is (its own shape, not its cut).
      return `<defs><mask id="${id}-swap" maskUnits="userSpaceOnUse" x="-3000" y="-3000" width="8000" height="8000"><path d="${swap}" fill="#fff" stroke="#fff" stroke-width="${OVERLAP * 2}" stroke-linejoin="round"/></mask>
          <clipPath id="${id}-head"><path d="${headCut}"/></clipPath>
          <mask id="${id}-folded" maskUnits="userSpaceOnUse" x="-3000" y="-3000" width="8000" height="8000"><rect x="-3000" y="-3000" width="8000" height="8000" fill="#fff"/><path transform="${placeOf}" d="${swap}" fill="#000"/></mask>
          <mask id="${id}-behind" maskUnits="userSpaceOnUse" x="-3000" y="-3000" width="8000" height="8000"><rect x="-3000" y="-3000" width="8000" height="8000" fill="#fff"/><g clip-path="url(#${id}-head)" fill="#000">${everyLayer}</g></mask></defs>
        <g transform="${placeOf}"><g mask="url(#${id}-swap)"><path ${painted(base?.colour ?? '#000')} d="${base?.d ?? ''}"/></g></g>
        <g mask="url(#${id}-folded)">${withParts(sitting, idFor('sitting'), { head: still, crest: crestAt(-10, 3, (TAP_SECONDS + TAP_PAUSE) / 2) }, share, `${openEyes()}${onHead(dress.head.sitting)}`, ['eye'])}</g>
        <g transform="${placeOf}"><g mask="url(#${id}-behind)">${beat(right, -1)}</g></g>`
    }
    // The left wing turns clockwise to go up, the right one the other way.
    const wings = calling.wings.map((wing, index) => beat(wing, index === 0 ? 1 : -1)).join('')
    // Its crest raised, calling, fluttering a little with each round of beats:
    // cut from its head as sitting (Head.crest), the head the calling one.
    const crest = sitting.head?.crest
    if (crest === undefined) {
      return `<g transform="translate(${sitting.place.x} ${sitting.place.y}) scale(${sitting.place.scale})">${partOf(calling.body)}${wings}${partOf(calling.head)}</g>`
    }
    const id = idFor('calling')
    const crestCut = polygon(crest.cut)
    const colours: Record<string, string> = Object.fromEntries(sitting.layers.map(layer => [layer.role, layer.colour]))
    const under = (crest.under ?? []).map(({ role, shape }) => `<path ${painted(colours[role] ?? '#000')} d="${polygon(shape)}"/>`).join('')
    const band = (d: string) => `<path d="${d}" fill="#fff" stroke="#fff" stroke-width="${OVERLAP * 2}" stroke-linejoin="round"/>`
    const placeOf = `translate(${sitting.place.x} ${sitting.place.y}) scale(${sitting.place.scale})`
    return `<defs><mask id="${id}-head" maskUnits="userSpaceOnUse" x="-3000" y="-3000" width="8000" height="8000"><rect x="-3000" y="-3000" width="8000" height="8000" fill="#fff"/><path d="${crestCut}" fill="#000"/></mask>
        <mask id="${id}-crest" maskUnits="userSpaceOnUse" x="-3000" y="-3000" width="8000" height="8000">${band(crestCut)}</mask></defs>
      <g transform="${placeOf}">${partOf(calling.body)}${wings}<g mask="url(#${id}-crest)">${under}</g><g mask="url(#${id}-head)">${partOf(calling.head)}</g></g>
      ${turning(crestAt(-10, 3, (TAP_SECONDS + TAP_PAUSE) / 2), at(sitting, crest.pivot[0] ?? 0, crest.pivot[1] ?? 0))}<g transform="${placeOf}"><g mask="url(#${id}-crest)">${partOf(calling.head)}</g></g></g>`
  }

  const zsSitting = floatingZs(
    [
      ['M1240 350h46l-46 56h46', 0],
      ['M1330 260h66l-66 80h66', 1],
      ['M1450 130h88l-88 106h88', 2],
    ],
    '0 0;50 -90',
    16,
  )
  const zsLying = floatingZs(
    [
      ['M1380 620h60l-60 72h60', 0],
      ['M1490 500h84l-84 100h84', 1],
      ['M1640 340h110l-110 132h110', 2],
    ],
    '0 0;60 -110',
    20,
  )
  const heartsSitting = hearts([
    [1240, 330, 1.5, 0],
    [1360, 240, 1, 0.6],
    [400, 300, 1.2, 1.1],
  ])
  const heartsLying = hearts([
    [1420, 700, 2, 0],
    [1600, 560, 1.4, 0.6],
    [330, 720, 1.6, 1.1],
  ])

  // Asleep in its bed with its own shut eyes; pressing into the hand, smiling ones.
  const upright = asleep.frame === 'sitting'
  const asleepEyes = asleep.eyes.map(({ cx, cy, width }) => {
    const [x, y] = at(asleep, cx, cy)
    return { x, y, width: width * asleep.place.scale }
  })
  const asleepSize = asleepEyes.reduce((sum, eye) => sum + eye.width, 0) / asleepEyes.length / CAT.asleep.width
  const happyAsleep = asleepEyes
    .map(({ x, y }) => {
      const a = (value: number) => round(value * asleepSize)
      return stroke(`M${round(x - a(50))} ${round(y + a(12))}q${a(50)} ${a(-52)} ${a(100)} 0`, a(15))
    })
    .join('')
  // Lying, what a place puts on the head goes on this head too, moved from the
  // cat's shut eyes onto these.
  const [shutA, shutB] = asleepEyes
  const shutApart = shutA !== undefined && shutB !== undefined ? Math.hypot(shutB.x - shutA.x, shutB.y - shutA.y) : CAT.asleep.apart
  const onHeadLying = (worn: string) =>
    worn === '' || shutA === undefined || shutB === undefined
      ? ''
      : `<g transform="translate(${round((shutA.x + shutB.x) / 2)} ${round((shutA.y + shutB.y) / 2)}) scale(${round(shutApart / CAT.asleep.apart)}) translate(${-CAT.asleep.x} ${-CAT.asleep.y})">${worn}</g>`
  // Asleep standing up, what a place puts on the head goes where it is sitting
  // up, moved onto its shut eyes.
  const onHeadUpright = (worn: string) =>
    worn === '' || shutA === undefined || shutB === undefined
      ? ''
      : `<g transform="translate(${round((shutA.x + shutB.x) / 2)} ${round((shutA.y + shutB.y) / 2)}) scale(${round(shutApart / CAT.eyes.apart)}) translate(${-CAT.eyes.x} ${-CAT.eyes.y})">${worn}</g>`
  // Its head moves asleep as the cat's does on its cushion; standing up, the
  // cat's moves are drawn in the sitting window, where the same move is smaller.
  const lyingShare = round((share * Number(SITTING_FRAME.split(' ')[2])) / Number(LYING_FRAME.split(' ')[2]))
  /** Asleep, its parts moving as given, with its face and what a place puts on its head, then what is round it; an animal asleep standing up wears and has beside it what it does sitting. */
  const lay = (moves: Moves, without: string[], face: string, roundIt: string) =>
    upright
      ? framed(
          'sitting',
          `${dress.beside.sitting}${withParts(asleep, idFor('asleep'), moves, lyingShare, `${face}${onHeadUpright(dress.head.sitting)}`, without)}${roundIt}`,
          patOf(asleep),
        )
      : framed(
          'lying',
          `${withParts(asleep, idFor('asleep'), moves, share, `${face}${onHeadLying(dress.head.lying)}`, without)}${roundIt}${dress.beside.lying}`,
          patOf(asleep),
        )

  // The still face beside each reply: round its head, as the cat's, sized,
  // placed and coloured behind as the animal's face setting says.
  const face = (apart / CAT.eyes.apart) * (animal.face?.size ?? 1)
  const faceX = round(eyesX + (apart / CAT.eyes.apart) * (animal.face?.right ?? 0))
  const faceY = round(eyesY - 110 * (apart / CAT.eyes.apart) * (animal.face?.rise ?? 1))
  const faceR = round(410 * face)

  return {
    /** Asleep in its bed with its eyes shut, once nothing has come up for a while. */
    // Breathing, its head rising and falling as the cat's; all else still.
    RESTING: lay({ head: nodding(0, 16, 3.6), tail: shakeGently(14.4), crest: crestAt(0) }, [], '', upright ? around(zsSitting) : zsLying),
    /** Dozing off sitting up with its eyes shut, the moment the work is done. */
    // Nodding off slowly, eyes shut, crest lying down; all else still.
    DOZING: sittingWith({ head: nodding(0, 10, 3.6), tail: shakeGently(10.8), crest: crestAt(7) }, arcEyes(26), around(zsSitting)),
    /** Glancing from side to side, while a request is on its way. */
    // Curious: its eyes glance one way and the other (a bird turns its head with
    // them, as birds look); a nose wiggles now and then.
    WAITING: sittingWith(
      { head: hasCrest ? glancing(4, 3.2) : still, nose: 2, tail: shakeGently(8), crest: crestAt(0) },
      `<g>${move(`0 0;${f(14)} 0;${f(14)} 0;${f(-14)} 0;${f(-14)} 0;0 0`, 3.2)}${openEyes()}</g>`,
      '',
    ),
    /** Looking at the person, a bubble beside it, while a question or a permission waits for them; an animal with no front paws to tap waves its wings. */
    CALLING:
      animal.calling === undefined
        ? // Looking at the person and tapping the table as the cat does, in time with the bubble's paw; nose quick.
          sittingWith({ head: still, reach: true, nose: (TAP_SECONDS + TAP_PAUSE) / 2, tail: shakeGently(5) }, openEyes(), around(CALL_BUBBLE))
        : animal.calling.swap !== undefined
          ? framed('sitting', `${dress.beside.sitting}${waving(animal.calling)}${around(CALL_BUBBLE)}`, patOf(sitting))
          : sat(`${waving(animal.calling)}${openEyes()}${around(CALL_BUBBLE)}`),
    /** Looking up at a thought cloud of little things it is turning over, while the model thinks. */
    THINKING: sittingWith(
      // Its head tilting (a bird's further, as birds do when curious), eyes up,
      // crest a little up; a nose slow, once a tilt.
      { head: tilting(hasCrest ? 5 : 3, 3.4), nose: 3.4, tail: shakeGently(6.8), crest: crestAt(-4) },
      openEyes(8, -8),
      around(`<g>${move('0 0;0 -8;0 0', 3.4)}
        ${TRAIL}
        <g transform="${CLOUD_HOLD}">
          ${CLOUD}
          <g clip-path="url(#thought-cloud)">${SCENES.map(scene).join('')}</g>
        </g>
      </g>`),
    ),
    /** Typing away, while a tool runs. */
    WORKING: typing(),
    /** Smiling and chatting away, while the reply comes in. */
    TALKING: sittingWith(
      // Chatting: its head nods and its mouth or beak opens and closes, both at
      // the cat's talking pace; pleased, its tail shakes now and then.
      { head: nodding(0, 8, 0.9), beak: 0.9, tail: shake(3.6), crest: crestAt(-2) },
      arcEyes(-26),
      around(TALK_BUBBLE),
      ['eye'],
      { mouth: openMouth },
    ),
    /** Leaning into a hand on its head, eyes shut. */
    // Pressing into the hand, content: a nose still, a bird's crest lying
    // down and its tail wagging now and then.
    PET_HEAD: sittingWith(
      { head: nodding(14, 26, 0.7), tail: animal.tailMoves === 'wag' ? shake(2.8) : shakeGently(5.6), crest: crestAt(7) },
      arcEyes(-26),
      around(heartsSitting),
    ),
    /** Still in its bed, pressing its head into the hand. */
    REST_HEAD: lay(
      // Pressing into the hand asleep, pleased: its tail shakes now and then.
      { head: nodding(8, 34, 0.7), tail: shake(2.8), crest: crestAt(0) },
      ['eye'],
      happyAsleep,
      upright ? around(heartsSitting) : heartsLying,
    ),
    /** Head hung and crying under a little raincloud, having got something wrong. */
    SAD: sittingWith(
      // Head hung low, swaying slowly; a bird's crest and tail droop and keep still.
      { head: nodding(34, 46, 3.2), tail: animal.tailMoves === 'wag' ? { kind: 'held', angle: 3 } : undefined, crest: crestAt(6) },
      `${frown}${sadEyes}${tears}`,
      around(RAINCLOUD),
      mouth === undefined ? ['eye'] : ['eye', 'mouth'],
    ),
    /** The still face beside each reply. */
    AVATAR: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${round(faceX - faceR)} ${round(faceY - faceR)} ${round(faceR * 2)} ${round(faceR * 2)}">
      <clipPath id="${animal.name}-round"><circle cx="${faceX}" cy="${faceY}" r="${faceR}"/></clipPath>
      <circle cx="${faceX}" cy="${faceY}" r="${faceR}" fill="${animal.face?.ground ?? '#E8DCD6'}"/>
      <g clip-path="url(#${animal.name}-round)">${body}${eyes.map(({ x, y, r }) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r}" fill="${ink}"/>`).join('')}${onHead(dress.head.sitting)}</g>
    </svg>`,
  }
}

export type AnimalPoses = ReturnType<typeof posesForAnimal>
/** The other animals, in the order they are offered after the cat. */
export const ANIMAL_NAMES = Object.keys(ANIMAL_ART) as AnimalName[]
/** The colours an animal is in: the roles picked (its main and second colours, or a colourway's) and its bed's colour, null as drawn. */
export type AnimalColours = { fur: Record<string, string>; bed: string | null }
/**
 * Every pose of an animal, dressed for a place (or with marks a page fills in
 * for each place itself), in the colours given, or as drawn; or, for 'page',
 * with its changeable colours set by the page (colours.ts animalFromPage), as
 * the desktop cat's poses are built.
 */
export const animalPosesWearing = (name: AnimalName, dress: Dress, colours: AnimalColours | 'page' = { fur: {}, bed: null }): AnimalPoses =>
  posesForAnimal(
    colours === 'page' ? animalFromPage(name, ANIMAL_ART[name]) : animalInColours(name, ANIMAL_ART[name], colours.fur, colours.bed),
    dress,
  )
export const ANIMALS = Object.fromEntries(ANIMAL_NAMES.map(name => [name, posesForAnimal(ANIMAL_ART[name])])) as Record<
  AnimalName,
  AnimalPoses
>
export type { AnimalName }
