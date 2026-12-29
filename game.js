(() => {
  "use strict";

  // Fixed logical resolution (16:9)
  const LOGICAL_WIDTH = 1280;
  const LOGICAL_HEIGHT = 720;
  const MAX_DELTA_TIME = 0.05; // Clamp dt to 50ms to prevent simulation spikes

  /**
   * High-level game states.
   */
  const GameState = Object.freeze({
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    GAME_OVER: "GAME_OVER",
  });

  /**
   * General-purpose utility functions.
   */
  const Utils = Object.freeze({
    clamp(value, min, max) {
      return Math.max(min, Math.min(max, value));
    },

    lerp(start, end, t) {
      return start + (end - start) * t;
    },

    randomRange(min, max) {
      return min + Math.random() * (max - min);
    },

    randomInt(min, max) {
      return Math.floor(Math.random() * (max - min + 1)) + min;
    },

    distance(x1, y1, x2, y2) {
      return Math.hypot(x2 - x1, y2 - y1);
    },

    rectsOverlap(a, b) {
      return (
        a.x < b.x + b.w &&
        a.x + a.w > b.x &&
        a.y < b.y + b.h &&
        a.y + a.h > b.y
      );
    },

    moveToward(current, target, maxDelta) {
      if (Math.abs(target - current) <= maxDelta) return target;
      return current + Math.sign(target - current) * maxDelta;
    },

    formatTime(seconds) {
      const total = Math.max(0, Math.floor(seconds));
      const mins = Math.floor(total / 60);
      const secs = total % 60;
      return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    },
  });

  /**
   * Handles canvas sizing, DPR scaling, clearing, and draw calls.
   */
  class RenderManager {
    constructor(canvas, logicalWidth, logicalHeight) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.logicalWidth = logicalWidth;
      this.logicalHeight = logicalHeight;
      this.scale = 1;
    }

    init() {
      this.resize();
      window.addEventListener("resize", this.resize);
    }

    resize = () => {
      const windowWidth = window.innerWidth;
      const windowHeight = window.innerHeight;
      const targetAspect = this.logicalWidth / this.logicalHeight;
      const windowAspect = windowWidth / windowHeight;

      let displayWidth;
      let displayHeight;

      if (windowAspect > targetAspect) {
        displayHeight = windowHeight;
        displayWidth = displayHeight * targetAspect;
      } else {
        displayWidth = windowWidth;
        displayHeight = displayWidth / targetAspect;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      // CSS display size (letterboxed to fit viewport)
      this.canvas.style.width = `${Math.floor(displayWidth)}px`;
      this.canvas.style.height = `${Math.floor(displayHeight)}px`;

      // Backing store resolution (fixed logical resolution scaled by DPR)
      this.canvas.width = Math.floor(this.logicalWidth * dpr);
      this.canvas.height = Math.floor(this.logicalHeight * dpr);

      // Normalize drawing coordinates to logicalWidth x logicalHeight
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.scale = displayWidth / this.logicalWidth;
    };

    clear(color = "#161a24") {
      this.ctx.fillStyle = color;
      this.ctx.fillRect(0, 0, this.logicalWidth, this.logicalHeight);
    }

    drawText(text, x, y, options = {}) {
      const {
        color = "#e6e9ef",
        font = "600 24px system-ui, sans-serif",
        align = "center",
        baseline = "middle",
      } = options;

      this.ctx.fillStyle = color;
      this.ctx.font = font;
      this.ctx.textAlign = align;
      this.ctx.textBaseline = baseline;
      this.ctx.fillText(text, x, y);
    }

    drawOverlay(color = "rgba(11, 13, 18, 0.65)") {
      this.ctx.fillStyle = color;
      this.ctx.fillRect(0, 0, this.logicalWidth, this.logicalHeight);
    }

    render(game) {
      this.clear();
      game.scenes.render(this, game);

      // Subtle logical viewport border
      this.ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
      this.ctx.lineWidth = 2;
      this.ctx.strokeRect(1, 1, this.logicalWidth - 2, this.logicalHeight - 2);
    }

    destroy() {
      window.removeEventListener("resize", this.resize);
    }
  }

  /**
   * Manages keyboard input with held and single-frame edge detection.
   */
  class InputManager {
    constructor() {
      this.keys = new Set();
      this.justPressed = new Set();
      this.pointer = { x: 0, y: 0, down: false };
    }

    init() {
      window.addEventListener("keydown", this.onKeyDown);
      window.addEventListener("keyup", this.onKeyUp);
      window.addEventListener("blur", this.clearAll);
    }

    onKeyDown = (event) => {
      const code = event.code;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
        event.preventDefault();
      }
      if (!this.keys.has(code)) {
        this.justPressed.add(code);
      }
      this.keys.add(code);
    };

    onKeyUp = (event) => {
      this.keys.delete(event.code);
    };

    clearAll = () => {
      this.keys.clear();
      this.justPressed.clear();
    };

    isDown(code) {
      return this.keys.has(code);
    }

    wasPressed(code) {
      return this.justPressed.has(code);
    }

    update() {
      // Clear single-frame edge triggers at the end of each update
      this.justPressed.clear();
    }

    destroy() {
      window.removeEventListener("keydown", this.onKeyDown);
      window.removeEventListener("keyup", this.onKeyUp);
      window.removeEventListener("blur", this.clearAll);
    }
  }

  /**
   * Placeholder manager for sound effects and background music.
   */
  class AudioManager {
    constructor() {
      this.context = null;
      this.volume = 1;
      this.muted = false;
    }

    init() {
      // TODO: Initialize Web Audio API AudioContext on first user gesture
    }

    playSound(/* name, options */) {
      // TODO: Play a loaded sound effect
    }

    playMusic(/* name, options */) {
      // TODO: Play looping background music
    }

    stopMusic() {
      // TODO: Stop current background music
    }

    setVolume(value) {
      this.volume = Utils.clamp(value, 0, 1);
    }
  }

  /**
   * Placeholder manager for loading and caching images, audio, and data.
   */
  class AssetManager {
    constructor() {
      this.images = new Map();
      this.audio = new Map();
      this.data = new Map();
    }

    async loadImage(/* key, src */) {
      // TODO: Load an HTMLImageElement and store it in this.images
    }

    async loadAudio(/* key, src */) {
      // TODO: Load/decode audio data and store it in this.audio
    }

    async loadAll(/* manifest */) {
      // TODO: Batch-load assets from a manifest object
    }

    get(key) {
      return this.images.get(key) ?? this.audio.get(key) ?? this.data.get(key) ?? null;
    }
  }

  /**
   * Base class for scenes (e.g., Menu, Playing, Game Over).
   */
  class Scene {
    enter(/* game, params */) {}
    exit(/* game */) {}
    pause(/* game */) {}
    resume(/* game */) {}
    update(/* dt, game */) {}
    render(/* renderer, game */) {}
  }

  /**
   * Manages scene registration, switching, and lifecycle forwarding.
   */
  class SceneManager {
    constructor() {
      this.scenes = new Map();
      this.currentName = null;
      this.currentScene = null;
    }

    register(name, scene) {
      this.scenes.set(name, scene);
    }

    switchTo(name, game, params = {}) {
      const nextScene = this.scenes.get(name);
      if (!nextScene) {
        console.warn(`SceneManager: scene "${name}" is not registered.`);
        return;
      }

      if (this.currentScene) {
        this.currentScene.exit(game);
      }

      this.currentName = name;
      this.currentScene = nextScene;
      this.currentScene.enter(game, params);
    }

    restartCurrent(game, params = {}) {
      if (!this.currentName) return;
      this.switchTo(this.currentName, game, params);
    }

    update(dt, game) {
      if (this.currentScene) {
        this.currentScene.update(dt, game);
      }
    }

    render(renderer, game) {
      if (this.currentScene) {
        this.currentScene.render(renderer, game);
      }
    }
  }

  /**
   * Built-in Menu scene.
   */
  class MenuScene extends Scene {
    update(dt, game) {
      if (game.input.wasPressed("Enter") || game.input.wasPressed("Space")) {
        game.startGame();
      }
    }

    render(renderer) {
      const cx = renderer.logicalWidth / 2;
      const cy = renderer.logicalHeight / 2;

      renderer.drawText("2D GAME ENGINE", cx, cy - 48, {
        font: "700 48px system-ui, sans-serif",
      });
      renderer.drawText("Press Enter or Space to Start", cx, cy + 20, {
        color: "#9aa4b2",
        font: "500 22px system-ui, sans-serif",
      });
    }
  }

  /**
   * Built-in Gameplay scene demonstrating FPS-independent movement.
   */
  class PlayScene extends Scene {
    enter() {
      this.elapsedTime = 0;
      this.player = {
        x: LOGICAL_WIDTH / 2 - 24,
        y: LOGICAL_HEIGHT / 2 - 24,
        w: 48,
        h: 48,
        speed: 360, // pixels per second (FPS-independent)
      };
    }

    update(dt, game) {
      this.elapsedTime += dt;

      let moveX = 0;
      let moveY = 0;

      if (game.input.isDown("ArrowLeft") || game.input.isDown("KeyA")) moveX -= 1;
      if (game.input.isDown("ArrowRight") || game.input.isDown("KeyD")) moveX += 1;
      if (game.input.isDown("ArrowUp") || game.input.isDown("KeyW")) moveY -= 1;
      if (game.input.isDown("ArrowDown") || game.input.isDown("KeyS")) moveY += 1;

      // Normalize diagonal movement so speed stays constant in all directions
      if (moveX !== 0 && moveY !== 0) {
        const inv = 1 / Math.SQRT2;
        moveX *= inv;
        moveY *= inv;
      }

      this.player.x += moveX * this.player.speed * dt;
      this.player.y += moveY * this.player.speed * dt;

      // Clamp player inside logical canvas bounds
      this.player.x = Utils.clamp(this.player.x, 0, LOGICAL_WIDTH - this.player.w);
      this.player.y = Utils.clamp(this.player.y, 0, LOGICAL_HEIGHT - this.player.h);
    }

    render(renderer, game) {
      const ctx = renderer.ctx;

      // Draw player
      ctx.fillStyle = "#4f8cff";
      ctx.fillRect(this.player.x, this.player.y, this.player.w, this.player.h);

      // HUD
      renderer.drawText(`Time: ${Utils.formatTime(this.elapsedTime)}`, 24, 28, {
        align: "left",
        font: "600 18px system-ui, sans-serif",
      });
      renderer.drawText(`FPS: ${game.fps}`, LOGICAL_WIDTH - 24, 28, {
        align: "right",
        color: "#9aa4b2",
        font: "600 18px system-ui, sans-serif",
      });
      renderer.drawText(
        "Move: WASD / Arrows  |  Pause: P / Esc  |  Restart: R",
        LOGICAL_WIDTH / 2,
        LOGICAL_HEIGHT - 24,
        {
          color: "#9aa4b2",
          font: "500 15px system-ui, sans-serif",
        }
      );

      // Pause overlay
      if (game.state === GameState.PAUSED) {
        renderer.drawOverlay();
        renderer.drawText("PAUSED", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 20, {
          font: "700 42px system-ui, sans-serif",
        });
        renderer.drawText(
          "Press P / Esc to Resume  |  R to Restart",
          LOGICAL_WIDTH / 2,
          LOGICAL_HEIGHT / 2 + 28,
          {
            color: "#cbd5e1",
            font: "500 20px system-ui, sans-serif",
          }
        );
      }
    }
  }

  /**
   * Main game engine managing loop, delta time, state, scenes, and pause/restart.
   */
  class Game {
    constructor(canvas) {
      this.renderer = new RenderManager(canvas, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      this.input = new InputManager();
      this.audio = new AudioManager();
      this.assets = new AssetManager();
      this.scenes = new SceneManager();

      this.state = GameState.MENU;
      this.rafId = null;
      this.lastTimestamp = 0;
      this.running = false;
      this.paused = false;

      // Timing metrics
      this.deltaTime = 0;
      this.fps = 0;
      this._fpsTimer = 0;
      this._frameCount = 0;
    }

    init() {
      this.renderer.init();
      this.input.init();
      this.audio.init();

      // Register default scenes
      this.scenes.register(GameState.MENU, new MenuScene());
      this.scenes.register(GameState.PLAYING, new PlayScene());
      this.scenes.switchTo(GameState.MENU, this);

      // Auto-pause when tab loses visibility during gameplay
      document.addEventListener("visibilitychange", this.onVisibilityChange);
    }

    onVisibilityChange = () => {
      if (document.hidden && this.state === GameState.PLAYING) {
        this.pause();
      }
    };

    start() {
      if (this.running) return;
      this.running = true;
      this.lastTimestamp = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }

    stop() {
      this.running = false;
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    setState(nextState) {
      this.state = nextState;
      this.paused = nextState === GameState.PAUSED;
    }

    startGame() {
      this.setState(GameState.PLAYING);
      this.scenes.switchTo(GameState.PLAYING, this);
    }

    pause() {
      if (this.state !== GameState.PLAYING) return;
      this.setState(GameState.PAUSED);
      if (this.scenes.currentScene) {
        this.scenes.currentScene.pause(this);
      }
    }

    resume() {
      if (this.state !== GameState.PAUSED) return;
      this.setState(GameState.PLAYING);
      this.lastTimestamp = performance.now();
      if (this.scenes.currentScene) {
        this.scenes.currentScene.resume(this);
      }
    }

    togglePause() {
      if (this.state === GameState.PLAYING) {
        this.pause();
      } else if (this.state === GameState.PAUSED) {
        this.resume();
      }
    }

    restart() {
      if (this.state === GameState.PLAYING || this.state === GameState.PAUSED || this.state === GameState.GAME_OVER) {
        this.setState(GameState.PLAYING);
        this.scenes.switchTo(GameState.PLAYING, this);
        this.lastTimestamp = performance.now();
      }
    }

    handleGlobalInput() {
      if (this.input.wasPressed("KeyP") || this.input.wasPressed("Escape")) {
        this.togglePause();
      }
      if (this.input.wasPressed("KeyR")) {
        this.restart();
      }
    }

    loop = (timestamp) => {
      if (!this.running) return;

      const rawDt = (timestamp - this.lastTimestamp) / 1000;
      this.lastTimestamp = timestamp;
      this.deltaTime = Utils.clamp(rawDt, 0, MAX_DELTA_TIME);

      // FPS counter updated once per second
      this._fpsTimer += rawDt;
      this._frameCount += 1;
      if (this._fpsTimer >= 1) {
        this.fps = Math.round(this._frameCount / this._fpsTimer);
        this._fpsTimer = 0;
        this._frameCount = 0;
      }

      this.update(this.deltaTime);
      this.render();

      this.rafId = requestAnimationFrame(this.loop);
    };

    update(dt) {
      this.handleGlobalInput();

      if (!this.paused) {
        this.scenes.update(dt, this);
      }

      this.input.update();
    }

    render() {
      this.renderer.render(this);
    }

    destroy() {
      this.stop();
      this.renderer.destroy();
      this.input.destroy();
      document.removeEventListener("visibilitychange", this.onVisibilityChange);
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    const canvas = document.getElementById("game-canvas");
    const game = new Game(canvas);
    game.init();
    game.start();

    // Exposed for quick debugging in DevTools
    window.game = game;
    window.GameUtils = Utils;
  });
})();
