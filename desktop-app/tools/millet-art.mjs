// The millet sprays beside the cockatiel, in place of the cat's cans (her
// notes, 2026-11-24 and 25: 「鳥不會吃罐罐吧」, then with photos, 「小米穗是垂垂的
// 不是硬的 而且尾端尖尖的」; her pick of the two ideas: 小米穗). Drawn the cans'
// way (tools/can-art.mjs): the same ink, five for a week, one going for every
// fifth of the week used, the next to go showing this meal. They lie in a
// bundle, their stalks tied with a bow in the label's colour (--label, as the
// cans' labels), the heads drooping to pointed tips, covered in little grains;
// the next to go is eaten from its tip back, its stalk left bare.
// tools/build-cans.mjs writes them into src/cans.js beside the cans; the
// try-out page (art-tools/animals/food) drew them first.
export const INK = '#816C6A'
export const LABEL = '#EE9A86'
// The animals that eat millet; any other has the cans.
export const EATS_MILLET = ['cockatiel']
const C = {
  stalk: '#C9A86E',
  seed: '#E9C77B',
  seedDark: '#B98C47',
  seedLight: '#F7E6B5',
}

let serial = 0

/** A point along a cubic curve, at t from 0 to 1. */
const along = (p, t) => {
  const u = 1 - t
  return [0, 1].map(i => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i])
}
const f = n => n.toFixed(1)

/**
 * One spray along the curve `p` (stalk end first): bare stalk for its first
 * share, then the head; eaten from the tip back to `keep` (1 whole, 0 none).
 */
function spray(p, keep, id, width) {
  const N = 48
  const headFrom = 0.22
  const pts = Array.from({ length: N + 1 }, (_, i) => along(p, i / N))
  const normal = i => {
    const a = pts[Math.max(0, i - 1)]
    const b = pts[Math.min(N, i + 1)]
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const len = Math.hypot(dx, dy) || 1
    return [-dy / len, dx / len]
  }
  // How thick the head is along it: swelling fast from the stalk, thickest in
  // its first half, then narrowing to a point; a little lumpy all along.
  const half = t => {
    if (t < headFrom) {
      return 0
    }
    const h = (t - headFrom) / (1 - headFrom)
    return width * Math.min(1, h / 0.18) * Math.pow(1 - h, 0.85) * (1 + 0.08 * Math.sin(h * 46))
  }
  const first = Math.floor(N * headFrom)
  const last = Math.round(N * (headFrom + (1 - headFrom) * keep))
  const stalk = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('')
  const out = [
    `<path d="${stalk}" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`,
    `<path d="${stalk}" fill="none" stroke="${C.stalk}" stroke-width="2.5" stroke-linecap="round"/>`,
  ]
  if (last > first + 1) {
    // Cut short where it was eaten, its end left blunt.
    const side = sign =>
      pts.slice(first, last + 1).map((pt, k) => {
        const i = first + k
        const n = normal(i)
        const w = i === last && keep < 1 ? Math.max(half(i / N), 4) : half(i / N)
        return [pt[0] + sign * n[0] * w, pt[1] + sign * n[1] * w]
      })
    const outline = `M${[...side(1), ...side(-1).reverse()].map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`
    // Grains: little rounds in rows across the head, darker underneath.
    const grains = []
    for (let i = first + 1; i < last; i += 1) {
      const n = normal(i)
      const w = half(i / N)
      for (const k of [-0.6, 0, 0.6]) {
        const o = k + (i % 2 ? 0.25 : -0.25)
        if (Math.abs(o) > 0.85) {
          continue
        }
        const fill = o > 0.3 ? C.seedDark : o < -0.4 ? C.seedLight : C.seed
        grains.push(`<circle cx="${f(pts[i][0] + n[0] * w * o)}" cy="${f(pts[i][1] + n[1] * w * o)}" r="${f(Math.max(1.6, w * 0.26))}" fill="${fill}"/>`)
      }
    }
    out.push(
      `<clipPath id="millet-${id}"><path d="${outline}"/></clipPath>`,
      `<path d="${outline}" fill="${C.seed}"/>`,
      `<g clip-path="url(#millet-${id})">${grains.join('')}</g>`,
      `<path d="${outline}" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`,
    )
  }
  return out.join('')
}
// How much of the spray this meal leaves: whole, two fifths, none.
const KEEP = { full: 1, low: 0.4, empty: 0 }

// The five sprays, tied where their stalks meet, in the order they go: the top ones first.
const TIE = [44, 158]
const SPRAYS = [
  [TIE, [70, 92], [146, 74], [190, 114]],
  [TIE, [78, 114], [150, 100], [195, 138]],
  [TIE, [86, 136], [154, 128], [198, 162]],
  [TIE, [88, 158], [152, 156], [194, 188]],
  [TIE, [82, 176], [138, 186], [170, 210]],
]
const BOW = `<g style="fill:var(--label, ${LABEL})" stroke="${INK}" stroke-width="4" stroke-linejoin="round">
  <path d="M44 158C32 140 18 142 20 152C22 162 34 164 44 158Z"/>
  <path d="M44 158C30 170 20 180 30 186C40 190 46 174 44 158Z"/>
  <path d="M44 158L36 196L46 190L52 198Z"/>
  <circle cx="44" cy="158" r="7"/></g>`
const STEMS = ['M44 158L14 170', 'M44 158L12 162', 'M44 158L16 178'].join('')
const ENDS = `<path d="${STEMS}" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="${STEMS}" stroke="${C.stalk}" stroke-width="2.5" stroke-linecap="round"/>`

/**
 * The sprays with this share of the week left (one for each fifth begun), the
 * next to go eaten as `level` says. With the week eaten up, one bare stalk
 * stays, so the bundle never simply vanishes.
 */
export function millet(weekLeft, level = 'full') {
  const count = Math.ceil(weekLeft / 20)
  const left = count === 0 ? SPRAYS.slice(-1) : SPRAYS.slice(SPRAYS.length - count)
  // The lower ones first, so the top ones lie over them.
  const drawn = [...left].sort((a, b) => SPRAYS.indexOf(b) - SPRAYS.indexOf(a))
  const sprays = drawn.map(p => spray(p, p === left[0] ? KEEP[count === 0 ? 'empty' : level] : 1, (serial += 1), 15))
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 66 200 152" data-food="millet">${ENDS}${sprays.join('')}${BOW}</svg>`
}
