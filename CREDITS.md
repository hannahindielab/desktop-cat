# Credits / 素材來源

The code in this repository is under the license in [LICENSE](LICENSE). The pictures and sounds
below come from elsewhere and keep their own licenses.

本專案的程式碼依 [LICENSE](LICENSE) 授權；以下圖片與音效來自其他來源，各自依原本的授權使用。

## Pictures / 圖片

Every cat picture was made for this project and traced into vector shapes, in `plugin/hooks/coat-art.ts`.
The thought cloud, keyboard, speech bubble, hearts and the other small marks are drawn in code in
`plugin/hooks/cats.ts`.

貓的圖都是為本專案製作，再描成向量圖形，放在 `plugin/hooks/coat-art.ts`。思考雲、鍵盤、對話框、愛心等小圖示是用程式碼畫的（`plugin/hooks/cats.ts`）。

| What | Where it is | Source |
| --- | --- | --- |
| The calico cat sitting | `CALICO` in `plugin/hooks/coat-art.ts` | Generated with AI image generation for this project, then traced |
| The tuxedo cat sitting | `TUXEDO` in `plugin/hooks/coat-art.ts` | Generated with Codex image generation from the calico cat, then traced; its dark paw repainted for this project |
| The calico and tuxedo asleep on the cushion | `cushion` in each coat in `plugin/hooks/coat-art.ts` | Generated with Codex image generation, then traced; the coat patterns repainted for this project |
| The Siamese cat, sitting and asleep | `SIAMESE` in `plugin/hooks/coat-art.ts` | Drawn in code for this project on the same traced cat: a cream coat with soft gradient points |
| The cockatiel: sitting, asleep on its perch, and calling | `COCKATIEL` in `plugin/hooks/animal-art.ts` | Generated with Codex image generation for this project, then traced |
| The food cans beside the desktop cat | `desktop-app/tools/can-art.mjs`, built into `desktop-app/src/cans.js` | Drawn in code for this project |
| The millet beside the cockatiel | `desktop-app/tools/millet-art.mjs`, built into `desktop-app/src/cans.js` | Drawn in code for this project |
| The fish in the thought cloud | `plugin/hooks/fish-art.ts` | Generated with Codex image generation, then traced and recoloured |

## Code from elsewhere / 其他來源的程式

| What | Where it is | Source |
| --- | --- | --- |
| The colour picker in the appearance window | `desktop-app/src/vendor/colorful.js`, built by `desktop-app/tools/build-vendor.mjs` | [vanilla-colorful](https://github.com/web-padawan/vanilla-colorful) by Serhii Kulykov, MIT licence (`desktop-app/src/vendor/colorful.LICENSE.txt`) |

外觀設定裡的調色盤用的是 vanilla-colorful（MIT 授權），授權全文在 `desktop-app/src/vendor/colorful.LICENSE.txt`。

## Sounds / 音效

From [Pixabay](https://pixabay.com), under the [Pixabay Content License](https://pixabay.com/service/license-summary/),
then trimmed, levelled and looped with `desktop-app/tools/import_sound.py` for use in this app. They are not
covered by this repository's license and may not be redistributed on their own.

來自 Pixabay，依 Pixabay Content License 使用，並為本程式剪裁、調整音量與循環處理。不適用本專案的授權，也不可單獨拿出來散布。

| What | File | Source |
| --- | --- | --- |
| Typing while working | `desktop-app/src/sounds/typing.wav` | "Keyboard typing fast" by virtualzero on Pixabay |
| Meow, and the little mews cut from it | `desktop-app/src/sounds/meow.wav`, `mew.wav` | "Cat meow 8 fx" by sound_garage on Pixabay |
| Purring when petted | `desktop-app/src/sounds/purr.wav` | "Cat purr" by vinodadora on Pixabay |

### The cockatiel's sounds / 玄鳳的聲音

Made for this app from recordings of a real cockatiel on [Freesound](https://freesound.org), under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), which asks for no credit; they are credited
here anyway. The pitch and loudness of each call were read from the recording and played again as clean tones,
without the room or the background, then made as loud as the cat's sounds they stand in for.

為本程式用 Freesound 上真玄鳳的錄音製作（CC0 1.0，不需要標示來源，這裡仍然列出）：讀出每一聲的音高和強弱，用乾淨的音重新發出聲音，不帶房間回音和背景聲，再調成跟貓的聲音一樣大聲。

| What | File | Freesound recording |
| --- | --- | --- |
| Its call, and the little bits of chatter cut from it | `desktop-app/src/sounds/cockatiel/call.wav` | "cockatiel chirps and flaps" by todorrobot, [714210](https://freesound.org/s/714210/) |
| A faint chirp when picked up | `desktop-app/src/sounds/cockatiel/lift.wav` | "cockatiel chirping" by Tairblenn, [540151](https://freesound.org/s/540151/) |
| Soft chirrups while petted, each note drawn again whole, a little lower and slower | `desktop-app/src/sounds/cockatiel/pet.wav` | "cockatiel chirping" by Tairblenn, [540151](https://freesound.org/s/540151/) |

## Website / 官網

The website in `docs/` was made for this project. Its cat and can pictures are the drawings above, written
out by `desktop-app/tools/build-site-art.mjs`.

官網（`docs/`）為本專案製作，貓和罐罐的圖就是上面那些圖，用 `desktop-app/tools/build-site-art.mjs` 匯出。

| What | Where it is | Source |
| --- | --- | --- |
| The intro video | `docs/media/desktop-cat-intro.mp4` | Made for this project from the desktop cat's own drawings and sounds |
| The video's music, "Bouncy Pocket" | In the intro video | Made with Suno for this project, on a paid plan that allows commercial use |
| The font, jf open 粉圓 | Loaded from Google Fonts, where it is called Huninn | By justfont, under the SIL Open Font License 1.1 |
