const Sound = (() => {
  const LEVELS = { low: 0.35, medium: 0.65, high: 1 }
  // Purring stays soft and typing softer still: it can go on for a long while.
  // Picked up, the cat gives only a faint little mew.
  const GAINS = { purr: 0.28, typing: 0.22, meow: 0.7, mew: 0.09 }
  const FADE_STEP_MS = 30
  const FADE_STEPS = 10
  // Between two mews the chatter's voice should have moved on this far at least.
  const STUCK_AFTER_MS = 250
  // Each animal's own voice, by what it is for: its call (meow), its faint
  // sound when picked up (mew), what goes round while it is petted (purr),
  // and its chatter while talking: little bits cut from its call, each pitched
  // a little up or down at random, in bursts with a breath between, tuned by
  // ear. Times are in seconds. Each sound is as loud as the cat's it stands
  // in for, so the gains above serve every animal. An animal without a voice
  // of its own speaks with the cat's.
  const VOICES = {
    cat: {
      meow: 'sounds/meow.wav',
      mew: 'sounds/mew.wav',
      purr: 'sounds/purr.wav',
      chatter: {
        source: 'sounds/meow.wav',
        gain: 0.2,
        speed: 2,
        semitones: 4,
        from: 0.2,
        length: 0.055,
        gap: 0.12,
        mostInBreath: 5,
        breath: 0.35,
      },
    },
    // Redrawn as clean tones from recordings of a real cockatiel (CREDITS.md);
    // picked by ear on 2026-12-06. Its chatter is cut from its call, played as
    // it is, not sped up as the meow is. Petted, it chirrups softly round and
    // round, lower and slower than the bird it was drawn from.
    cockatiel: {
      meow: 'sounds/cockatiel/call.wav',
      mew: 'sounds/cockatiel/lift.wav',
      purr: 'sounds/cockatiel/pet.wav',
      chatter: {
        source: 'sounds/cockatiel/call.wav',
        gain: 0.2,
        speed: 1,
        semitones: 3,
        from: 0.06,
        length: 0.07,
        gap: 0.12,
        mostInBreath: 5,
        breath: 0.4,
      },
    },
  }

  const makeLoop = source => {
    const audio = new Audio(source)
    audio.loop = true
    audio.volume = 0

    return { audio, source, wanted: false, fade: null }
  }

  let animal = 'cat'
  let own = VOICES.cat
  const loops = {
    purr: makeLoop(own.purr),
    typing: makeLoop('sounds/typing.wav'),
  }
  const played = { meow: 0, mew: 0, chatter: 0, renewedVoice: 0 }
  let isEnabled = true
  let level = LEVELS.medium

  // The chatter needs its call's own samples, to cut and pitch each bit. Its
  // voice can fall silent after the cat has run a long while, its sound output
  // changed under it: closed, stuck asleep, or saying it plays while its clock
  // stands still. The chatter then speaks through a new one; the samples, once
  // read, serve any voice.
  let voice = new AudioContext()
  let lastMew = null
  // Each call's samples once read, by file; null while being read.
  const samples = new Map()
  const chatterSamples = () => samples.get(own.chatter.source) ?? null

  function renewVoice() {
    voice.close().catch(() => {})
    voice = new AudioContext()
    lastMew = null
    played.renewedVoice += 1
  }

  const isStuck = () =>
    voice.state === 'closed' ||
    (lastMew !== null &&
      performance.now() - lastMew.at >= STUCK_AFTER_MS &&
      voice.currentTime <= lastMew.clock)

  // Speakers or earphones plugged in or out: start afresh on what plays now.
  navigator.mediaDevices?.addEventListener('devicechange', renewVoice)
  function readSamples(source) {
    if (samples.has(source)) {
      return
    }

    samples.set(source, null)
    const request = new XMLHttpRequest()
    request.open('GET', source)
    request.responseType = 'arraybuffer'
    request.onload = () =>
      voice.decodeAudioData(request.response).then(read => {
        samples.set(source, read)
        settleChatter()
      }, () => {})
    request.send()
  }

  readSamples(own.chatter.source)

  const chatter = { wanted: false, timer: null, leftInBreath: 0 }
  // Not quite even, the way speech is not.
  const roughly = seconds => seconds * (0.75 + Math.random() * 0.5)
  const breathLength = () => 2 + Math.floor(Math.random() * (own.chatter.mostInBreath - 1))

  function chatterMew() {
    if (isStuck()) {
      renewVoice()
    }

    const way = own.chatter
    const speed = way.speed * 2 ** (((Math.random() * 2 - 1) * way.semitones) / 12)
    const volume = way.gain * level
    const fadeOut = Math.min(0.04, way.length / 2)
    const source = voice.createBufferSource()
    source.buffer = chatterSamples()
    source.playbackRate.value = speed
    const loudness = voice.createGain()
    const now = voice.currentTime
    // Only enough of a fade in to keep from clicking, and a quick fade out.
    loudness.gain.setValueAtTime(0, now)
    loudness.gain.linearRampToValueAtTime(volume, now + 0.004)
    loudness.gain.setValueAtTime(volume, now + way.length - fadeOut)
    loudness.gain.linearRampToValueAtTime(0, now + way.length)
    source.connect(loudness).connect(voice.destination)
    source.start(now, way.from, way.length * speed)
    lastMew = { at: performance.now(), clock: now }
    played.chatter += 1
  }

  function nextChatter() {
    if (chatterSamples() === null) {
      chatter.timer = null
      settleChatter()
      return
    }

    chatterMew()
    chatter.leftInBreath -= 1
    let wait = own.chatter.gap

    if (chatter.leftInBreath <= 0) {
      chatter.leftInBreath = breathLength()
      wait = own.chatter.breath
    }

    chatter.timer = setTimeout(nextChatter, roughly(wait) * 1000)
  }

  function settleChatter() {
    const isOn = isEnabled && chatter.wanted && chatterSamples() !== null

    if (isOn && chatter.timer === null) {
      if (voice.state === 'closed') {
        renewVoice()
      }

      voice.resume().catch(() => {})
      chatter.leftInBreath = breathLength()
      nextChatter()
    } else if (!isOn && chatter.timer !== null) {
      clearTimeout(chatter.timer)
      chatter.timer = null
    }
  }

  function settleLoop(name) {
    const loop = loops[name]
    const target = isEnabled && loop.wanted ? GAINS[name] * level : 0
    const start = loop.audio.volume
    let step = 0

    clearInterval(loop.fade)

    if (target > 0 && loop.audio.paused) {
      loop.audio.play().catch(() => {})
    }

    loop.fade = setInterval(() => {
      step += 1
      loop.audio.volume = start + ((target - start) * step) / FADE_STEPS

      if (step === FADE_STEPS) {
        clearInterval(loop.fade)

        if (target === 0) {
          loop.audio.pause()
        }
      }
    }, FADE_STEP_MS)
  }

  return {
    setLoop(name, isOn) {
      if (loops[name].wanted !== isOn) {
        loops[name].wanted = isOn
        settleLoop(name)
      }
    },

    setChatter(isOn) {
      chatter.wanted = isOn
      settleChatter()
    },

    /** Speaks with this animal's voice (the cat's, for any without one of its own). */
    setVoice(name) {
      const wanted = VOICES[name] === undefined ? 'cat' : name

      if (wanted === animal) {
        return
      }

      animal = wanted
      own = VOICES[wanted]
      readSamples(own.chatter.source)

      // Its own sound while petted, carrying on where the last one was if it was going.
      if (loops.purr.source !== own.purr) {
        const old = loops.purr
        clearInterval(old.fade)
        old.audio.pause()
        loops.purr = makeLoop(own.purr)
        loops.purr.wanted = old.wanted
        settleLoop('purr')
      }

      settleChatter()
    },

    shot(name) {
      if (isEnabled) {
        const audio = new Audio(own[name])
        audio.volume = GAINS[name] * level
        audio.play().catch(() => {})
        played[name] += 1
      }
    },

    configure({ enabled, volume }) {
      isEnabled = enabled === true
      level = LEVELS[volume] ?? LEVELS.medium
      Object.keys(loops).forEach(settleLoop)
      settleChatter()
    },

    state() {
      return {
        purr: !loops.purr.audio.paused,
        typing: !loops.typing.audio.paused,
        chattering: chatter.timer !== null,
        chatterReady: chatterSamples() !== null,
        voice: animal,
        sounds: { meow: own.meow, mew: own.mew, purr: loops.purr.source, chatter: own.chatter.source },
        purrSeconds: loops.purr.audio.duration,
        typingSeconds: loops.typing.audio.duration,
        ...played,
      }
    },
  }
})()
