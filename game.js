(() => {
  "use strict";

  let W = 960;
  const H = 540;
  let groundY = 366;
  const levelGround = Object.freeze({
    1: 656, 2: 649, 3: 674, 4: 674, 5: 647,
    6: 625, 7: 662, 8: 648, 9: 651
  });
  const DEBUG_GROUND = new URLSearchParams(window.location.search).get("debugGround") === "1";
  const gravity = 1480;
  const jumpForce = 585;
  const PLAYER_H = 124;
  const LEVEL_GOALS = [5, 8, 10, 12, 14, 16, 18, 20, 22];
  const ENEMY_GOALS = [3, 5, 7, 8, 10, 12, 15, 18, 1];
  const COIN_GOALS = [5, 10, 15, 20, 25, 30, 35, 40, 50];
  const LEVEL_NAMES = [
    "THE GREEN VEIL", "RIVERBEND", "SUNFALL GROVE", "THE OLD CANOPY",
    "MISTWOOD PASS", "TANGLE DEEP", "BAMBOO WILDS", "THE LOST BASIN", "EMERALD FRONTIER"
  ];
  const IMAGE_FILES = [
    ...Array.from({ length: 9 }, (_, i) => `assets/baground/${i + 1}.png`),
    "assets/karakter/transparent/frame01.png",
    "assets/karakter/transparent/frame02.png",
    "assets/karakter/transparent/frame03.png",
    "assets/karakter/transparent/frame04.png",
    "assets/karakter/transparent/frame05.png",
    "assets/karakter/transparent/frame06.png"
  ];

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const imageStatus = { ready: false, images: [], sprites: [], spriteBounds: [], failures: [] };
  const screens = {
    menu: document.getElementById("menuScreen"),
    how: document.getElementById("howScreen"),
    pause: document.getElementById("pauseScreen"),
    level: document.getElementById("levelScreen"),
    over: document.getElementById("overScreen"),
    victory: document.getElementById("victoryScreen")
  };
  const hud = document.getElementById("hud");
  const touchControls = document.getElementById("touchControls");
  const keyState = { left: false, right: false, shoot: false };
  let state = "menu";
  let lastTime = 0;
  let elapsed = 0;
  let spawnTimer = 1.4;
  let backgroundOffset = 0;
  let previousObstacleType = "";
  let lastSpawnAt = 0;
  let levelIndex = 0;
  let score = 0;
  let levelScore = 0;
  let totalCleared = 0;
  let levelCleared = 0;
  let lives = 3;
  let hitCount = 0;
  let obstacles = [];
  let particles = [];
  let bullets = [];
  let enemies = [];
  let coins = [];
  let bossProjectiles = [];
  let boss = null;
  let enemiesDefeated = 0;
  let totalEnemiesDefeated = 0;
  let coinsCollected = 0;
  let totalCoinsCollected = 0;
  let coinStreak = 0;
  let enemySpawnTimer = 1.8;
  let coinSpawnTimer = 1.1;
  let fireTimer = 0;
  let screenShake = 0;
  let highScore = readHighScore();
  const player = { x: 326, y: 0, velocityY: 0, grounded: true, invulnerable: 0, animTime: 0, bob: 0 };

  const AudioManager = (() => {
    const tracks = {
      menu: "assets/audio/menu-music.wav",
      jungle: "assets/audio/jungle-music.wav",
      over: "assets/audio/gameover-music.wav",
      victory: "assets/audio/victory-music.wav"
    };
    const sfxFiles = {
      jump: "assets/audio/jump.wav",
      landing: "assets/audio/landing.wav",
      running: "assets/audio/running.wav",
      collision: "assets/audio/collision.wav",
      damage: "assets/audio/damage.wav",
      collect: "assets/audio/collect.wav",
      levelup: "assets/audio/levelup.wav",
      click: "assets/audio/click.wav"
    };
    let storageReady = true;
    function read(key, fallback) {
      try { const value = localStorage.getItem(key); return value === null ? fallback : value; }
      catch (_) { storageReady = false; return fallback; }
    }
    function write(key, value) {
      try { localStorage.setItem(key, String(value)); } catch (_) { storageReady = false; }
    }
    const legacy = read("jw-sound", null);
    let music = read("jw-music", legacy === "off" ? "off" : "on") === "on";
    let sfx = read("jw-sfx", legacy === "off" ? "off" : "on") === "on";
    const storedVolume = read("jw-volume", null);
    let parsedVolume = storedVolume === null ? 45 : Number(storedVolume);
    let volume = Number.isFinite(parsedVolume) ? Math.max(0, Math.min(100, parsedVolume)) : 45;
    const musicEl = new Audio();
    musicEl.preload = "auto";
    musicEl.loop = true;
    let currentTrack = null;
    let gestureActivated = false;
    let sfxVoices = {};
    let lastSfx = {};
    let musicRequestToken = 0;

    Object.values(sfxFiles).forEach((src) => {
      const preload = new Audio(src);
      preload.preload = "auto";
      preload.addEventListener("error", () => reportAudioError(src));
    });

    function reportAudioError(src) {
      console.warn(`Jungle Warrior audio failed to load: ${src}`);
      const warning = document.getElementById("assetWarning");
      const text = document.getElementById("assetWarningText");
      if (warning && text) {
        text.textContent = `Audio asset failed to load: ${src}`;
        warning.hidden = false;
      }
    }
    function applyVolume() {
      const gain = volume / 100;
      musicEl.volume = gain;
      Object.values(sfxVoices).forEach((pool) => pool.forEach((voice) => { voice.volume = gain; }));
    }
    function persist() {
      write("jw-music", music ? "on" : "off");
      write("jw-sfx", sfx ? "on" : "off");
      write("jw-volume", String(volume));
      try { localStorage.setItem("jw-sound", music || sfx ? "on" : "off"); } catch (_) { storageReady = false; }
    }
    function activateGesture() {
      if (gestureActivated) return;
      gestureActivated = true;
      if (state === "menu" || state === "how") changeMusic("menu");
    }
    function changeMusic(name) {
      if (!gestureActivated) return;
      const src = tracks[name];
      if (!src) return;
      const looping = name === "menu" || name === "jungle";
      if (currentTrack === name && !musicEl.paused) {
        musicEl.loop = looping;
        return;
      }
      if (currentTrack === name && musicEl.paused) {
        if (music) resumeMusic();
        return;
      }
      musicRequestToken += 1;
      musicEl.pause();
      musicEl.src = src;
      musicEl.loop = looping;
      currentTrack = name;
      applyVolume();
      if (music) playMusic();
    }
    function playMusic() {
      if (!music || !currentTrack) return;
      const token = musicRequestToken;
      musicEl.play().catch((error) => {
        if (error && (error.name === "AbortError" || error.name === "NotAllowedError")) {
          if (error.name === "NotAllowedError") console.warn("Jungle Warrior music playback is waiting for a user gesture.");
          return;
        }
        if (token === musicRequestToken) console.warn("Jungle Warrior music playback failed.", error);
      });
    }
    function pauseMusic() {
      musicRequestToken += 1;
      musicEl.pause();
    }
    function resumeMusic() {
      if (!music || !gestureActivated || !currentTrack) return;
      musicRequestToken += 1;
      playMusic();
    }
    function stopMusic() {
      musicEl.pause();
      musicEl.currentTime = 0;
      currentTrack = null;
    }
    function playSfx(name, throttleMs = 0) {
      if (!sfx || !gestureActivated || !sfxFiles[name]) return;
      const now = performance.now();
      if (throttleMs && now - (lastSfx[name] || -Infinity) < throttleMs) return;
      lastSfx[name] = now;
      if (!sfxVoices[name]) sfxVoices[name] = [];
      let voice = sfxVoices[name].find((item) => item.ended || item.paused);
      if (!voice) {
        if (sfxVoices[name].length >= 3) voice = sfxVoices[name][0];
        else {
          voice = new Audio(sfxFiles[name]);
          voice.preload = "auto";
          voice.addEventListener("error", () => reportAudioError(sfxFiles[name]));
          sfxVoices[name].push(voice);
        }
      }
      voice.volume = volume / 100;
      try { voice.currentTime = 0; } catch (_) {}
      voice.play().catch((error) => {
        if (!error || (error.name !== "AbortError" && error.name !== "NotAllowedError")) {
          console.warn(`Jungle Warrior SFX "${name}" playback failed.`, error);
        }
      });
    }
    function setMusic(value) {
      music = Boolean(value);
      persist();
      if (!music) pauseMusic();
      else if (gestureActivated && currentTrack) playMusic();
    }
    function setSfx(value) { sfx = Boolean(value); persist(); }
    function setVolume(value) {
      const parsed = Number(value);
      volume = Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : 0;
      applyVolume();
      persist();
    }
    persist();
    return {
      get music() { return music; },
      get sfx() { return sfx; },
      get volume() { return volume; },
      get currentTrack() { return currentTrack; },
      get gestureActivated() { return gestureActivated; },
      get musicElement() { return musicEl; },
      get state() { return state; },
      activateGesture, changeMusic, pauseMusic, resumeMusic, stopMusic, playSfx,
      setMusic, setSfx, setVolume, persist
    };
  })();
  window.JungleAudio = AudioManager;

  function readHighScore() {
    try { return Math.max(0, Number(localStorage.getItem("jw-high-score")) || 0); }
    catch (_) { return 0; }
  }

  function formatScore(value) {
    return String(Math.max(0, Math.floor(value))).padStart(6, "0");
  }

  function loadImages() {
    const jobs = IMAGE_FILES.map((src) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ src, img });
      img.onerror = () => resolve({ src, img: null });
      img.src = src;
    }));
    Promise.all(jobs).then((results) => {
      imageStatus.images = results.map((r) => r.img);
      imageStatus.failures = results.filter((r) => !r.img).map((r) => r.src);
      const failedBackdropCount = results.slice(0, 9).filter((r) => !r.img).length;
      imageStatus.ready = failedBackdropCount < 9;
      prepareSprites();
      const menuImage = document.getElementById("menuCharacter");
      if (imageStatus.sprites[0]) menuImage.src = imageStatus.sprites[0].toDataURL("image/png");
      if (imageStatus.failures.length) {
        document.getElementById("assetWarningText").textContent =
          `Unable to load ${imageStatus.failures.length} supplied image${imageStatus.failures.length === 1 ? "" : "s"}: ${imageStatus.failures.join(", ")}.`;
        document.getElementById("assetWarning").hidden = false;
      }
      if (!imageStatus.ready) {
        document.getElementById("assetWarningText").textContent = "No jungle backgrounds could be loaded. Check the supplied assets folder and reload.";
        document.getElementById("assetWarning").hidden = false;
      }
      recomputeGroundY();
      paint();
    });
  }

  function prepareSprites() {
    imageStatus.sprites = imageStatus.images.slice(9).map((image) => {
      if (!image) return null;
      const keyed = document.createElement("canvas");
      keyed.width = image.naturalWidth;
      keyed.height = image.naturalHeight;
      const keyCtx = keyed.getContext("2d", { willReadFrequently: true });
      keyCtx.drawImage(image, 0, 0);
      let left = keyed.width, top = keyed.height, right = -1, bottom = -1;
      try {
        const pixels = keyCtx.getImageData(0, 0, keyed.width, keyed.height).data;
        for (let y = 0; y < keyed.height; y++) {
          for (let x = 0; x < keyed.width; x++) {
            if (pixels[(y * keyed.width + x) * 4 + 3] > 20) {
              if (x < left) left = x;
              if (x > right) right = x;
              if (y < top) top = y;
              if (y > bottom) bottom = y;
            }
          }
        }
      } catch (_) {}
      imageStatus.spriteBounds.push(right >= left && bottom >= top
        ? { left, top, width: right - left + 1, height: bottom - top + 1 }
        : { left: 0, top: 0, width: keyed.width, height: keyed.height });
      return keyed;
    });
  }

  function currentBackground() {
    return imageStatus.images[levelIndex] || imageStatus.images.find(Boolean) || null;
  }

  function recomputeGroundY() {
    const bg = currentBackground();
    if (!bg) {
      groundY = 366;
      return;
    }
    const scale = Math.max(W / bg.naturalWidth, H / bg.naturalHeight);
    const offsetY = (H - bg.naturalHeight * scale) / 2;
    groundY = levelGround[levelIndex + 1] * scale + offsetY;
  }

  function paint() {
    const bg = currentBackground();
    if (bg) {
      const scale = Math.max(W / bg.naturalWidth, H / bg.naturalHeight);
      const width = bg.naturalWidth * scale;
      const height = bg.naturalHeight * scale;
      ctx.drawImage(bg, (W - width) / 2, (H - height) / 2, width, height);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#0b3329");
      grad.addColorStop(.7, "#327039");
      grad.addColorStop(1, "#935523");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // Independent translucent canopy silhouettes create slow parallax without hiding the supplied artwork.
    ctx.save();
    ctx.globalAlpha = .13;
    const canopyShift = -(backgroundOffset * .17 % 180);
    for (let i = 0; i < 8; i++) {
      const x = ((i * 170 + canopyShift + 1440) % 1150) - 100;
      ctx.fillStyle = i % 2 ? "#08271d" : "#143d22";
      ctx.beginPath();
      ctx.ellipse(x, 58 + (i % 3) * 15, 58, 45, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (state === "playing" || state === "paused" || state === "level" || state === "over" || state === "victory") {
      drawTrailDetails();
      obstacles.forEach(drawObstacle);
      coins.forEach(drawCoin);
      enemies.forEach(drawEnemy);
      bossProjectiles.forEach(drawBossProjectile);
      if (boss && !boss.dead) drawBoss(boss);
      bullets.forEach(drawBullet);
      drawPlayer();
      drawParticles();
    }
    if (DEBUG_GROUND) {
      ctx.save();
      ctx.strokeStyle = "#ff2020";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(W, groundY);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawTrailDetails() {
    const shift = backgroundOffset % 70;
    ctx.save();
    ctx.globalAlpha = .16;
    ctx.fillStyle = "#342313";
    for (let i = 0; i < 20; i++) {
      const x = ((i * 70 - shift + 1400) % 1040) - 30;
      ctx.beginPath();
      ctx.ellipse(x, groundY + 18 + (i % 3) * 13, 9 + (i % 4) * 3, 2 + i % 2, -.12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPlayer() {
    if (player.invulnerable > 0 && Math.floor(elapsed * 17) % 2 === 0) return;
    const frame = Math.floor(player.animTime * 10) % 6;
    const sprite = imageStatus.sprites[frame] || imageStatus.sprites.find(Boolean);
    const jumpOffset = player.y;
    if (sprite) {
      const bounds = imageStatus.spriteBounds[frame] || { left: 0, top: 0, width: sprite.width, height: sprite.height };
      const scale = PLAYER_H / bounds.height;
      const width = bounds.width * scale;
      ctx.drawImage(
        sprite,
        bounds.left, bounds.top, bounds.width, bounds.height,
        player.x - width / 2, groundY - PLAYER_H - jumpOffset, width, PLAYER_H
      );
    } else {
      drawFallbackWarrior(player.x, groundY - jumpOffset);
    }
  }

  function drawFallbackWarrior(x, floor) {
    ctx.save();
    ctx.fillStyle = "#4d572b";
    ctx.fillRect(x - 20, floor - 72, 39, 62);
    ctx.fillStyle = "#e9ab6a";
    ctx.beginPath();
    ctx.arc(x, floor - 91, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#b83c36";
    ctx.fillRect(x - 18, floor - 108, 36, 7);
    ctx.restore();
  }

  function drawObstacle(obstacle) {
    const x = obstacle.x;
    const y = groundY;
    ctx.save();
    ctx.translate(x, y);
    if (obstacle.type === "stump") {
      ctx.fillStyle = "#60391f";
      ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-20, -32); ctx.lineTo(15, -38); ctx.lineTo(28, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#b17a43";
      ctx.beginPath(); ctx.ellipse(-3, -34, 20, 7, -.1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#49301d"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(-3, -34, 8, 3, -.1, 0, Math.PI * 2); ctx.stroke();
    } else if (obstacle.type === "stone") {
      ctx.fillStyle = "#4e5547";
      ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-30, -22); ctx.lineTo(-13, -40); ctx.lineTo(12, -36); ctx.lineTo(34, -13); ctx.lineTo(29, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#8c9279";
      ctx.beginPath(); ctx.moveTo(-13, -36); ctx.lineTo(10, -34); ctx.lineTo(22, -19); ctx.lineTo(-4, -23); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(228,224,196,.35)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-4, -24); ctx.lineTo(-14, -8); ctx.lineTo(2, 0); ctx.stroke();
    } else if (obstacle.type === "thorns") {
      ctx.fillStyle = "#43301c";
      ctx.fillRect(-39, -14, 78, 14);
      ctx.fillStyle = "#63743b";
      for (let i = -34; i <= 30; i += 16) {
        ctx.beginPath(); ctx.moveTo(i, -11); ctx.lineTo(i + 8, -37 - ((i + 36) % 3) * 4); ctx.lineTo(i + 15, -11); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = "#a59154"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-36, -7); ctx.lineTo(35, -7); ctx.stroke();
    } else if (obstacle.type === "boulder") {
      ctx.fillStyle = "#474c3b";
      ctx.beginPath(); ctx.arc(0, -23, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#777b60";
      ctx.beginPath(); ctx.moveTo(-11, -42); ctx.lineTo(7, -45); ctx.lineTo(17, -31); ctx.lineTo(-4, -28); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#34392d"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-13, -16); ctx.lineTo(-3, -29); ctx.lineTo(14, -19); ctx.stroke();
    }
    ctx.restore();
  }

  function drawBullet(bullet) {
    ctx.save();
    ctx.fillStyle = "#f5dda0";
    ctx.fillRect(bullet.x - 8, bullet.y - 2, bullet.width, bullet.height);
    ctx.fillStyle = "#df6d3f";
    ctx.fillRect(bullet.x - 11, bullet.y - 1, 4, 3);
    ctx.restore();
  }

  function drawCoin(coin) {
    if (coin.collected) return;
    ctx.save();
    ctx.translate(coin.x, coin.y);
    const width = 11 * Math.max(.18, Math.abs(Math.cos(coin.spin)));
    ctx.fillStyle = "#b67a2d";
    ctx.beginPath(); ctx.ellipse(0, 0, width + 2, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f2ce65";
    ctx.beginPath(); ctx.ellipse(-1, -1, width, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#fff2a8"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(-1, -1, width * .55, 7, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#fffbd1";
    ctx.fillRect(-width * .35 - 2, -7, 2, 5);
    ctx.restore();
  }

  function drawEnemy(enemy) {
    if (enemy.dead) return;
    ctx.save();
    ctx.translate(enemy.x, enemy.y + Math.sin(enemy.age * 8) * 2);
    if (enemy.hitFlash > 0) ctx.globalAlpha = .55 + .45 * Math.sin(enemy.hitFlash * 40);
    if (enemy.type === "soldier") {
      ctx.fillStyle = "#5a3a28"; ctx.fillRect(-15, -58, 30, 58);
      ctx.fillStyle = "#8c9b65"; ctx.fillRect(-18, -52, 36, 26);
      ctx.fillStyle = "#d3a27a"; ctx.beginPath(); ctx.arc(0, -70, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#34271e"; ctx.fillRect(-14, -83, 28, 8);
      ctx.fillStyle = "#343a31"; ctx.fillRect(8, -48, 31, 5);
    } else if (enemy.type === "robot") {
      ctx.fillStyle = "#71817a"; ctx.fillRect(-24, -66, 48, 66);
      ctx.fillStyle = "#aeb3a1"; ctx.fillRect(-19, -82, 38, 28);
      ctx.fillStyle = "#d45c38"; ctx.fillRect(-12, -72, 24, 6);
      ctx.fillStyle = "#39443d"; ctx.fillRect(-20, -15, 12, 15); ctx.fillRect(8, -15, 12, 15);
    } else if (enemy.type === "monster") {
      ctx.fillStyle = "#4f6f3c"; ctx.beginPath(); ctx.ellipse(0, -38, 31, 38, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#d39a57";
      ctx.beginPath(); ctx.moveTo(-25,-56); ctx.lineTo(-36,-78); ctx.lineTo(-10,-64); ctx.fill();
      ctx.beginPath(); ctx.moveTo(25,-56); ctx.lineTo(36,-78); ctx.lineTo(10,-64); ctx.fill();
      ctx.fillStyle = "#e7cf78"; ctx.fillRect(-15,-49,7,5); ctx.fillRect(8,-49,7,5);
    } else if (enemy.type === "drone") {
      ctx.fillStyle = "#5c6761"; ctx.beginPath(); ctx.roundRect(-28,-30,56,24,6); ctx.fill();
      ctx.fillStyle = "#303a35"; ctx.fillRect(-42,-27,14,4); ctx.fillRect(28,-27,14,4);
      ctx.fillStyle = "#cf4f35"; ctx.beginPath(); ctx.arc(0,-18,6,0,Math.PI*2); ctx.fill();
    } else {
      ctx.fillStyle = "#4b4f43"; ctx.fillRect(-35,-38,70,38);
      ctx.fillStyle = "#7e8567"; ctx.fillRect(-24,-50,42,18);
      ctx.fillStyle = "#9b9c78"; ctx.fillRect(18,-38,25,7);
      ctx.fillStyle = "#242a24"; ctx.beginPath(); ctx.arc(-20,-2,11,0,Math.PI*2); ctx.arc(21,-2,11,0,Math.PI*2); ctx.fill();
    }
    if (enemy.hp < enemy.maxHp) {
      ctx.fillStyle = "rgba(5,12,8,.8)"; ctx.fillRect(-enemy.width/2, -enemy.height - 12, enemy.width, 5);
      ctx.fillStyle = "#d8ad58"; ctx.fillRect(-enemy.width/2, -enemy.height - 12, enemy.width * enemy.hp / enemy.maxHp, 5);
    }
    ctx.restore();
  }

  function drawBoss(boss) {
    ctx.save();
    ctx.translate(boss.x, boss.y + Math.sin(boss.age * 4) * 3);
    ctx.scale(boss.scale, boss.scale);
    ctx.globalAlpha = boss.hitFlash > 0 ? .65 : 1;
    ctx.fillStyle = "#2d382f"; ctx.fillRect(-58,-82,116,82);
    ctx.fillStyle = "#69745f"; ctx.fillRect(-68,-62,136,44);
    ctx.fillStyle = "#a89d72"; ctx.fillRect(-42,-102,84,28);
    ctx.fillStyle = "#d34f35"; ctx.fillRect(-32,-93,64,7);
    ctx.fillStyle = "#252b27"; ctx.beginPath(); ctx.arc(-42,-4,22,0,Math.PI*2); ctx.arc(42,-4,22,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = "#d6a84e"; ctx.fillRect(-8,-108,16,28);
    ctx.fillStyle = boss.attackTimer < .2 ? "#f2c75e" : "#eacb73";
    ctx.fillRect(-18, -70, 36, 6);
    ctx.restore();
    ctx.save();
    const barWidth = Math.min(340, W - 24);
    const barLeft = (W - barWidth) / 2;
    ctx.fillStyle = "rgba(7,16,10,.88)";
    ctx.fillRect(barLeft, 74, barWidth, 18);
    ctx.fillStyle = "#c65d3e";
    ctx.fillRect(barLeft + 4, 78, (barWidth - 8) * Math.max(0, boss.hp / boss.maxHp), 10);
    ctx.fillStyle = "#f0dda5"; ctx.font = "700 9px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("EMERALD CORE // BOSS", W/2, 68);
    ctx.restore();
  }

  function drawBossProjectile(projectile) {
    ctx.save();
    ctx.translate(projectile.x, projectile.y);
    ctx.fillStyle = "#cf5a3c";
    ctx.beginPath(); ctx.arc(0,0,9,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = "#f2c75e";
    ctx.beginPath(); ctx.arc(-2,-2,4,0,Math.PI*2); ctx.fill();
    ctx.restore();
  }

  function drawParticles() {
    for (const particle of particles) {
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ctx.beginPath(); ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function resizeCanvas() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width * ratio));
    const height = Math.max(1, Math.round(rect.height * ratio));
    W = Math.max(240, Math.round(H * rect.width / Math.max(1, rect.height)));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(width / W, 0, 0, height / H, 0, 0);
    recomputeGroundY();
    canvas.dataset.logicalWidth = String(W);
    canvas.dataset.logicalHeight = String(H);
    canvas.dataset.logicalBaseline = String(groundY);
    canvas.dataset.renderedBaseline = String(Math.round(rect.top + height / ratio * groundY / H));
    window.__jungleWarriorLayout = {
      viewport: [rect.width, rect.height],
      sourceGroundY: levelGround[levelIndex + 1],
      logicalBaseline: groundY,
      renderedBaseline: rect.top + rect.height * groundY / H
    };
    syncAudioPanelForViewport();
    if (player.grounded) player.x = Math.max(74, Math.min(W - 74, W * .34));
    paint();
  }

  function setScreen(name) {
    Object.entries(screens).forEach(([key, screen]) => { screen.hidden = key !== name; });
    const gameplay = name === "playing";
    const panel = document.getElementById("audioPanel");
    if (panel) panel.classList.toggle("in-game", gameplay);
    hud.hidden = !gameplay;
    touchControls.hidden = !gameplay || !("ontouchstart" in window || navigator.maxTouchPoints > 0);
    if (gameplay) updateHud();
  }

  function updateHud() {
    document.getElementById("hudLevel").textContent = String(levelIndex + 1).padStart(2, "0");
    document.getElementById("hudLevelName").textContent = LEVEL_NAMES[levelIndex];
    document.getElementById("hudScore").textContent = formatScore(score);
    document.getElementById("hudCoins").textContent = String(totalCoinsCollected);
    document.getElementById("hudEnemies").textContent = String(totalEnemiesDefeated);
    document.getElementById("hudProgressText").textContent =
      `O${levelCleared}/${LEVEL_GOALS[levelIndex]} · E${levelIndex === 8 ? (boss && boss.dead ? 1 : 0) : enemiesDefeated}/${ENEMY_GOALS[levelIndex]} · C${coinsCollected}/${COIN_GOALS[levelIndex]}`;
    document.getElementById("hudMissionLabel").textContent = levelIndex === 8 ? "FINAL MISSION" : "LEVEL MISSIONS";
    const progress = Math.round((
      Math.min(1, levelCleared / LEVEL_GOALS[levelIndex]) +
      Math.min(1, (levelIndex === 8 ? (boss && boss.hp <= 0 ? 1 : 0) : enemiesDefeated) / ENEMY_GOALS[levelIndex]) +
      Math.min(1, coinsCollected / COIN_GOALS[levelIndex])
    ) / 3 * 100);
    document.getElementById("hudProgressBar").style.width = `${progress}%`;
    document.getElementById("hudLives").innerHTML = [0, 1, 2].map((i) => `<span class="${i >= lives ? "lost" : ""}" aria-hidden="true">♥</span>`).join("");
  }

  function syncAudioPanelForViewport() {
    if (window.matchMedia("(max-width: 680px)").matches) {
      const panel = document.getElementById("audioPanel");
      if (!panel) return;
      panel.classList.add("collapsed");
      const collapse = document.getElementById("audioCollapse");
      collapse.textContent = "+";
      collapse.setAttribute("aria-expanded", "false");
      collapse.setAttribute("aria-label", "Expand audio settings");
    }
  }

  function updateSoundButton() {
    const on = AudioManager.music || AudioManager.sfx;
    document.getElementById("soundToggle").setAttribute("aria-pressed", String(on));
    document.getElementById("soundLabel").textContent = on ? "SOUND ON" : "SOUND OFF";
    document.getElementById("musicToggle").setAttribute("aria-pressed", String(AudioManager.music));
    document.getElementById("musicToggle").querySelector("b").textContent = AudioManager.music ? "ON" : "OFF";
    document.getElementById("sfxToggle").setAttribute("aria-pressed", String(AudioManager.sfx));
    document.getElementById("sfxToggle").querySelector("b").textContent = AudioManager.sfx ? "ON" : "OFF";
    document.getElementById("masterVolume").value = String(AudioManager.volume);
    const muted = !on;
    const speaker = document.getElementById("audioSpeaker");
    speaker.setAttribute("aria-pressed", String(muted));
    speaker.setAttribute("aria-label", muted ? "Unmute all audio" : "Mute all audio");
    speaker.title = muted ? "Unmute all audio" : "Mute all audio";
    document.getElementById("audioSpeakerIcon").textContent = muted ? "🔇" : "🔊";
  }

  function resetRun() {
    levelIndex = 0;
    score = 0;
    levelScore = 0;
    totalCleared = 0;
    lives = 3;
    hitCount = 0;
    obstacles = [];
    particles = [];
    bullets = [];
    enemies = [];
    coins = [];
    bossProjectiles = [];
    boss = null;
    enemiesDefeated = 0;
    totalEnemiesDefeated = 0;
    coinsCollected = 0;
    totalCoinsCollected = 0;
    coinStreak = 0;
    enemySpawnTimer = 1.8;
    coinSpawnTimer = 1.1;
    fireTimer = 0;
    previousObstacleType = "";
    lastSpawnAt = 0;
    backgroundOffset = 0;
    levelCleared = 0;
    player.x = Math.max(74, Math.min(W - 74, W * .34));
    player.y = 0;
    player.velocityY = 0;
    player.grounded = true;
    player.invulnerable = 0;
    player.animTime = 0;
    player.bob = 0;
    startLevel();
  }

  function startLevel() {
    levelCleared = 0;
    levelScore = 0;
    hitCount = 0;
    particles = [];
    bullets = [];
    enemies = [];
    coins = [];
    bossProjectiles = [];
    boss = null;
    enemiesDefeated = 0;
    coinsCollected = 0;
    coinStreak = 0;
    enemySpawnTimer = 1.8;
    coinSpawnTimer = 1.1;
    fireTimer = 0;
    spawnTimer = 1.45;
    previousObstacleType = "";
    lastSpawnAt = 0;
    player.x = Math.max(74, Math.min(W - 74, player.x));
    recomputeGroundY();
    player.y = 0;
    player.velocityY = 0;
    player.grounded = true;
    updateHud();
    state = "playing";
    setScreen("playing");
    lastTime = performance.now();
    AudioManager.changeMusic("jungle");
    paint();
  }

  function playGame() {
    if (!imageStatus.ready) {
      document.getElementById("assetWarningText").textContent = "The jungle art has not finished loading. Check the assets and reload to begin.";
      document.getElementById("assetWarning").hidden = false;
      return;
    }
    AudioManager.activateGesture();
    resetRun();
  }

  function pauseGame() {
    if (state !== "playing") return;
    state = "paused";
    document.getElementById("pauseScore").textContent = formatScore(score);
    setScreen("pause");
    paint();
    AudioManager.pauseMusic();
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "playing";
    setScreen("playing");
    lastTime = performance.now();
    AudioManager.resumeMusic();
  }

  function showMenu() {
    state = "menu";
    obstacles = [];
    particles = [];
    bullets = [];
    enemies = [];
    coins = [];
    bossProjectiles = [];
    boss = null;
    setScreen("menu");
    paint();
    AudioManager.activateGesture();
    AudioManager.changeMusic("menu");
  }

  function doJump() {
    if (state !== "playing" || !player.grounded) return;
    player.velocityY = jumpForce;
    player.grounded = false;
    AudioManager.playSfx("jump");
  }

  function spawnObstacle() {
    const choices = ["stump", "stone", "thorns", "boulder"];
    let type = choices[Math.floor(Math.random() * choices.length)];
    if (type === previousObstacleType) type = choices[(choices.indexOf(type) + 1 + Math.floor(Math.random() * 3)) % choices.length];
    previousObstacleType = type;
    const speed = 276 + levelIndex * 19;
    const bounds = {
      stump: { width: 48, height: 39 },
      stone: { width: 65, height: 42 },
      thorns: { width: 78, height: 43 },
      boulder: { width: 50, height: 48 }
    }[type];
    obstacles.push({ type, x: W + 48, speed, width: bounds.width, height: bounds.height, passed: false, hit: false });
    lastSpawnAt = elapsed;
  }

  function spawnEnemy() {
    if (levelIndex === 8) return;
    if (enemiesDefeated >= ENEMY_GOALS[levelIndex]) return;
    const active = enemies.filter((enemy) => enemy.hp > 0).length;
    const maxActive = levelIndex >= 7 ? 4 : levelIndex >= 5 ? 2 : 1;
    if (active >= maxActive) return;
    let pool = ["soldier"];
    if (levelIndex >= 2) pool.push("monster");
    if (levelIndex >= 4) pool.push("robot");
    if (levelIndex >= 6) pool.push("drone", "vehicle");
    const type = pool[Math.floor(Math.random() * pool.length)];
    const strong = type !== "soldier";
    const stats = {
      soldier: { hp: 1, width: 58, height: 84, score: 100 },
      robot: { hp: 2 + (levelIndex >= 7 ? 1 : 0), width: 52, height: 84, score: 250 },
      monster: { hp: levelIndex >= 5 ? 3 : 2, width: 72, height: 82, score: 250 },
      drone: { hp: 2, width: 58, height: 38, score: 250 },
      vehicle: { hp: 3, width: 86, height: 50, score: 250 }
    }[type];
    const speed = (levelIndex >= 5 ? 185 : 155) + levelIndex * 11 + (levelIndex >= 7 ? 28 : 0);
    const drone = type === "drone";
    const y = drone ? groundY - 125 - Math.random() * 55 : groundY;
    enemies.push({
      type, x: W + stats.width + 20, y, baseY: y,
      speed, width: stats.width, height: stats.height, hp: stats.hp, maxHp: stats.hp,
      score: strong ? 250 : 100, dead: false, hitFlash: 0, age: 0
    });
  }

  function spawnCoin() {
    if (coinsCollected >= COIN_GOALS[levelIndex]) return;
    const x = W + 28 + Math.random() * 110;
    const y = Math.max(groundY - 145, 95 + Math.random() * Math.max(60, groundY - 170));
    const remaining = COIN_GOALS[levelIndex] - coinsCollected;
    const count = Math.min(remaining, Math.random() < .22 ? 3 : 1);
    for (let i = 0; i < count; i++) {
      coins.push({ x: x + i * 30, y, radius: 11, spin: Math.random() * Math.PI * 2, collected: false, age: 0 });
    }
  }

  function spawnBoss() {
    if (boss) return;
    const scale = Math.min(1, W / 340);
    const width = 150 * scale;
    const height = 118 * scale;
    boss = {
      x: W - width / 2, y: groundY, width, height, scale,
      hp: 8, maxHp: 8, dead: false, age: 0, attackTimer: 1.2, hitFlash: 0
    };
    AudioManager.playSfx("collision");
  }

  function fireBullet() {
    if (state !== "playing") return;
    const muzzleX = player.x + 33;
    const muzzleY = groundY - player.y - 78;
    bullets.push({ x: muzzleX, y: muzzleY, vx: 720, life: 2, width: 16, height: 5 });
    spawnBurst(muzzleX - 2, muzzleY, "#e7c16e", 3);
    AudioManager.playSfx("click", 40);
  }

  function enemyDefeated(enemy) {
    if (enemy.dead) return;
    enemy.dead = true;
    enemiesDefeated += 1;
    totalEnemiesDefeated += 1;
    score += enemy.score;
    levelScore += enemy.score;
    spawnBurst(enemy.x, enemy.y - enemy.height * .5, enemy.type === "soldier" ? "#b85c43" : "#77a15a", 16);
    AudioManager.playSfx("collision");
    AudioManager.playSfx("damage");
    checkMission();
  }

  function collectCoin(coin) {
    if (coin.collected) return;
    coin.collected = true;
    coinsCollected += 1;
    totalCoinsCollected += 1;
    coinStreak += 1;
    let bonus = 10;
    if (coinStreak % 5 === 0) bonus += 50;
    if (totalCoinsCollected % 10 === 0) bonus += 100;
    score += bonus;
    levelScore += bonus;
    spawnBurst(coin.x, coin.y, "#f3cf66", 7);
    AudioManager.playSfx("collect");
    checkMission();
  }

  function checkMission() {
    if (state !== "playing") return;
    const enemyDone = levelIndex === 8 ? (boss && boss.dead) : enemiesDefeated >= ENEMY_GOALS[levelIndex];
    const coinsDone = coinsCollected >= COIN_GOALS[levelIndex];
    const obstaclesDone = levelCleared >= LEVEL_GOALS[levelIndex];
    if (enemyDone && coinsDone && obstaclesDone) completeLevel();
  }

  function hitPlayer(obstacle) {
    if (player.invulnerable > 0 || obstacle.hit) return;
    obstacle.hit = true;
    lives -= 1;
    hitCount += 1;
    player.invulnerable = 1.5;
    screenShake = .22;
    spawnBurst(player.x, groundY - 49, "#e5aa60", 12);
    AudioManager.playSfx("collision");
    AudioManager.playSfx("damage");
    updateHud();
    if (lives <= 0) endRun();
  }

  function hitHostile(source) {
    if (player.invulnerable > 0 || (source && source.hit)) return;
    if (source) source.hit = true;
    lives -= 1;
    hitCount += 1;
    player.invulnerable = 1.5;
    screenShake = .22;
    spawnBurst(player.x, groundY - 49, "#e5aa60", 12);
    AudioManager.playSfx("collision");
    AudioManager.playSfx("damage");
    updateHud();
    if (lives <= 0) endRun();
  }

  function passObstacle(obstacle) {
    if (state !== "playing" || obstacle.passed || obstacle.hit) return;
    obstacle.passed = true;
    levelCleared += 1;
    totalCleared += 1;
    score += 100;
    levelScore += 100;
    AudioManager.playSfx("collect");
    updateHud();
    checkMission();
  }

  function completeLevel() {
    if (state !== "playing") return;
    if (levelIndex === LEVEL_GOALS.length - 1) {
      state = "victory";
      score += 500 + (hitCount === 0 ? 300 : 0);
      updateHighScore();
      document.getElementById("victoryTitle").textContent = "YOU WIN";
      document.getElementById("victoryScore").textContent = formatScore(score);
      setScreen("victory");
      paint();
      AudioManager.changeMusic("victory");
      return;
    }
    state = "level";
    const noHitBonus = hitCount === 0 ? 300 : 0;
    const bonus = 500 + noHitBonus;
    score += bonus;
    levelScore += bonus;
    updateHighScore();
    document.getElementById("completeLevel").textContent = String(levelIndex + 1).padStart(2, "0");
    document.getElementById("completeName").textContent = LEVEL_NAMES[levelIndex];
    document.getElementById("levelScore").textContent = formatScore(levelScore);
    document.getElementById("levelBonus").textContent = `+${bonus}`;
    document.getElementById("levelLives").textContent = lives ? `${"♥ ".repeat(lives).trim()}` : "—";
    setScreen("level");
    paint();
    AudioManager.playSfx("levelup");
  }

  function nextLevel() {
    if (levelIndex >= LEVEL_GOALS.length - 1) {
      state = "victory";
      document.getElementById("victoryScore").textContent = formatScore(score);
      updateHighScore();
      setScreen("victory");
      paint();
      AudioManager.changeMusic("victory");
      return;
    }
    levelIndex += 1;
    backgroundOffset = 0;
    recomputeGroundY();
    startLevel();
  }

  function endRun() {
    state = "over";
    updateHighScore();
    document.getElementById("overLevel").textContent = String(levelIndex + 1).padStart(2, "0");
    document.getElementById("overScore").textContent = formatScore(score);
    document.getElementById("highScore").textContent = formatScore(highScore);
    document.getElementById("overCleared").textContent = String(totalCleared);
    setScreen("over");
    paint();
    AudioManager.changeMusic("over");
  }

  function updateHighScore() {
    if (score > highScore) highScore = score;
    try { localStorage.setItem("jw-high-score", String(highScore)); } catch (_) { /* Storage may be disabled. */ }
  }

  function spawnBurst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 25 + Math.random() * 135;
      particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 35,
        size: 1.4 + Math.random() * 2.2, life: .35 + Math.random() * .3, maxLife: .65, color
      });
    }
  }

  function update(dt) {
    elapsed += dt;
    const moveSpeed = 250;
    if (keyState.left) player.x -= moveSpeed * dt;
    if (keyState.right) player.x += moveSpeed * dt;
    fireTimer -= dt;
    if (keyState.shoot && fireTimer <= 0) {
      fireBullet();
      fireTimer = .30;
    }
    player.x = Math.max(74, Math.min(W - 74, player.x));
    player.animTime += dt;
    player.invulnerable = Math.max(0, player.invulnerable - dt);
    backgroundOffset += (276 + levelIndex * 19) * dt;
    player.bob += dt * 7;

    if (!player.grounded) {
      player.velocityY -= gravity * dt;
      player.y += player.velocityY * dt;
      if (player.y <= 0) {
        player.y = 0;
        player.velocityY = 0;
        player.grounded = true;
        AudioManager.playSfx("landing");
      }
    }
    if (player.grounded && state === "playing") {
      AudioManager.playSfx("running", 420);
    }

    spawnTimer -= dt;
    const maxSpawnRate = Math.max(1.75, 2.45 - levelIndex * .065);
    const activePending = obstacles.filter((obstacle) => !obstacle.passed).length;
    const remainingNotPassed = LEVEL_GOALS[levelIndex] - levelCleared - activePending;
    if (spawnTimer <= 0 && remainingNotPassed > 0) {
      spawnObstacle();
      spawnTimer = maxSpawnRate + Math.random() * .48;
      // Separate consecutive hazards so their silhouettes never overlap into a single unfair cluster.
      if (elapsed - lastSpawnAt < 1.3) spawnTimer = Math.max(spawnTimer, 1.7);
    }

    enemySpawnTimer -= dt;
    coinSpawnTimer -= dt;
    if (enemySpawnTimer <= 0) {
      if (levelIndex === 8) spawnBoss();
      else spawnEnemy();
      enemySpawnTimer = Math.max(.95, 2.25 - levelIndex * .11) + Math.random() * .7;
    }
    if (coinSpawnTimer <= 0) {
      spawnCoin();
      coinSpawnTimer = 1.15 + Math.random() * 1.05;
    }

    const playerBox = {
      left: player.x - 23, right: player.x + 23,
      top: groundY - player.y - PLAYER_H, bottom: groundY - player.y
    };
    for (const obstacle of obstacles) {
      obstacle.x -= obstacle.speed * dt;
      const left = obstacle.x - obstacle.width / 2 + 5;
      const right = obstacle.x + obstacle.width / 2 - 5;
      const top = groundY - obstacle.height + 3;
      const bottom = groundY - 1;
      const overlapX = playerBox.right > left && playerBox.left < right;
      const overlapY = playerBox.bottom > top && playerBox.top < bottom;
      if (!obstacle.passed && !obstacle.hit && overlapX && overlapY) hitPlayer(obstacle);
      if (!obstacle.passed && !obstacle.hit && obstacle.x + obstacle.width / 2 < playerBox.left) {
        passObstacle(obstacle);
        if (state !== "playing") break;
      }
    }
    obstacles = obstacles.filter((obstacle) => obstacle.x + obstacle.width / 2 >= 0);

    for (const bullet of bullets) {
      bullet.x += bullet.vx * dt;
      bullet.life -= dt;
      for (const enemy of enemies) {
        if (enemy.dead || bullet.life <= 0) continue;
        const top = enemy.y - enemy.height;
        const overlap =
          bullet.x + bullet.width / 2 > enemy.x - enemy.width / 2 &&
          bullet.x - bullet.width / 2 < enemy.x + enemy.width / 2 &&
          bullet.y + bullet.height / 2 > top &&
          bullet.y - bullet.height / 2 < enemy.y;
        if (overlap) {
          bullet.life = 0;
          enemy.hp -= 1;
          enemy.hitFlash = .12;
          spawnBurst(bullet.x, bullet.y, "#d9c477", 5);
          AudioManager.playSfx("collision");
          if (enemy.hp <= 0) enemyDefeated(enemy);
        }
      }
      if (boss && !boss.dead && bullet.life > 0) {
        const overlap =
          bullet.x + bullet.width / 2 > boss.x - boss.width / 2 &&
          bullet.x - bullet.width / 2 < boss.x + boss.width / 2 &&
          bullet.y + bullet.height / 2 > boss.y - boss.height &&
          bullet.y - bullet.height / 2 < boss.y;
        if (overlap) {
          bullet.life = 0;
          boss.hp -= 1;
          boss.hitFlash = .12;
          spawnBurst(bullet.x, bullet.y, "#e1c566", 8);
          if (boss.hp <= 0 && !boss.dead) {
            boss.dead = true;
            enemiesDefeated = 1;
            totalEnemiesDefeated += 1;
            score += 500;
            levelScore += 500;
            spawnBurst(boss.x, boss.y - 55, "#d49a43", 36);
            bossProjectiles = [];
            AudioManager.playSfx("levelup");
            checkMission();
          }
        }
      }
    }
    bullets = bullets.filter((bullet) => bullet.life > 0 && bullet.x < W + 30);

    for (const enemy of enemies) {
      enemy.age += dt;
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      enemy.x -= enemy.speed * dt;
      if (enemy.type === "drone") enemy.y = enemy.baseY + Math.sin(enemy.age * 3.2) * 8;
      if (!enemy.dead && enemy.hit === undefined) {
        const enemyTop = enemy.y - enemy.height;
        const overlapX = playerBox.right > enemy.x - enemy.width / 2 && playerBox.left < enemy.x + enemy.width / 2;
        const overlapY = playerBox.bottom > enemyTop && playerBox.top < enemy.y;
        if (overlapX && overlapY) hitHostile(enemy);
      }
    }
    enemies = enemies.filter((enemy) => !enemy.dead && enemy.x + enemy.width / 2 >= -20);

    for (const coin of coins) {
      coin.age += dt;
      coin.x -= (188 + levelIndex * 10) * dt;
      coin.spin += dt * 7;
      const overlap =
        playerBox.right > coin.x - 13 &&
        playerBox.left < coin.x + 13 &&
        playerBox.bottom > coin.y - 13 &&
        playerBox.top < coin.y + 13;
      if (!coin.collected && overlap) collectCoin(coin);
      if (!coin.collected && coin.x < -20) {
        coin.collected = true;
        coinStreak = 0;
      }
    }
    coins = coins.filter((coin) => coin.x > -25 && !coin.collected);

    if (boss && !boss.dead) {
      boss.age += dt;
      boss.hitFlash = Math.max(0, boss.hitFlash - dt);
      boss.x = Math.min(
        W - boss.width / 2,
        Math.max(boss.width / 2, W - boss.width / 2 + Math.sin(boss.age * 1.1) * 18)
      );
      const bossOverlapX = playerBox.right > boss.x - boss.width / 2 && playerBox.left < boss.x + boss.width / 2;
      const bossOverlapY = playerBox.bottom > boss.y - boss.height && playerBox.top < boss.y;
      if (bossOverlapX && bossOverlapY) hitHostile({ hit: false });
      boss.attackTimer -= dt;
      if (boss.attackTimer <= 0) {
        const count = levelIndex === 8 ? 3 : 1;
        for (let i = 0; i < count; i++) {
          const targetAngle = Math.atan2(
            (groundY - player.y - 55) - (boss.y - 65),
            player.x - boss.x
          ) + (i - (count - 1) / 2) * .16;
          bossProjectiles.push({
            x: boss.x - 55 * boss.scale, y: boss.y - 68 * boss.scale,
            vx: Math.cos(targetAngle) * 260,
            vy: Math.sin(targetAngle) * 260,
            hit: false
          });
        }
        boss.attackTimer = 1.05 + Math.random() * .45;
      }
    }
    for (const projectile of bossProjectiles) {
      projectile.x += projectile.vx * dt;
      projectile.y += projectile.vy * dt;
      const overlap =
        projectile.x > playerBox.left && projectile.x < playerBox.right &&
        projectile.y > playerBox.top && projectile.y < playerBox.bottom;
      if (!projectile.hit && overlap) hitHostile(projectile);
    }
    bossProjectiles = bossProjectiles.filter((projectile) =>
      !projectile.hit && projectile.x > -30 && projectile.x < W + 30 &&
      projectile.y > -30 && projectile.y < H + 30
    );

    for (const p of particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
    }
    particles = particles.filter((p) => p.life > 0);
    screenShake = Math.max(0, screenShake - dt);
  }

  function frame(now) {
    const dt = Math.min(.035, (now - (lastTime || now)) / 1000);
    lastTime = now;
    if (state === "playing") {
      update(dt);
      updateHud();
    } else if (state === "level") {
      for (const obstacle of obstacles) obstacle.x -= obstacle.speed * dt;
      obstacles = obstacles.filter((obstacle) => obstacle.x + obstacle.width / 2 >= 0);
    }
    ctx.save();
    if (screenShake > 0 && state === "playing") {
      const shake = screenShake * 12;
      ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
    }
    paint();
    ctx.restore();
    requestAnimationFrame(frame);
  }

  function toggleSound() {
    const on = AudioManager.music || AudioManager.sfx;
    AudioManager.setMusic(!on);
    AudioManager.setSfx(!on);
    if (on) AudioManager.pauseMusic();
    updateSoundButton();
  }

  function keyDown(event) {
    AudioManager.activateGesture();
    const key = event.key.toLowerCase();
    if (["arrowleft", "arrowright", "arrowup", " "].includes(key)) event.preventDefault();
    if (key === "arrowleft" || key === "a") keyState.left = true;
    if (key === "arrowright" || key === "d") keyState.right = true;
    if (key === "f") keyState.shoot = true;
    if ((key === "arrowup" || key === "w" || key === " ") && !event.repeat) doJump();
    if ((key === "p" || key === "escape") && !event.repeat) {
      if (state === "playing") pauseGame();
      else if (state === "paused") resumeGame();
    }
    if (key === "enter" && state === "menu") playGame();
  }

  function keyUp(event) {
    const key = event.key.toLowerCase();
    if (key === "arrowleft" || key === "a") keyState.left = false;
    if (key === "arrowright" || key === "d") keyState.right = false;
    if (key === "f") keyState.shoot = false;
  }

  document.addEventListener("keydown", keyDown);
  document.addEventListener("keyup", keyUp);
  document.addEventListener("pointerdown", () => {
    AudioManager.activateGesture();
  }, { passive: true });
  document.addEventListener("click", (event) => {
    if (event.target.closest("button")) AudioManager.playSfx("click", 80);
  });
  window.addEventListener("blur", () => { keyState.left = false; keyState.right = false; keyState.shoot = false; if (state === "playing") pauseGame(); });
  window.addEventListener("resize", resizeCanvas);
  document.addEventListener("visibilitychange", () => { if (document.hidden && state === "playing") pauseGame(); });

  document.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", () => {
      const action = button.dataset.action;
      if (action === "play") playGame();
      if (action === "how") { setScreen("how"); state = "how"; }
      if (action === "menu") showMenu();
      if (action === "resume") resumeGame();
      if (action === "next") nextLevel();
    });
  });
  document.getElementById("pauseButton").addEventListener("click", pauseGame);
  document.getElementById("soundToggle").addEventListener("click", toggleSound);
  document.getElementById("musicToggle").addEventListener("click", () => {
    AudioManager.activateGesture();
    AudioManager.setMusic(!AudioManager.music);
    updateSoundButton();
  });
  document.getElementById("sfxToggle").addEventListener("click", () => {
    AudioManager.activateGesture();
    AudioManager.setSfx(!AudioManager.sfx);
    updateSoundButton();
  });
  document.getElementById("masterVolume").addEventListener("input", (event) => {
    AudioManager.activateGesture();
    AudioManager.setVolume(event.target.value);
    updateSoundButton();
  });
  document.getElementById("audioSpeaker").addEventListener("click", () => {
    AudioManager.activateGesture();
    const anyOn = AudioManager.music || AudioManager.sfx;
    AudioManager.setMusic(!anyOn);
    AudioManager.setSfx(!anyOn);
    updateSoundButton();
  });
  document.getElementById("audioCollapse").addEventListener("click", (event) => {
    const panel = document.getElementById("audioPanel");
    const collapsed = panel.classList.toggle("collapsed");
    event.currentTarget.textContent = collapsed ? "+" : "−";
    event.currentTarget.setAttribute("aria-expanded", String(!collapsed));
    event.currentTarget.setAttribute("aria-label", collapsed ? "Expand audio settings" : "Collapse audio settings");
  });

  document.querySelectorAll("[data-hold]").forEach((button) => {
    const action = button.dataset.hold;
    const down = (event) => {
      event.preventDefault();
      if (button.setPointerCapture && event.pointerId !== undefined) button.setPointerCapture(event.pointerId);
      if (action === "jump") doJump();
      else keyState[action] = true;
    };
    const up = () => { if (action !== "jump") keyState[action] = false; };
    button.addEventListener("pointerdown", down);
    button.addEventListener("pointerup", up);
    button.addEventListener("pointercancel", up);
    button.addEventListener("lostpointercapture", up);
  });
  document.addEventListener("pointerup", () => { keyState.left = false; keyState.right = false; keyState.shoot = false; });
  updateSoundButton();
  setScreen("menu");
  loadImages();
  resizeCanvas();
  requestAnimationFrame((now) => { lastTime = now; frame(now); });
})();
