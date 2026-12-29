(() => {
  "use strict";

  // Fixed logical resolution (16:9)
  const LOGICAL_WIDTH = 1280;
  const LOGICAL_HEIGHT = 720;
  const MAX_DELTA_TIME = 0.05; // Clamp dt to 50ms to prevent simulation spikes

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

    render(stateManager) {
      this.clear();

      if (stateManager && typeof stateManager.render === "function") {
        stateManager.render(this);
      }

      // Placeholder canvas check so the fixed logical viewport is visible
      this.ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
      this.ctx.lineWidth = 2;
      this.ctx.strokeRect(1, 1, this.logicalWidth - 2, this.logicalHeight - 2);

      this.ctx.fillStyle = "#e6e9ef";
      this.ctx.font = "600 28px system-ui, sans-serif";
      this.ctx.textAlign = "center";
      this.ctx.textBaseline = "middle";
      this.ctx.fillText(
        `Canvas Ready (${this.logicalWidth} × ${this.logicalHeight})`,
        this.logicalWidth / 2,
        this.logicalHeight / 2
      );
    }

    destroy() {
      window.removeEventListener("resize", this.resize);
    }
  }

  /**
   * Placeholder manager for keyboard, mouse, and touch input.
   */
  class InputManager {
    constructor() {
      this.keys = new Set();
      this.pointer = { x: 0, y: 0, down: false };
    }

    init() {
      // TODO: Attach keyboard, mouse, and touch event listeners
    }

    update() {
      // TODO: Flush per-frame input state (e.g., pressed/released edge triggers)
    }

    destroy() {
      // TODO: Remove event listeners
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
      this.volume = Math.max(0, Math.min(1, value));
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
   * Placeholder manager for switching and updating game states/scenes.
   */
  class GameStateManager {
    constructor() {
      this.states = new Map();
      this.currentName = null;
      this.currentState = null;
    }

    register(name, state) {
      this.states.set(name, state);
    }

    change(name, params = {}) {
      const nextState = this.states.get(name);
      if (!nextState) {
        console.warn(`GameStateManager: state "${name}" is not registered.`);
        return;
      }

      if (this.currentState && typeof this.currentState.exit === "function") {
        this.currentState.exit();
      }

      this.currentName = name;
      this.currentState = nextState;

      if (typeof this.currentState.enter === "function") {
        this.currentState.enter(params);
      }
    }

    update(dt) {
      if (this.currentState && typeof this.currentState.update === "function") {
        this.currentState.update(dt);
      }
    }

    render(renderer) {
      if (this.currentState && typeof this.currentState.render === "function") {
        this.currentState.render(renderer);
      }
    }
  }

  /**
   * Main game bootstrap and requestAnimationFrame loop.
   */
  class Game {
    constructor(canvas) {
      this.renderer = new RenderManager(canvas, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      this.input = new InputManager();
      this.audio = new AudioManager();
      this.assets = new AssetManager();
      this.states = new GameStateManager();

      this.rafId = null;
      this.lastTimestamp = 0;
      this.running = false;
    }

    init() {
      this.renderer.init();
      this.input.init();
      this.audio.init();
    }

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

    loop = (timestamp) => {
      if (!this.running) return;

      const dt = Math.min((timestamp - this.lastTimestamp) / 1000, MAX_DELTA_TIME);
      this.lastTimestamp = timestamp;

      this.update(dt);
      this.render();

      this.rafId = requestAnimationFrame(this.loop);
    };

    update(dt) {
      this.states.update(dt);
      this.input.update();
    }

    render() {
      this.renderer.render(this.states);
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    const canvas = document.getElementById("game-canvas");
    const game = new Game(canvas);
    game.init();
    game.start();

    // Exposed for quick debugging in DevTools
    window.game = game;
  });
})();
