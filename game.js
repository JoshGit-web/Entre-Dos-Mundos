
(() => {
  "use strict";

  // ==========================================
  // ENTRE DOS CIELOS
  // MOTOR PRINCIPAL - MUNDO 01
  // ==========================================

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  const W = 480;
  const H = 270;
  const WORLD_WIDTH = 3000;

  ctx.imageSmoothingEnabled = false;

  // ==========================================
  // INTERFAZ
  // ==========================================

  const ui = {
    overlay: document.getElementById("overlay"),
    pause: document.getElementById("pause-overlay"),
    message: document.getElementById("message"),
    counter: document.getElementById("star-counter")
  };

  const startButton = document.getElementById("start-button");
  const pauseButton = document.getElementById("pause-button");
  const resumeButton = document.getElementById("resume-button");
  const restartButton = document.getElementById("restart-button");

  // ==========================================
  // CONTROLES
  // ==========================================

  const keys = {
    left: false,
    right: false,
    jump: false,
    interact: false
  };

  let jumpWasPressed = false;

  // ==========================================
  // ESTADO DEL JUEGO
  // ==========================================

  let running = false;
  let paused = false;
  let cameraX = 0;
  let lastTime = 0;
  let messageTimer = 0;

  const STORAGE_KEY = "entre-dos-cielos-world1";

  let collected = new Set();

  try {
    const saved = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]"
    );

    if (Array.isArray(saved)) {
      collected = new Set(saved);
    }
  } catch (error) {
    collected = new Set();
  }

  // ==========================================
  // PERSONAJE
  // ==========================================

  const player = {
    x: 55,
    y: 170,
    w: 20,
    h: 28,

    vx: 0,
    vy: 0,

    speed: 145,
    jumpForce: 340,

    onGround: false,
    facing: 1,

    frame: 0,
    animationTimer: 0
  };

  // Spritesheet de Toto: cuatro cuadros de 24x32.
  const totoSprite = new Image();

  totoSprite.src = "assets/toto-spritesheet.png";

  // ==========================================
  // FÍSICA
  // ==========================================

  const GRAVITY = 950;
  const MAX_FALL_SPEED = 650;

  // ==========================================
  // PLATAFORMAS DEL MUNDO 01
  // ==========================================

  const platforms = [
    { x: 0, y: 224, w: 510, h: 46 },
    { x: 560, y: 218, w: 210, h: 52 },
    { x: 820, y: 198, w: 160, h: 72 },
    { x: 1040, y: 220, w: 300, h: 50 },
    { x: 1410, y: 205, w: 180, h: 65 },
    { x: 1660, y: 184, w: 170, h: 86 },
    { x: 1900, y: 220, w: 300, h: 50 },
    { x: 2260, y: 202, w: 190, h: 68 },
    { x: 2520, y: 220, w: 480, h: 50 },

    { x: 300, y: 177, w: 105, h: 12 },
    { x: 675, y: 160, w: 90, h: 12 },
    { x: 1160, y: 166, w: 100, h: 12 },
    { x: 1510, y: 145, w: 90, h: 12 },
    { x: 1785, y: 135, w: 100, h: 12 },
    { x: 2350, y: 150, w: 100, h: 12 }
  ];

  // ==========================================
  // COLECCIONABLES
  // ==========================================

  const stars = [
    { id: "star-1", x: 350, y: 145 },
    { id: "star-2", x: 720, y: 128 },
    { id: "star-3", x: 1210, y: 134 },
    { id: "star-4", x: 1555, y: 112 },
    { id: "star-5", x: 2395, y: 117 }
  ];

  // ==========================================
  // SECRETOS Y FRASES
  // ==========================================

  const secrets = [
    {
      id: "secret-1",
      x: 145,
      y: 205,
      text: "A veces, lo extraordinario empieza con un paso pequeño."
    },
    {
      id: "secret-2",
      x: 900,
      y: 178,
      text: "No todos los tesoros brillan. Algunos simplemente te hacen sonreír."
    },
    {
      id: "secret-3",
      x: 1730,
      y: 164,
      text: "Aunque el camino cambie, hay cosas que siguen acompañándonos."
    },
    {
      id: "secret-4",
      x: 2730,
      y: 200,
      text: "Mira con calma. Lo bonito también se esconde en los detalles."
    }
  ];

  // ==========================================
  // UTILIDADES
  // ==========================================

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function intersects(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  function saveProgress() {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([...collected])
    );
  }

  function updateCounter() {
    ui.counter.textContent =
      `☆ ${collected.size} / ${stars.length}`;
  }

  function showMessage(text) {
    ui.message.textContent = text;
    ui.message.classList.remove("hidden");
    messageTimer = 3.8;
  }

  // ==========================================
  // REINICIO
  // ==========================================

  function resetGame() {
    player.x = 55;
    player.y = 170;

    player.vx = 0;
    player.vy = 0;

    player.onGround = false;
    player.frame = 0;

    cameraX = 0;

    keys.left = false;
    keys.right = false;
    keys.jump = false;
    keys.interact = false;

    jumpWasPressed = false;

    collected.clear();
    saveProgress();

    ui.message.classList.add("hidden");

    updateCounter();
  }

  // ==========================================
  // MOVIMIENTO HORIZONTAL
  // ==========================================

  function moveHorizontal(dt) {
    const direction =
      (keys.right ? 1 : 0) -
      (keys.left ? 1 : 0);

    player.vx = direction * player.speed;

    if (direction !== 0) {
      player.facing = direction;
    }

    player.x += player.vx * dt;

    player.x = clamp(
      player.x,
      0,
      WORLD_WIDTH - player.w
    );

    for (const platform of platforms) {
      if (!intersects(player, platform)) continue;

      if (player.vx > 0) {
        player.x = platform.x - player.w;
      }

      if (player.vx < 0) {
        player.x = platform.x + platform.w;
      }
    }
  }

  // ==========================================
  // SALTOS Y COLISIONES VERTICALES
  // ==========================================

  function moveVertical(dt) {
    const jumpPressed = keys.jump && !jumpWasPressed;

    if (jumpPressed && player.onGround) {
      player.vy = -player.jumpForce;
      player.onGround = false;
    }

    jumpWasPressed = keys.jump;

    player.vy += GRAVITY * dt;

    player.vy = Math.min(
      player.vy,
      MAX_FALL_SPEED
    );

    const previousY = player.y;

    player.y += player.vy * dt;

    player.onGround = false;

    for (const platform of platforms) {
      if (!intersects(player, platform)) continue;

      const previousBottom = previousY + player.h;

      if (
        player.vy >= 0 &&
        previousBottom <= platform.y + 3
      ) {
        player.y = platform.y - player.h;
        player.vy = 0;
        player.onGround = true;
      } else if (
        player.vy < 0 &&
        previousY >= platform.y + platform.h - 3
      ) {
        player.y = platform.y + platform.h;
        player.vy = 0;
      }
    }

    // Caída fuera del escenario.
    if (player.y > H + 100) {
      player.x = Math.max(35, player.x - 100);
      player.y = 120;
      player.vy = 0;

      showMessage(
        "Un pequeño tropiezo. Sigue explorando."
      );
    }
  }

  // ==========================================
  // ANIMACIONES
  // ==========================================

  function updateAnimation(dt) {
    if (
      Math.abs(player.vx) > 0 &&
      player.onGround
    ) {
      player.animationTimer += dt;

      if (player.animationTimer > 0.16) {
        player.frame =
          player.frame === 1 ? 2 : 1;

        player.animationTimer = 0;
      }
    } else {
      player.frame = 0;
      player.animationTimer = 0;
    }
  }

  // ==========================================
  // COLECCIONABLES
  // ==========================================

  function updateStars() {
    for (const star of stars) {
      if (collected.has(star.id)) continue;

      const hitbox = {
        x: star.x - 7,
        y: star.y - 7,
        w: 14,
        h: 14
      };

      if (intersects(player, hitbox)) {
        collected.add(star.id);

        saveProgress();
        updateCounter();

        showMessage(
          "Encontraste una estrella. Hay más pequeñas maravillas por descubrir."
        );
      }
    }
  }

  // ==========================================
  // INTERACCIONES
  // ==========================================

  function updateInteractions() {
    if (!keys.interact) return;

    keys.interact = false;

    let nearest = null;
    let nearestDistance = 48;

    for (const secret of secrets) {
      const distance = Math.hypot(
        player.x + player.w / 2 - secret.x,
        player.y + player.h / 2 - secret.y
      );

      if (distance < nearestDistance) {
        nearest = secret;
        nearestDistance = distance;
      }
    }

    if (nearest) {
      showMessage(nearest.text);
    } else {
      showMessage(
        "No hay nada cerca... por ahora."
      );
    }
  }

  // ==========================================
  // CÁMARA
  // ==========================================

  function updateCamera() {
    cameraX = clamp(
      player.x - W * 0.36,
      0,
      WORLD_WIDTH - W
    );
  }

  // ==========================================
  // ACTUALIZACIÓN GENERAL
  // ==========================================

  function update(dt) {
    moveHorizontal(dt);
    moveVertical(dt);

    updateAnimation(dt);
    updateStars();
    updateInteractions();
    updateCamera();

    if (messageTimer > 0) {
      messageTimer -= dt;

      if (messageTimer <= 0) {
        ui.message.classList.add("hidden");
      }
    }
  }

  // ==========================================
  // FONDO
  // ==========================================

  function drawSky() {
    const gradient = ctx.createLinearGradient(
      0, 0, 0, H
    );

    gradient.addColorStop(0, "#101b35");
    gradient.addColorStop(1, "#30445a");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    // Estrellas del cielo.
    for (let i = 0; i < 90; i++) {
      const x =
        ((i * 83 - cameraX * 0.12) % W + W) % W;

      const y = (i * 47) % 150;

      ctx.globalAlpha = 0.35 + (i % 4) * 0.13;

      ctx.fillStyle =
        i % 5 === 0 ? "#d5e5dc" : "#91a8bd";

      ctx.fillRect(
        x,
        y,
        i % 7 === 0 ? 2 : 1,
        i % 7 === 0 ? 2 : 1
      );
    }

    ctx.globalAlpha = 1;

    // Luna.
    ctx.fillStyle = "#d7d9c6";

    ctx.beginPath();
    ctx.arc(390, 52, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#101b35";

    ctx.beginPath();
    ctx.arc(398, 46, 17, 0, Math.PI * 2);
    ctx.fill();

    // Montañas lejanas.
    for (let i = 0; i < 7; i++) {
      const x =
        ((i * 100 - cameraX * 0.25) % 700 + 700) % 700 - 90;

      ctx.fillStyle =
        i % 2 ? "#253b4d" : "#1c3045";

      ctx.beginPath();
      ctx.moveTo(x, 220);
      ctx.lineTo(x + 90, 130 + (i % 3) * 15);
      ctx.lineTo(x + 190, 220);
      ctx.fill();
    }
  }

  // ==========================================
  // ESCENARIO
  // ==========================================

  function drawPlatforms() {
    for (const platform of platforms) {
      ctx.fillStyle = "#263b4a";

      ctx.fillRect(
        platform.x,
        platform.y,
        platform.w,
        platform.h
      );

      ctx.fillStyle = "#789b8e";

      ctx.fillRect(
        platform.x,
        platform.y,
        platform.w,
        4
      );

      ctx.fillStyle = "#405b61";

      for (
        let x = platform.x + 10;
        x < platform.x + platform.w - 5;
        x += 25
      ) {
        ctx.fillRect(
          x,
          platform.y + 12,
          8,
          3
        );
      }
    }
  }

  // ==========================================
  // ELEMENTOS DECORATIVOS
  // ==========================================

  function drawEnvironment() {
    for (
      let x = 80;
      x < WORLD_WIDTH;
      x += 230
    ) {
      ctx.fillStyle = "#182d3c";
      ctx.fillRect(x, 190, 5, 35);

      ctx.fillStyle = "#8eae9c";
      ctx.fillRect(x - 8, 177, 21, 18);

      ctx.fillStyle = "#d4cba0";
      ctx.globalAlpha = 0.65;

      ctx.fillRect(x - 1, 183, 7, 7);

      ctx.globalAlpha = 1;
    }
  }

  // ==========================================
  // SECRETOS VISUALES
  // ==========================================

  function drawSecrets() {
    const time = performance.now();

    for (const secret of secrets) {
      const glow =
        0.35 + Math.sin(time / 300 + secret.x) * 0.2;

      ctx.globalAlpha = glow;
      ctx.fillStyle = "#c3d7c5";

      ctx.fillRect(
        secret.x,
        secret.y,
        3,
        3
      );
    }

    ctx.globalAlpha = 1;
  }

  // ==========================================
  // ESTRELLAS COLECCIONABLES
  // ==========================================

  function drawStars() {
    for (const star of stars) {
      if (collected.has(star.id)) continue;

      const pulse =
        Math.sin(performance.now() / 220 + star.x) * 1.5;

      ctx.fillStyle = "#f2df9b";

      ctx.fillRect(
        star.x - 3,
        star.y - 5 - pulse,
        6,
        10
      );

      ctx.fillRect(
        star.x - 5,
        star.y - 3 - pulse,
        10,
        6
      );

      ctx.fillStyle = "#fff3c9";

      ctx.fillRect(
        star.x - 1,
        star.y - 3 - pulse,
        2,
        6
      );
    }
  }

  // ==========================================
  // DIBUJAR A TOTO
  // ==========================================

  function drawPlayer() {
    const frame = player.frame;

    if (
      totoSprite.complete &&
      totoSprite.naturalWidth > 0
    ) {
      ctx.save();

      if (player.facing === -1) {
        ctx.translate(
          Math.round(player.x + player.w / 2),
          0
        );

        ctx.scale(-1, 1);

        ctx.drawImage(
          totoSprite,
          frame * 24,
          0,
          24,
          32,
          -12,
          Math.round(player.y - 3),
          24,
          32
        );
      } else {
        ctx.drawImage(
          totoSprite,
          frame * 24,
          0,
          24,
          32,
          Math.round(player.x - 2),
          Math.round(player.y - 3),
          24,
          32
        );
      }

      ctx.restore();

    } else {
      // Personaje provisional si el sprite aún no carga.
      ctx.fillStyle = "#8fb7c7";

      ctx.fillRect(
        player.x,
        player.y,
        player.w,
        player.h
      );
    }
  }

  // ==========================================
  // DIBUJAR ESCENARIO COMPLETO
  // ==========================================

  function drawWorld() {
    drawSky();

    ctx.save();

    ctx.translate(-Math.round(cameraX), 0);

    drawEnvironment();
    drawPlatforms();
    drawSecrets();
    drawStars();
    drawPlayer();

    ctx.restore();

    // Nombre del mundo.
    ctx.fillStyle = "#d7e2e7";
    ctx.font = "10px monospace";

    ctx.fillText(
      "01 · EL COMIENZO",
      12,
      18
    );
  }

  // ==========================================
  // BUCLE PRINCIPAL
  // ==========================================

  function gameLoop(timestamp) {
    if (!running) return;

    const dt = Math.min(
      (timestamp - lastTime) / 1000 || 0,
      0.033
    );

    lastTime = timestamp;

    if (!paused) {
      update(dt);
    }

    drawWorld();

    requestAnimationFrame(gameLoop);
  }

  // ==========================================
  // INICIAR JUEGO
  // ==========================================

  function startGame() {
    ui.overlay.classList.add("hidden");
    ui.pause.classList.add("hidden");

    running = true;
    paused = false;

    lastTime = performance.now();

    requestAnimationFrame(gameLoop);
  }

  // ==========================================
  // PAUSA
  // ==========================================

  function setPause(value) {
    paused = value;

    ui.pause.classList.toggle(
      "hidden",
      !paused
    );

    if (paused) {
      keys.left = false;
      keys.right = false;
      keys.jump = false;
      jumpWasPressed = false;
    }
  }

  // ==========================================
  // EVENTOS DE INTERFAZ
  // ==========================================

  startButton.addEventListener(
    "click",
    startGame
  );

  pauseButton.addEventListener(
    "click",
    () => {
      if (running) {
        setPause(!paused);
      }
    }
  );

  resumeButton.addEventListener(
    "click",
    () => setPause(false)
  );

  restartButton.addEventListener(
    "click",
    () => {
      resetGame();
      setPause(false);
    }
  );

  // ==========================================
  // TECLADO
  // ==========================================

  window.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();

    if (
      [
        "arrowleft",
        "arrowright",
        "arrowup",
        " ",
        "a",
        "d",
        "e"
      ].includes(key)
    ) {
      event.preventDefault();
    }

    if (key === "arrowleft" || key === "a") {
      keys.left = true;
    }

    if (key === "arrowright" || key === "d") {
      keys.right = true;
    }

    if (key === "arrowup" || key === " ") {
      keys.jump = true;
    }

    if (key === "e" && !keys.interact) {
      keys.interact = true;
    }

    if (key === "escape" && running) {
      setPause(!paused);
    }
  });

  window.addEventListener("keyup", event => {
    const key = event.key.toLowerCase();

    if (key === "arrowleft" || key === "a") {
      keys.left = false;
    }

    if (key === "arrowright" || key === "d") {
      keys.right = false;
    }

    if (key === "arrowup" || key === " ") {
      keys.jump = false;
    }
  });

  // ==========================================
  // CONTROLES TÁCTILES
  // ==========================================

  document
    .querySelectorAll("[data-control]")
    .forEach(button => {

      const control = button.dataset.control;

      button.addEventListener(
        "pointerdown",
        event => {
          event.preventDefault();

          if (button.setPointerCapture) {
            button.setPointerCapture(event.pointerId);
          }

          if (
            control === "left" ||
            control === "right"
          ) {
            keys[control] = true;
          }

          if (control === "jump") {
            keys.jump = true;
          }

          if (control === "interact") {
            keys.interact = true;
          }
        }
      );

      const release = event => {
        event.preventDefault();

        if (
          control === "left" ||
          control === "right"
        ) {
          keys[control] = false;
        }

        if (control === "jump") {
          keys.jump = false;
        }
      };

      button.addEventListener("pointerup", release);
      button.addEventListener("pointercancel", release);
      button.addEventListener("lostpointercapture", release);
    });

  // ==========================================
  // PREPARACIÓN INICIAL
  // ==========================================

  updateCounter();
  drawWorld();

})();
