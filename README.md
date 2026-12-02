# Jungle Warrior

A dependency-free, locally playable 2D jungle survival game built with HTML5 Canvas, CSS, and vanilla JavaScript.

## Run

Open `index.html` in a modern desktop or mobile browser. Keep the `assets` folder beside it; the game loads the nine supplied trail backgrounds and six processed transparent character frames. No server, install, or network connection is required. If a browser blocks local assets, run a small local static server from this folder instead:

```powershell
python -m http.server 4173
```

Then open `http://localhost:4173`.

## Controls

- **Jump:** `W`, `↑`, or `Space`
- **Move along the trail:** `A` / `←` and `D` / `→`
- **Shoot:** hold `F` for auto-fire
- **Pause / resume:** `P` or `Esc`
- **Touch screens:** use the left, right, shoot, and jump controls shown during a run
- **Audio:** use the compact panel at the upper-right for independent music, sound-effect, and master-volume controls. Controls persist in browser local storage.

Jump over fallen timber, stones, thorn roots, and boulders, and hold `F` to fire rightward. Soldiers, jungle robots, monsters, drones, and enemy vehicles guard the trails. Defeating ordinary enemies awards 100 points; strong enemies award 250. Collect spinning gold coins for 10 points, plus 50 for every fifth consecutive coin and an additional 100 for every tenth coin collected during the run. Each trail requires its enemy, coin, and obstacle mission targets before it can be passed.

Levels 5–8 introduce stronger enemies, faster movement, drones, and larger groups. Level 9 features an 8-hit Emerald Core boss, animated attacks, and hostile projectiles. The boss awards 500 points once defeated. The final trail requires its boss, 50 coins, and 22 obstacle clears before the YOU WIN screen. You begin each expedition with three lives; obstacle, enemy, boss-body, and hostile-projectile hits grant 1.5 seconds of invulnerability. Firing and collecting coins never damage the warrior. Best score is saved in this browser's local storage.

## Notes

The six original character PNGs remain unchanged in `assets/karakter`. Six RGBA copies with transparent backgrounds are included in `assets/karakter/transparent/` and generated from those originals by removing only the connected near-neutral RGB 221 background around the frame borders. Internal gray costume and weapon detail is retained. All nine backgrounds are used in order, one for each trail. Audio is entirely original and local: a generated PCM WAV soundtrack and short effects live in `assets/audio`. No external or copyrighted audio is used. Progress, the high score, and independent audio preferences are local to the current browser.

## Audio

Browser autoplay rules require a user gesture before music begins. The first title/menu gesture starts the menu music; PLAY switches to the jungle track, pause/resume preserves it, and level transitions keep the jungle track continuous. Game Over and victory switch to their own one-shot cues. Music and SFX use separate persistent preferences (`jw-music`, `jw-sfx`) and master volume (`jw-volume`, 0–100). The legacy `jw-sound` preference is used only as a safe migration default when the new keys do not exist.

The upper-right audio panel stays below the desktop HUD and is automatically collapsed on narrow/mobile viewports so it remains clear of the title and gameplay HUD. Zero volume persists exactly and the all-audio speaker control displays distinct speaker/mute symbols with updated accessible labels.
On narrow portrait gameplay, the collapsed rail is positioned below the 50px HUD zone and may be expanded without covering the lives or pause controls.

Local WAV files:

- `assets/audio/menu-music.wav`
- `assets/audio/jungle-music.wav`
- `assets/audio/gameover-music.wav`
- `assets/audio/victory-music.wav`
- `assets/audio/jump.wav`
- `assets/audio/landing.wav`
- `assets/audio/running.wav`
- `assets/audio/collision.wav`
- `assets/audio/damage.wav`
- `assets/audio/collect.wav`
- `assets/audio/levelup.wav`
- `assets/audio/click.wav`

The game frame fills the entire browser viewport with uniform canvas scaling and no outer page framing or scrollbars. Portrait layouts keep the gameplay usable edge-to-edge instead of applying a portrait-only canvas aspect ratio. Touch controls are available on touch devices.

Each trail uses a measured source-image row at the upper edge of its brown dirt road: 656, 649, 674, 674, 647, 625, 662, 648, and 651 for trails 1–9. The logical floor applies the same cover scale and vertical crop offset used to draw the 1672×941 backdrop, and is recomputed after level or viewport changes. Character frames are cropped to their visible alpha bounds and share a fixed visual baseline at that floor, including when jumping and landing. Add `?debugGround=1` to the page URL to temporarily draw the red floor guide; it is off by default. Passed obstacles remain visibly intact and scroll offscreen without scoring again; each safe pass awards +100 once.

## Package

`jungle-warrior-update.zip` contains the updated HTML, CSS, JavaScript, README, and local `assets` folder. Extract the archive and open `index.html`, or run a local static server as described above.

## GitHub Pages

This dependency-free HTML/CSS/Canvas game is deployed from the `main` branch by `.github/workflows/deploy.yml`. The workflow assembles the site files and local assets, then publishes them through GitHub Pages. In the repository, open **Settings → Pages** and select **GitHub Actions** as the build and deployment source if it is not already selected.

Live site: <https://dzakiypraesa28.github.io/jungle_warrior/>

To publish changes, push them to `main`; the deployment workflow runs automatically. You can also start it manually from the repository's **Actions** tab.
