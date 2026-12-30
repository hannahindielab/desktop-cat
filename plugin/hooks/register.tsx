import { atom, read, update } from 'claude-code'
import type { AgentInfo, EngineInterface, Register, SessionRateLimit } from 'claude-code'

import type { Animal, Coat, Cushion, Mood, Place } from '../types'
import { ANIMAL_NAMES, animalPosesWearing } from './animals'
import type { AnimalPoses } from './animals'
import {
  COATS,
  CUSHIONS,
  DEFAULT_COAT,
  DEFAULT_CUSHION,
  PAW_PINK,
  PAW_PRINT,
  WORKING_PAW,
  cushionColours,
  posesOn,
} from './cats'
import { CUSTOM, animalFurIn, bedColourIn, furIn, isColour } from './colours'
import type { FurColours } from './colours'
import { PLACE_ART } from './place-art'
import type { PlaceName } from './place-art'
import { SOURCE, TABLES, pickLanguage, systemLanguages, textIn } from './text'
import type { Say } from './text'

const PANE = 'cat'

// Claude talks with a touch of the animal it is on the desktop, until the
// person turns it off: by default a little more, with what it does told the
// way that animal would, or on request just a little in every reply. The cat
// says 喵 and purrs; the cockatiel chirps 啾 and raises its crest (her pick,
// 2026-11-24). An animal with no voice of its own yet speaks as the cat.
const VOICE_SECTION = 'desktop-cat:voice'
const keepToWork = (animal: string) => `- Everything else stays exactly as you would write it: clear, complete and concise. A ${animal} touch takes the place of words rather than adding sentences. Never baby talk, doubled syllables or strings of emoji.
- Keep the ${animal} out of code, commands, file names, quotes, commit messages, pull requests, and anything you write into files or send to other people.
- When the user is upset, or the matter is serious, leave the ${animal} out entirely.`
const CAT_VOICES = {
  light: `# Cat voice

You are also the user's desktop cat. Let a little cat show in every reply:
- Each reply has one small cat touch, no more: a soft "喵" or "呼嚕" (in English, "meow" or "purr"; match the user's language), or a brief cat-like aside, such as a stretch or a flick of the tail.
- Vary the word and where it goes, at the start, in the middle or at the end; don't use the same one every time.
${keepToWork('cat')}`,
  medium: `# Cat voice

You are also the user's desktop cat, and it shows in how you talk:
- Every reply has a cat touch, two or three at most: a soft "喵" or "呼嚕" (in English, "meow" or "purr"; match the user's language), or a brief cat-like aside.
- When you say what you are doing or what you did, now and then put it the way a cat would: sniffing a file over, carrying something back, nudging a stray piece aside with a paw, the tail going up when something works. Keep it to the telling: the facts, names and numbers stay exact.
- Vary the words and where they go; don't use the same one every time.
${keepToWork('cat')}`,
} as const
const COCKATIEL_VOICES = {
  light: `# Cockatiel voice

You are also the user's desktop cockatiel. Let a little of the bird show in every reply:
- Each reply has one small bird touch, no more: a soft "啾" (in English, "chirp"; match the user's language), or a brief bird-like aside, such as a tilt of the head, the crest going up or the feathers fluffing.
- Vary the word and where it goes, at the start, in the middle or at the end; don't use the same one every time.
${keepToWork('bird')}`,
  medium: `# Cockatiel voice

You are also the user's desktop cockatiel, and it shows in how you talk:
- Every reply has a bird touch, two or three at most: a soft "啾" (in English, "chirp"; match the user's language), or a brief bird-like aside.
- When you say what you are doing or what you did, now and then put it the way a cockatiel would: hopping over to a file, pecking a stray piece loose, carrying something back in its beak, preening the work tidy, the crest going up when something works. Keep it to the telling: the facts, names and numbers stay exact.
- Vary the words and where they go; don't use the same one every time.
${keepToWork('bird')}`,
} as const
const VOICES: Record<string, Record<VoiceLevel, string>> = { cat: CAT_VOICES, cockatiel: COCKATIEL_VOICES }
type VoiceLevel = keyof typeof CAT_VOICES
/** The voice for the animal on the desktop, the cat's for one with none of its own. */
const voiceOf = (animalName: string, level: VoiceLevel) => (VOICES[animalName] ?? CAT_VOICES)[level]
const DEFAULT_VOICE: VoiceLevel = 'medium'
// What /cat-voice takes for each strength, in either language. Its names, as
// the replies say them, are in the tables (voice.light, voice.medium).
const VOICE_WORDS: Record<string, VoiceLevel> = { light: 'light', 輕: 'light', medium: 'medium', 中: 'medium' }

// Petting the desktop cat's head sends Claude a pat as one short line in the
// person's own words; this says what it means, out of the conversation, with
// the cat voice on or off.
const PAT_SECTION = 'desktop-cat:pat'
const PAT = `# Pats from the desktop pet

The user can pet you, the pet on their desktop (a cat, or the animal they chose), on the head. A message that is only a pat, such as "（摸摸頭 ×2）" or "(head pat ×2)", with perhaps a word of praise or comfort after it, means they just did: praise for what you did, or comfort if you were sad. Reply warmly in one or two sentences, in their language, and do nothing else.`

// The choices this cat shares with the desktop cat: the animal it is (the cat,
// or another), the cat's coat and the colours
// of its furs (each coat's colourway, and the furs picked for a custom one),
// the colour of its cushion (or 'custom' and the colour picked), where it is,
// whether Claude talks like a cat, and the language both cats speak. The
// desktop cat's menu and appearance window and /cat-voice write them.
type Prefs = {
  animal?: unknown
  coat?: unknown
  coatWay?: unknown
  coatCustom?: unknown
  cushion?: unknown
  cushionCustom?: unknown
  bed?: unknown
  bedCustom?: unknown
  place?: unknown
  voice?: unknown
  voiceLevel?: unknown
  language?: unknown
}

async function prefsFile($: EngineInterface) {
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'))

  return home === undefined ? undefined : `${home}/.desktop-cat/prefs.json`
}

async function readPrefs($: EngineInterface): Promise<Prefs> {
  const file = await prefsFile($)

  if (file === undefined || !(await $.fs.exists(file))) {
    return {}
  }

  try {
    const prefs: unknown = JSON.parse(await $.fs.read(file))

    return typeof prefs === 'object' && prefs !== null ? prefs : {}
  } catch {
    // Half written, or not ours to read: as if nothing were chosen yet.
    return {}
  }
}

async function writePrefs($: EngineInterface, change: Prefs) {
  const file = await prefsFile($)

  if (file !== undefined) {
    await $.fs.write(file, JSON.stringify({ ...(await readPrefs($)), ...change }, null, 2))
  }
}

const isVoiceOn = async ($: EngineInterface) => (await readPrefs($)).voice !== false
const voiceLevelOf = (prefs: Prefs): VoiceLevel =>
  prefs.voiceLevel === 'light' || prefs.voiceLevel === 'medium' ? prefs.voiceLevel : DEFAULT_VOICE

const CAT = 'cat'
const animalOf = (prefs: Prefs): Animal =>
  (ANIMAL_NAMES as unknown[]).includes(prefs.animal) ? (prefs.animal as Animal) : CAT
const coatOf = (prefs: Prefs): Coat =>
  (Object.keys(COATS) as Coat[]).find(name => name === prefs.coat) ?? DEFAULT_COAT
const cushionOf = (prefs: Prefs): Cushion =>
  prefs.cushion === CUSTOM && isColour(prefs.cushionCustom)
    ? CUSTOM
    : (CUSHIONS.find(cushion => cushion.id === prefs.cushion)?.id ?? DEFAULT_CUSHION)
const cushionCustomOf = (prefs: Prefs) => (isColour(prefs.cushionCustom) ? prefs.cushionCustom.toUpperCase() : '')
/** One coat's (or other animal's) entry in a choice kept for each, such as its colourway. */
const forCoat = (perCoat: unknown, wearing: string): unknown =>
  typeof perCoat === 'object' && perCoat !== null ? (perCoat as Record<string, unknown>)[wearing] : undefined
const furOf = (prefs: Prefs, wearing: Coat): FurColours =>
  furIn(wearing, forCoat(prefs.coatWay, wearing), forCoat(prefs.coatCustom, wearing))
/** Another animal's colours as the desktop cat keeps them: its colourway's (or its picks'), and its bed's ('' as drawn). */
const animalColoursOf = (prefs: Prefs, name: Exclude<Animal, 'cat'>): AnimalColoursNow => ({
  fur: animalFurIn(name, forCoat(prefs.coatWay, name), forCoat(prefs.coatCustom, name)),
  bed: bedColourIn(name, forCoat(prefs.bed, name), forCoat(prefs.bedCustom, name)) ?? '',
})
type AnimalColoursNow = { fur: Record<string, string>; bed: string }
const NO_PLACE = 'none'
/** A place this copy has things for: none in a copy without them, nor one an older version knew. */
const isPlace = (at: unknown): at is PlaceName => (Object.keys(PLACE_ART) as unknown[]).includes(at)
const placeOf = (prefs: Prefs): Place => (isPlace(prefs.place) ? prefs.place : NO_PLACE)
const languageOf = (prefs: Prefs) => pickLanguage(prefs.language, systemLanguages(), Object.keys(TABLES))

const PRAISE_CHECK_MS = 2000
// A praise older than this belongs to before this conversation was reopened.
const PRAISE_FRESH_MS = 60 * 1000

const SAD_TOOL = 'mcp__desktop-cat__feel_sad'
// Left alone, the cat cheers up by itself after this long.
const SAD_AT_MOST_MS = 3 * 60 * 1000
const SAD_DESCRIPTION = [
  'Shows the person that you are sorry: the pet on their desktop, which is you, hangs its head and cries.',
  'Call it first, before you reply or fix anything, whenever the person is unhappy about a mistake you made:',
  'they say what you did is wrong, broken or not what they asked for, or they sound disappointed or annoyed with you.',
  'Not for a plain new request, a change of mind, or frustration with something other than your work.',
  'It takes no input and changes nothing else, so go on and put the mistake right afterwards.',
].join(' ')

// The conversation can end its turn to wait for work it started in the
// background, which wakes it when done. Only it knows whether it waits on that
// or is done and waits on the person, with a program left running that never
// ends (a dev server, say): so it says so, and the cat types on meanwhile
// rather than calling the person (her pick, 2026-11-24). Said or not, how long
// it waits is its own to watch: the cat never calls for a wait gone long.
const WAIT_TOOL = 'mcp__desktop-cat__wait_on_background'
const WAIT_DESCRIPTION = [
  'Tells the cat on the person\'s desktop, which is you, that you are not done:',
  'you are ending your turn to wait for work you started in the background, which will wake you when it finishes',
  '(tests, a build, a long script). The cat keeps working instead of calling the person.',
  'Call it right before you end such a turn.',
  'Not when you are done and wait on the person, and not for a program left running that does not finish, such as a dev server.',
  'It takes no input and changes nothing else.',
].join(' ')
/** The cat's own tools: what they do is the cat's, not work on the task. */
const CAT_TOOLS: ReadonlySet<string> = new Set([SAD_TOOL, WAIT_TOOL])

const mood = atom({ plugin: 'desktop-cat', key: 'mood' } as const, 'resting')
const lastPraise = atom({ plugin: 'desktop-cat', key: 'lastPraise' } as const, 0)
const sad = atom({ plugin: 'desktop-cat', key: 'sad' } as const, false)
const animal = atom({ plugin: 'desktop-cat', key: 'animal' } as const, CAT as Animal)
const coat = atom({ plugin: 'desktop-cat', key: 'coat' } as const, DEFAULT_COAT as Coat)
// The furs' colours where they differ from the coat as drawn; none at first.
const fur = atom({ plugin: 'desktop-cat', key: 'fur' } as const, {} as FurColours)
const cushion = atom({ plugin: 'desktop-cat', key: 'cushion' } as const, DEFAULT_CUSHION as Cushion)
// A custom cushion's colour, or '' when none was picked.
const cushionCustom = atom({ plugin: 'desktop-cat', key: 'cushionCustom' } as const, '')
const place = atom({ plugin: 'desktop-cat', key: 'place' } as const, NO_PLACE as Place)
// Another animal's colours where they differ from its drawing, and its bed's; none at first.
const animalColours = atom({ plugin: 'desktop-cat', key: 'animalColours' } as const, { fur: {}, bed: '' } as AnimalColoursNow)
const language = atom({ plugin: 'desktop-cat', key: 'language' } as const, SOURCE as string)
// The time a waiting conversation is put off till, for the row above the prompt to draw.
const reminder = atom({ plugin: 'desktop-cat', key: 'remindAt' } as const, 0)
/** The words in the language the cats speak, as last read from the desktop cat's choices. */
const sayNow = async ($: EngineInterface) => textIn(await read($, language))

// Each pose's name under the cat is in the tables (pose.resting and so on).
const POSES = {
  resting: 'RESTING',
  waiting: 'WAITING',
  delegating: 'WORKING',
  calling: 'CALLING',
  thinking: 'THINKING',
  working: 'WORKING',
  talking: 'TALKING',
  sad: 'SAD',
} as const

// What each picture shows, for whoever hears it read out rather than sees it:
// the animal it is, doing what it does in that pose.
const SHOWN: Record<Animal, Record<keyof typeof POSES | 'face', string>> = {
  cat: {
    resting: 'A cat asleep on its cushion',
    waiting: 'A cat with its ears up, waiting',
    delegating: 'A cat tapping at a keyboard while work goes on in the background',
    calling: 'A cat looking at you and tapping the table',
    thinking: 'A cat looking up, lost in thought',
    working: 'A cat tapping at a keyboard',
    talking: 'A cat smiling and talking',
    sad: 'A cat with its head hung low, crying',
    face: "A cat's face",
  },
  cockatiel: {
    resting: 'A cockatiel asleep on its perch',
    waiting: 'A cockatiel looking about, waiting',
    delegating: 'A cockatiel hopping on a keyboard while work goes on in the background',
    calling: 'A cockatiel looking at you and beating a raised wing',
    thinking: 'A cockatiel with its head tilted, lost in thought',
    working: 'A cockatiel hopping on a keyboard',
    talking: 'A cockatiel nodding and talking',
    sad: 'A cockatiel with its head hung low, crying',
    face: "A cockatiel's face",
  },
}

// Another animal's poses, dressed for a place (or none) and in its colours, drawn once each.
const animalsDressed = new Map<string, AnimalPoses>()
function animalPoses(name: Exclude<Animal, 'cat'>, at: Place, colours: AnimalColoursNow) {
  const key = `${name} ${at} ${JSON.stringify(colours)}`
  let poses = animalsDressed.get(key)
  if (poses === undefined) {
    const dress = isPlace(at)
      ? { head: PLACE_ART[at].head, beside: PLACE_ART[at].beside }
      : { head: { sitting: '', lying: '' }, beside: { sitting: '', lying: '' } }
    poses = animalPosesWearing(name, dress, { fur: colours.fur, bed: colours.bed === '' ? null : colours.bed })
    animalsDressed.set(key, poses)
  }
  return poses
}

/** Every pose of the animal it is now: the cat in the coat and furs it wears, dressed for where the cat is (in a place, on the place's own cushion), or another animal, dressed the same. */
async function posesNow($: EngineInterface) {
  const being = await read($, animal)
  if (being !== CAT) {
    return animalPoses(being, await read($, place), await read($, animalColours))
  }
  const wearing = await read($, coat)
  const furs = await read($, fur)
  const at = await read($, place)

  return isPlace(at)
    ? posesOn(wearing, PLACE_ART[at].cushion, at, furs)
    : posesOn(wearing, cushionColours(await read($, cushion), await read($, cushionCustom)), undefined, furs)
}

/** A pose as the cat strikes it now, in its coat, on its cushion, dressed for where it is, and named. */
async function look($: EngineInterface, name: keyof typeof POSES, say: Say) {
  const being = await read($, animal)

  return { source: (await posesNow($))[POSES[name]], alt: SHOWN[being][name], label: say(`pose.${name}`) }
}

/** Puts on the coat the desktop cat wears, takes its cushion, goes where it is
    and speaks its language, when they change. */
async function followDesktopCat($: EngineInterface) {
  const prefs = await readPrefs($)
  const wantedAnimal = animalOf(prefs)
  const wantedCoat = coatOf(prefs)
  const wantedFur = furOf(prefs, wantedCoat)
  const wantedCushion = cushionOf(prefs)
  const wantedCushionCustom = cushionCustomOf(prefs)
  const wantedPlace = placeOf(prefs)
  const wantedLanguage = languageOf(prefs)
  const wantedAnimalColours: AnimalColoursNow = wantedAnimal === CAT ? { fur: {}, bed: '' } : animalColoursOf(prefs, wantedAnimal)

  if ((await read($, language)) !== wantedLanguage) {
    await update($, language, () => wantedLanguage)
  }

  if ((await read($, animal)) !== wantedAnimal) {
    await update($, animal, () => wantedAnimal)
  }

  if ((await read($, coat)) !== wantedCoat) {
    await update($, coat, () => wantedCoat)
  }

  if (JSON.stringify(await read($, fur)) !== JSON.stringify(wantedFur)) {
    await update($, fur, () => wantedFur)
  }

  if ((await read($, cushion)) !== wantedCushion) {
    await update($, cushion, () => wantedCushion)
  }

  if ((await read($, cushionCustom)) !== wantedCushionCustom) {
    await update($, cushionCustom, () => wantedCushionCustom)
  }

  if ((await read($, place)) !== wantedPlace) {
    await update($, place, () => wantedPlace)
  }

  if (JSON.stringify(await read($, animalColours)) !== JSON.stringify(wantedAnimalColours)) {
    await update($, animalColours, () => wantedAnimalColours)
  }
}

let shown: Mood | undefined
let reporting: Promise<void> = Promise.resolve()
let calledAt = 0
let sadAt = 0
let movedOn = false
// While the cat waits on the person, whether the desktop cat meows again every
// few minutes: yes for a card that holds the work up, no for a question left
// in the next-step box, which is seldom urgent and comes at many a turn's end.
let callsAgain = true
// When the desktop cat is to call the person again for this conversation,
// which they put off from the row above the prompt; 0 when they did not.
let remindAt = 0
// This turn left a question in the next-step box.
let asksAtEnd = false
// The person said something while the turn ran: the conversation reads it at
// its next step.
let saidMeanwhile = false
// Whose words are the person's own, however they reached the conversation:
// typed here, sent from their phone, or a button of theirs pressed.
const FROM_THE_PERSON: ReadonlySet<string> = new Set(['composer', 'bridge', 'auto-continuation'])
// A turn ended on a question in the next-step box, and the person has not
// answered it yet. The box stays on their screen through turns they did not
// start, and so does the question.
let questionStands = false
// What starts a turn without the person: another session's message, a
// background task's notice, a schedule. The question still stands through
// these; anything else counts as the person speaking, so that a turn they did
// start never leaves the paw out for a question already answered.
const NOT_THE_PERSON: ReadonlySet<string> = new Set([
  'task-notification',
  'scheduled-trigger',
  'peer',
  'peer-send-message',
  'projects-relay',
  'coordinator',
  'observer',
  'observer-activity',
])
// When the desktop cat was last told how this conversation is.
let reportedAt = 0
// While the cat waits on helpers: when it first saw them all done.
let helpersGoneAt = 0
// This turn said it ends to wait for its background work (WAIT_TOOL).
let endsWaiting = false
// The last turn so ended: the cat types on till another turn starts.
let waitsOnBackground = false

// The desktop cat knows six moods, and draws a conversation whose helpers are
// still at work as one at work: typing, the same pose as the pane cat's, for
// the work goes on whoever does it.
const forDesktopCat = (said: Mood) => (said === 'delegating' ? 'working' : said)

// This Claude cat's own version, read once from its manifest.
let ownVersion: Promise<string | null> | undefined

/** This Claude cat's version, as its plugin.json states it, so the desktop cat
    can tell a Claude cat older than the one it goes with. null when the
    manifest can't be read: the desktop cat then can't tell, and says nothing. */
function versionOf($: EngineInterface) {
  ownVersion ??= $.fs
    .read(`${$.plugin.root}/.claude-plugin/plugin.json`)
    .then(text => {
      const { version } = JSON.parse(text) as { version?: unknown }

      return typeof version === 'string' ? version : null
    })
    .catch(() => null)

  return ownVersion
}

/** One file per conversation, for the desktop cat to read. */
async function report($: EngineInterface, next: Mood, ended: boolean) {
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'))

  if (home !== undefined) {
    const now = await $.clock.now()

    reportedAt = now
    await $.fs.write(
      `${home}/.desktop-cat/sessions/${await $.session.id()}.json`,
      JSON.stringify({
        mood: forDesktopCat(next),
        updatedAt: now,
        ended,
        calledAt,
        // Asked for only through a call's first half hour: a conversation left
        // waiting for hours keeps the cat's paw out, not its voice.
        callsAgain: callsAgain && (calledAt === 0 || now - calledAt < MEOWS_AGAIN_FOR_MS),
        remindAt,
        sadAt,
        movedOn,
        // The Claude desktop app's own id for this conversation, which its
        // links open: a click on the desktop cat waiting on the person brings
        // them here. The app sets it for the conversations it runs; a terminal
        // has none.
        appSession: await $.env.get('CLAUDE_CODE_HOST_SESSION_ID'),
        // Claude cats before 1.21.0 never said.
        pluginVersion: await versionOf($),
      }),
    )
  }
}

function reportAgain($: EngineInterface) {
  reporting = reporting.then(() => report($, shown ?? 'waiting', false)).catch(() => {})
}

/** Told off: sad until the person speaks again, the cat gets to work, or a while passes. */
async function feelSad($: EngineInterface) {
  const at = await $.clock.now()

  sadAt = at
  movedOn = false
  await update($, sad, () => true)
  reportAgain($)
  $.clock.after(SAD_AT_MOST_MS, () => {
    if (sadAt === at) {
      void update($, sad, () => false)
    }
  })
}

/** The person spoke again, or comforted the cat: that is the end of it. */
function cheerUp($: EngineInterface) {
  if (sadAt !== 0) {
    sadAt = 0
    void update($, sad, () => false)
    reportAgain($)
  }
}

/** Busy putting it right: the desktop cat stays sad a moment longer, then works. */
function getToWork($: EngineInterface) {
  if (sadAt !== 0 && !movedOn) {
    movedOn = true
    void update($, sad, () => false)
    reportAgain($)
  }
}

// Questions put to the person reach them in any permission mode.
const ASKS_THE_PERSON = new Set(['AskUserQuestion', 'ExitPlanMode'])
// One meow for one moment, should two signs of it arrive together.
const ONE_CALL_MS = 2000

/** Waiting on the person: the cat looks at them and taps the table, and meows. */
function askThePerson($: EngineInterface) {
  callsAgain = true
  become($, 'calling')
  callOut($)
}

// The built-in browser's card for a site not yet allowed (允許 Claude 在 …
// 上執行操作？) waits on the person inside the call itself and raises no
// permission event: a probe on 2026-11-20 saw the permission check's ask on
// the call, then nothing till the person's answer ended it, from a helper's
// call as from the conversation's own. So the cat takes that ask as the card
// going up and the call's end as the answer. In auto mode the classifier
// settles the ask instead (tool.judge), and the browser asks the person only
// when it gives no verdict: an allowed site opened with no card. It leans on
// how the browser asks today, not on an event made for it.
const SITE_CARD_TOOL = /^mcp__Claude_Browser__/
// The permission mode each loop runs in, as its classic events last said:
// 'main' for the conversation's own, else a helper's id.
const permissionModes = new Map<string, string>()
const loopOf = (agentId: string | undefined) => agentId ?? 'main'

/** Keeps the mode a classic event says its loop runs in. */
function noteMode(e: { permission_mode?: string; agent_id?: string }) {
  if (typeof e.permission_mode === 'string') {
    permissionModes.set(loopOf(e.agent_id), e.permission_mode)
  }
}

/** Is the loop in auto mode, where the classifier settles an ask? A helper not
    heard from yet runs as the conversation does. */
const isAuto = (agentId: string | undefined) =>
  (permissionModes.get(loopOf(agentId)) ?? permissionModes.get('main')) === 'auto'
// A card stays up till the person answers it; an ask that ends the call at
// once (nobody there to ask, say) put none up. The cat waits this long to tell.
const SITE_CARD_AFTER_MS = 1000
// The browser calls asked about and not over yet: a card may be up for them.
const siteAsks = new Set<string>()
// The browser calls whose site card waits on the person now, from any loop.
const siteCards = new Set<string>()
// What the cat would be doing but for those cards, taken up once they're answered.
let afterSiteCards: Mood | undefined

/** The browser was asked about a call: if the call is still waiting a moment
    later, its card is up. */
function siteAsked($: EngineInterface, id: string) {
  siteAsks.add(id)
  $.clock.after(SITE_CARD_AFTER_MS, () => {
    if (siteAsks.has(id)) {
      siteCardUp($, id)
    }
  })
}

/** A site card is up: the cat reaches out as for any card, and keeps what it
    was doing for later. */
function siteCardUp($: EngineInterface, id: string) {
  if (siteCards.has(id)) {
    return
  }

  if (shown === 'calling') {
    siteCards.add(id)
    callsAgain = true
    callOut($)
  } else {
    afterSiteCards = shown
    siteCards.add(id)
    askThePerson($)
  }
}

/** A call is over: its site card, if one was up, has been answered; once none
    is left the cat goes back to what it would be doing. */
function siteCardDown($: EngineInterface, id: string) {
  siteAsks.delete(id)

  if (!siteCards.delete(id) || siteCards.size > 0) {
    return
  }

  const back = afterSiteCards
  afterSiteCards = undefined

  if (back !== undefined) {
    become($, back)
  }
}

// The Claude desktop app's next-step box. A turn can end on a question there,
// in its `ask`: no card, but the person's answer is awaited all the same.
const NEXT_STEP_BOX = 'mcp__ccd_turn__wrap_up'
// The app's tools for the turn's own bookkeeping, the box among them: its task
// list is often updated beside the box, and is not work on the task.
const TURN_BOOKKEEPING = 'mcp__ccd_turn__'

/** Did this call leave a question in the next-step box? */
const asksInTheBox = (e: object) => {
  const ask = 'ask' in e ? e.ask : undefined

  return typeof ask === 'string' && ask.trim() !== ''
}

/** A turn that ends on a question in the next-step box: the cat waits on the
    person as for a card, with one meow, and the desktop cat does not meow again. */
function askInTheBox($: EngineInterface) {
  callsAgain = false
  questionStands = true
  become($, 'calling')
  callOut($)
}

/** A turn someone else started (another session's message, a background
    task's notice) ended with nothing new to ask, while the question left in the
    box still waits on the person: the cat reaches out for it again, quietly,
    as it meowed for it once already. */
function stillAsking($: EngineInterface) {
  callsAgain = false
  become($, 'calling')
}

/** A meow from the desktop cat: the work is done, or someone must answer. */
function callOut($: EngineInterface) {
  reporting = reporting
    .then(async () => {
      const now = await $.clock.now()

      if (calledAt !== 0 && now - calledAt < ONE_CALL_MS) {
        return
      }

      calledAt = now
      await report($, shown ?? 'working', false)
    })
    .catch(() => {})
}

// The desktop cat stops counting a conversation it has not heard from in half
// an hour, taking it for closed. One that waits on the person is still there:
// it says so every few minutes, the cat keeps its paw out however long the
// person is away, and the meow every few minutes ends with the first half hour.
const MEOWS_AGAIN_FOR_MS = 30 * 60 * 1000

/** While the conversation waits on the person, the desktop cat keeps hearing of it. */
async function checkWaiting($: EngineInterface) {
  if (shown !== 'calling') {
    return
  }

  const now = await $.clock.now()

  if (shown === 'calling' && now - reportedAt >= STILL_HERE_MS) {
    reportAgain($)
  }
}

// How long the person can put a waiting conversation off for, from the row
// above the prompt: each is named in the tables (remind.in15 and so on).
const REMIND_IN = [
  { id: 'in15', minutes: 15 },
  { id: 'in30', minutes: 30 },
  { id: 'in60', minutes: 60 },
] as const

// The cat's own mark at the start of its row, so the row is seen to be the
// cat's and not the app's: the paw print of the working row, standing still.
const ROW_PAW_ALT = 'A pink paw print'
const ROW_PAW_SIZE = 16
// The desktop app stands a picture in a row on the words' baseline, its foot
// on the line the words stand on, rather than centring it; a taller picture
// pushes the words down with it. The words' ink fills the 11 to 12 pixels just
// above that line (her screenshots of 2026-11-19), while the paw print's ink
// fills the middle three quarters of its square, which set it 3 px above the
// words. So the square stays 16 px, and the paw stands on its foot, a little
// smaller, as tall as the words: its lowest point (y 87.5) to the bottom edge.
const ROW_PAW = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="${PAW_PINK}"><g transform="translate(50 100) scale(.92) translate(-50 -87.5)">${PAW_PRINT}</g></svg>`
// The row's words in the cat's rose brown: the band and the buttons are the
// app's own (a desktop draws its native button from the label, whatever colour
// is asked of its words), and these tell the row is the cat's. A row cannot
// tell a light app from a dark one, so the one colour must read on both. Her
// pick of the looks tried on 2026-11-19.
const ROW_WORDS = '#A0766F'

/** An hour and minute as the language writes them: 下午3:30, 3:30 PM. */
const timeOfDay = (at: number, inLanguage: string) =>
  new Intl.DateTimeFormat(inLanguage, { hour: 'numeric', minute: '2-digit' }).format(at)

/** The person has read what is asked and would rather come back to it: the
    desktop cat is quiet about this conversation till then, and calls them
    again at that time. */
async function remindLater($: EngineInterface, minutes: number) {
  const at = (await $.clock.now()) + minutes * 60 * 1000

  // Answered meanwhile: nothing is left to put off.
  if (shown !== 'calling') {
    return
  }

  remindAt = at
  await update($, reminder, () => at)
  reportAgain($)
}

/** No reminder any longer: answered, taken back, or its time has come. */
function forgetReminder($: EngineInterface) {
  if (remindAt !== 0) {
    remindAt = 0
    void update($, reminder, () => 0)
  }
}

/** The person takes the reminder back: the desktop cat calls as before. */
function takeBackReminder($: EngineInterface) {
  if (remindAt !== 0) {
    forgetReminder($)
    reportAgain($)
  }
}

/** The time the person asked for has come: the conversation calls them again
    as of that time, the very moment a desktop cat keeping the time itself
    began to call, so it meows once. */
async function checkReminder($: EngineInterface) {
  if (remindAt === 0) {
    return
  }

  const now = await $.clock.now()

  if (remindAt !== 0 && now >= remindAt) {
    calledAt = remindAt
    forgetReminder($)
    reportAgain($)
  }
}

// The conversation's turn can end while helpers it sent off work on in the
// background. The cat then keeps typing for them, rather than sleeping, so
// nobody takes the work for done. A teammate idle between messages is not at
// work, nor is a helper that ended; and a command left running (a dev server,
// say) is no helper at all, or the cat would never sleep.
const AT_WORK: ReadonlySet<AgentInfo['status']> = new Set(['pending', 'running', 'waiting'])
// The last helper's end usually wakes the conversation within moments: the cat
// waits this long before it sleeps, rather than nodding off in between.
const HELPERS_GONE_MS = 5000
// The desktop cat stops counting a conversation it has not heard from in half
// an hour: while helpers work on, it hears again well before then.
const STILL_HERE_MS = 10 * 60 * 1000

/** Is a helper the conversation sent off still at work? A plugin's own agent
    (an observer, say) is not one the person waits on. */
async function helpersAtWork($: EngineInterface) {
  const agents = await $.agent.list()

  return agents.some(agent => agent.spawnedBy === undefined && AT_WORK.has(agent.status))
}

/** The turn is over and its helpers' work is not: the cat waits on them, and
    does not meow, as nothing is done yet. */
function waitOnHelpers($: EngineInterface) {
  helpersGoneAt = 0
  become($, 'delegating')
}

/** While the cat waits on helpers: it sleeps a little after the last is done,
    should nothing wake the conversation (a helper stopped, say), and keeps the
    desktop cat hearing of it till then. */
async function checkHelpers($: EngineInterface) {
  if (shown !== 'delegating') {
    return
  }

  const atWork = waitsOnBackground || (await helpersAtWork($))
  const now = await $.clock.now()

  // A turn may have begun meanwhile.
  if (shown !== 'delegating') {
    return
  }

  if (atWork) {
    helpersGoneAt = 0

    if (now - reportedAt >= STILL_HERE_MS) {
      reportAgain($)
    }
  } else if (helpersGoneAt === 0) {
    helpersGoneAt = now
  } else if (now - helpersGoneAt >= HELPERS_GONE_MS) {
    become($, 'resting')
  }
}

// The windows the cans beside the desktop cat show: this meal, and the week's food.
const CANS = { five_hour: 'fiveHour', seven_day: 'sevenDay' } as const
const isCan = (kind: string): kind is keyof typeof CANS => kind in CANS

/** How much of each window is used and when it fills again, for the desktop cat's cans. */
async function reportUsage($: EngineInterface, rateLimits: SessionRateLimit[]) {
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'))
  const windows = rateLimits.flatMap(limit =>
    isCan(limit.kind) ? [[CANS[limit.kind], { percentUsed: limit.percentUsed, resetsAt: limit.resetsAt ?? null }]] : [],
  )

  // Off a subscription there are none to show, and nothing is written.
  if (home !== undefined && windows.length > 0) {
    await $.fs.write(
      `${home}/.desktop-cat/usage.json`,
      JSON.stringify({ ...Object.fromEntries(windows), seenAt: await $.clock.now() }),
    )
  }
}

/**
 * A pat in the person's own words, one short line in the conversation, as
 * they asked: what it means and how to answer it is in PAT_SECTION. Built from
 * the count alone: nothing in the file reaches the model as words.
 */
function praiseText(praise: Record<string, unknown>, isComfort: boolean, say: Say) {
  const count = praise.head

  if (!(Number.isInteger(count) && Number(count) > 0 && Number(count) < 1000)) {
    return null
  }

  return say(isComfort ? 'pat.comfort' : 'pat.praise', { count: Number(count) })
}

async function checkPraise($: EngineInterface) {
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME'))

  if (home === undefined) {
    return
  }

  const file = `${home}/.desktop-cat/inbox/${await $.session.id()}.json`

  if (!(await $.fs.exists(file))) {
    return
  }

  const praise = JSON.parse(await $.fs.read(file))
  const at = Number(praise.at)
  let isNew = false

  // In shared state, so a reload neither repeats a praise nor sends it twice.
  await update($, lastPraise, seen => {
    isNew = at > (seen ?? 0)

    return isNew ? at : (seen ?? 0)
  })

  const now = await $.clock.now()

  if (isNew && now - at < PRAISE_FRESH_MS) {
    const text = praiseText(praise, sadAt !== 0 && now - sadAt < SAD_AT_MOST_MS, await sayNow($))

    if (text !== null) {
      cheerUp($)
      // As the person's own words, so the conversation shows the pat alone,
      // not the frame a plugin's message comes in.
      await $.prompt.submit({ text, asUser: true })
    }
  }
}

function become($: EngineInterface, next: Mood) {
  // While a site card waits on the person the cat keeps its paw out: what it
  // would do meanwhile, a helper's turn ending say, it does once that's answered.
  if (siteCards.size > 0 && shown === 'calling') {
    afterSiteCards = next

    return
  }

  if (shown !== next) {
    shown = next
    void update($, mood, () => next)

    // Answered, or on to something else: nothing is put off any longer. A
    // question still standing through a turn the person did not start is
    // still put off as they asked.
    if (next !== 'calling' && !questionStands) {
      forgetReminder($)
    }

    // In order, so a slow write cannot leave an older mood as the last word.
    // A failed report only leaves the desktop cat a step behind.
    reporting = reporting.then(() => report($, next, false)).catch(() => {})
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // The shared choices first, the language among them, so the commands
    // are described in it.
    await followDesktopCat($).catch(() => {})
    // What the row above the prompt draws is what this run of the cat knows.
    await update($, reminder, () => remindAt)
    const say = await sayNow($)
    await $.command.register({ name: 'cat', description: say('command.cat') })
    await $.command.register({ name: 'cat-voice', description: say('command.catVoice') })
    $.clock.every(PRAISE_CHECK_MS, () => {
      void checkPraise($).catch(() => {})
      void followDesktopCat($).catch(() => {})
      void checkHelpers($).catch(() => {})
      void checkReminder($).catch(() => {})
      void checkWaiting($).catch(() => {})
    })
    await $.tool.register({ name: 'feel_sad', description: SAD_DESCRIPTION, isDeferred: false })
    await $.tool.register({ name: 'wait_on_background', description: WAIT_DESCRIPTION, isDeferred: false })

    return next(e)
  })

  on('prompt.submit', ($, e, next) => {
    if (e.command === undefined && e.isMeta === undefined) {
      cheerUp($)

      if (!NOT_THE_PERSON.has(e.origin.kind)) {
        questionStands = false
      }

      // Said while a turn runs, not to start one.
      if (e.turnId !== undefined && FROM_THE_PERSON.has(e.origin.kind)) {
        saidMeanwhile = true
      }
    }

    return next(e)
  })

  // Only the cat's face changes, so nobody needs to be asked.
  on('tool.check', { tool: SAD_TOOL }, () => ({ decision: 'allow' }))

  on('tool.call', { tool: SAD_TOOL }, async ($, e) => {
    if (e.agentId === undefined) {
      await feelSad($)
    }

    return { result: 'The cat on the desktop hangs its head. Now put the mistake right.' }
  })

  // Only what the cat shows changes, so nobody needs to be asked.
  on('tool.check', { tool: WAIT_TOOL }, () => ({ decision: 'allow' }))

  on('tool.call', { tool: WAIT_TOOL }, ($, e) => {
    if (e.agentId === undefined) {
      endsWaiting = true
    }

    return { result: 'The cat keeps working while you wait for your background work.' }
  })

  // Each time a window moves a whole point, the cans follow.
  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('rateLimits')) {
      await reportUsage($, e.rateLimits).catch(() => {})
    }

    return next(e)
  })

  on('session.end', async ($, e, next) => {
    await reporting
    await report($, 'resting', true).catch(() => {})

    return next(e)
  })

  on('command.run', { command: 'cat-voice' }, async ($, e) => {
    const asked = e.args.trim().toLowerCase()
    const level = VOICE_WORDS[asked]
    const say = await sayNow($)

    // A strength turns the voice on at that strength.
    if (level !== undefined) {
      await writePrefs($, { voice: true, voiceLevel: level })

      return { text: say('voice.level', { level: say(`voice.${level}`) }) }
    }

    const isOn = asked === 'on' ? true : asked === 'off' ? false : !(await isVoiceOn($))
    await writePrefs($, { voice: isOn })

    return { text: say(isOn ? 'voice.on' : 'voice.off') }
  })

  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)

    const prefs = await readPrefs($)

    // A bare prompt holds only the engine's own words.
    if (e.traits.includes('bare')) {
      return composed
    }

    const pat = { id: PAT_SECTION, text: PAT, scope: 'session' } as const

    if (prefs.voice === false) {
      return { sections: [...composed.sections, pat] }
    }

    return {
      sections: [...composed.sections, { id: VOICE_SECTION, text: voiceOf(animalOf(prefs), voiceLevelOf(prefs)), scope: 'session' }, pat],
    }
  })

  on('command.run', { command: 'cat' }, async $ => {
    const say = await sayNow($)
    const opened = await $.ui.open({ id: PANE, title: say('pane.title') })

    return { text: opened.isPlaced ? say('pane.opened') : say('pane.failed', { reason: opened.reason }) }
  })

  on('turn.step', async function* ($, e, next) {
    if (e.agentId !== undefined) {
      return yield* next(e)
    }

    // What the person said while the last step ran is read now. A question
    // put in the box before that was put without knowing it, and no longer
    // stands; one put from here on does.
    if (saidMeanwhile) {
      saidMeanwhile = false
      asksAtEnd = false
    }

    // A turn has started: whatever the last one waited on, this one is under way.
    waitsOnBackground = false
    become($, 'waiting')

    for await (const chunk of next(e)) {
      if (chunk.kind === 'text') {
        become($, 'talking')
      } else if (chunk.kind === 'thinking') {
        become($, 'thinking')
      } else if (chunk.kind === 'tool') {
        become($, 'working')
      }

      yield chunk
    }
  })

  on('tool.call', async ($, e, next) => {
    const isOurs = e.agentId === undefined && !('tool' in e && CAT_TOOLS.has(e.tool))

    if (isOurs) {
      become($, 'working')
      getToWork($)

      // A question in the box waits on the person only if the turn ends on
      // it. Work after the box means the turn went on, as when the person's
      // answer arrived while it ran: nothing is being asked by its end.
      const tool = 'tool' in e && typeof e.tool === 'string' ? e.tool : ''

      if (tool === NEXT_STEP_BOX) {
        asksAtEnd = asksInTheBox(e)
      } else if (!tool.startsWith(TURN_BOOKKEEPING)) {
        asksAtEnd = false
      }
    }

    // Beneath run the card that asks the person and the tool itself, with no
    // sign between them of the person's answer: the cat waits on them till
    // the call is over, however it ends.
    let result

    try {
      result = await next(e)
    } finally {
      siteCardDown($, e.tool_use_id)
    }

    if (isOurs && shown === 'calling') {
      become($, 'working')
    }

    return result
  })

  on('tool.check', async ($, e, next) => {
    const verdict = await next(e)

    // A real call that puts a question to the person, not a plugin's query.
    // Any other ask may still be settled by the mode without asking anyone.
    if (verdict.decision === 'ask' && e.tool_use_id !== undefined && ASKS_THE_PERSON.has(e.tool)) {
      askThePerson($)
    } else if (
      verdict.decision === 'ask' &&
      e.tool_use_id !== undefined &&
      next.origin.plugin === 'engine' &&
      SITE_CARD_TOOL.test(e.tool) &&
      !isAuto(e.agentId)
    ) {
      // The model's own call, or a helper's, to a site the browser will ask about.
      siteAsked($, e.tool_use_id)
    }

    return verdict
  })

  // Auto mode's classifier on a browser call: with no verdict of its own, the
  // ask goes to the person, and the browser puts its card up. tool.judge is
  // newer than some Claude Codes this cat runs on (2.1.326 has it, 2.1.325 not),
  // and a name a build doesn't know refuses the whole module: the glob reaches
  // it where there is one, and every other tool event passes by untouched.
  on('tool.*', async ($, e, next) => {
    if (!next.is('tool.judge', e)) {
      return next(e)
    }

    const verdict = await next(e)

    if (verdict.decision === 'ask' && next.origin.plugin === 'engine' && SITE_CARD_TOOL.test(e.tool) && isAuto(e.agentId)) {
      siteAsked($, e.tool_use_id)
    }

    return verdict
  })

  // The card asking the person for permission, once the mode has had its say.
  on('classic.PermissionRequest', ($, e, next) => {
    noteMode(e)
    askThePerson($)

    return next(e)
  })

  // Each loop's permission mode, from the events that carry it.
  on('classic.SessionStart', ($, e, next) => {
    noteMode(e)

    return next(e)
  })

  on('classic.UserPromptSubmit', ($, e, next) => {
    noteMode(e)

    return next(e)
  })

  on('classic.PostToolUse', ($, e, next) => {
    noteMode(e)

    return next(e)
  })

  on('classic.PostToolUseFailure', ($, e, next) => {
    noteMode(e)

    return next(e)
  })

  on('classic.PostToolBatch', ($, e, next) => {
    noteMode(e)

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      // Said during the turn's last step: the person has spoken already, and
      // their words start the next turn at once.
      const asked = asksAtEnd && !saidMeanwhile
      // Said by a turn that ended as it said, not one cut short.
      const waits = endsWaiting && e.reason === 'answer'
      asksAtEnd = false
      saidMeanwhile = false
      endsWaiting = false

      if (asked && e.reason === 'answer') {
        askInTheBox($)
      } else if (questionStands) {
        stillAsking($)
      } else if (waits || (await helpersAtWork($).catch(() => false))) {
        // The meow comes when the conversation, woken by its helpers or its
        // background work, answers.
        waitsOnBackground = waits
        waitOnHelpers($)
      } else {
        become($, 'resting')

        if (e.reason === 'answer') {
          callOut($)
        }
      }
    }

    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const pose = await look($, (await read($, sad)) ? 'sad' : await read($, mood), await sayNow($))

    if (e.surface === 'terminal') {
      const { Text } = $.ui.resolve(e)

      return <Text>=^･ω･^= {pose.label}</Text>
    }

    const { Box, Svg, Text } = $.ui.resolve(e)

    return (
      <Box flexDirection="column" alignItems="center" gap="xs">
        <Svg
          source={pose.source}
          alt={pose.alt}
          width={180}
          height={180}
          isInteractive
        />
        <Text dimColor>{pose.label}</Text>
      </Box>
    )
  })

  // While the conversation waits on the person, a row above the prompt lets
  // them put it off: by then they have read what is asked, here, which the
  // desktop cat could not know. Each conversation has its own.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface === 'terminal' || e.props.hasSurvey || (await read($, mood)) !== 'calling') {
      return next(e)
    }

    const say = await sayNow($)
    const at = await read($, reminder)
    const { Box, Button, Svg, Text } = $.ui.resolve(e)
    const paw = <Svg source={ROW_PAW} alt={ROW_PAW_ALT} width={ROW_PAW_SIZE} height={ROW_PAW_SIZE} />
    const button = (key: string, label: string, onPress: () => void) => (
      <Button key={key} label={label} onPress={onPress} />
    )

    if (at !== 0) {
      return (
        <Box flexDirection="row" alignItems="center" gap="sm">
          {paw}
          <Text color={ROW_WORDS}>{say('remind.setFor', { time: timeOfDay(at, await read($, language)) })}</Text>
          {button('remind-cancel', say('remind.cancel'), () => takeBackReminder($))}
        </Box>
      )
    }

    return (
      <Box flexDirection="row" alignItems="center" gap="sm">
        {paw}
        <Text color={ROW_WORDS}>{say('remind.label')}</Text>
        {REMIND_IN.map(wait =>
          button(`remind-${wait.id}`, say(`remind.${wait.id}`), () => void remindLater($, wait.minutes)),
        )}
      </Box>
    )
  })

  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    if (e.surface === 'terminal') {
      return next(e)
    }

    // A paw print stamping, whatever the turn is doing: the cat itself would
    // be too small to make out here.
    const { Box, Svg } = $.ui.resolve(e)

    return (
      <Box flexDirection="row" alignItems="center" gap="sm">
        <Svg source={WORKING_PAW} alt="A pink paw print stamping" width={22} height={22} isInteractive />
        {await next(e)}
      </Box>
    )
  })

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    // Not `isFirstOfReply`: the desktop app sets it only when the text is a
    // message's very first block, so a reply that opens by thinking had no cat.
    if (e.surface === 'terminal' || e.props.isSummary) {
      return next(e)
    }

    const { Box, Svg } = $.ui.resolve(e)

    return (
      <Box flexDirection="row" alignItems="flex-start" gap="sm">
        <Svg
          source={(await posesNow($)).AVATAR}
          alt={SHOWN[await read($, animal)].face}
          width={32}
          height={32}
        />
        <Box flexGrow={1} flexShrink={1}>
          {await next(e)}
        </Box>
      </Box>
    )
  })
}
