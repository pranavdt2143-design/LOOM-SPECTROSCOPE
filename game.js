(() => {
  "use strict";

  // Fixed logical resolution (16:9)
  const LOGICAL_WIDTH = 1280;
  const LOGICAL_HEIGHT = 720;
  const MAX_DELTA_TIME = 0.05; // Clamp dt to 50ms to prevent simulation spikes

  /**
   * Handles juice & visual effects: camera shake, smooth scene transitions,
   * ambient loft vignette, reflection sparks, and victory confetti particles.
   */
  class EffectsManager {
    constructor() {
      this.shakeTime = 0;
      this.shakeIntensity = 0;
      this.fadeAlpha = 0; // 0..1 smooth fade-in transition overlay
      this.sparks = [];
      this.confetti = [];
    }

    shake(intensity = 6, duration = 0.2) {
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
      this.shakeTime = Math.max(this.shakeTime, duration);
    }

    triggerTransition() {
      this.fadeAlpha = 1;
    }

    spawnSpark(x, y, color) {
      if (this.sparks.length > 90) return;
      const a = Utils.randomRange(0, Math.PI * 2);
      const speed = Utils.randomRange(40, 140);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        color,
        life: Utils.randomRange(0.15, 0.35),
        maxLife: 0.35,
        r: Utils.randomRange(1.2, 2.6),
      });
    }

    spawnVictoryConfetti(width) {
      const colors = ["#ef4444", "#facc15", "#22c55e", "#3b82f6", "#8b5cf6", "#f5efe2"];
      for (let i = 0; i < 65; i += 1) {
        this.confetti.push({
          x: Utils.randomRange(80, width - 80),
          y: Utils.randomRange(-140, 40),
          vx: Utils.randomRange(-45, 45),
          vy: Utils.randomRange(90, 210),
          size: Utils.randomRange(4, 8),
          color: colors[i % colors.length],
          rot: Utils.randomRange(0, Math.PI * 2),
          vrot: Utils.randomRange(-4, 4),
          life: Utils.randomRange(2.5, 4.5),
        });
      }
    }

    clearParticles() {
      this.sparks = [];
      this.confetti = [];
    }

    update(dt) {
      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        if (this.shakeTime === 0) this.shakeIntensity = 0;
      }

      if (this.fadeAlpha > 0) {
        this.fadeAlpha = Math.max(0, this.fadeAlpha - dt * 2.4);
      }

      for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
        const s = this.sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt;
        if (s.life <= 0) this.sparks.splice(i, 1);
      }

      for (let i = this.confetti.length - 1; i >= 0; i -= 1) {
        const c = this.confetti[i];
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vrot * dt;
        c.life -= dt;
        if (c.life <= 0 || c.y > LOGICAL_HEIGHT + 20) {
          this.confetti.splice(i, 1);
        }
      }
    }

    applyCameraShake(ctx) {
      if (this.shakeTime <= 0) return;
      const sx = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      const sy = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      ctx.translate(sx, sy);
    }

    renderAmbientLighting(ctx, width, height) {
      ctx.save();
      const vig = ctx.createRadialGradient(
        width / 2,
        height / 2,
        width * 0.25,
        width / 2,
        height / 2,
        width * 0.65
      );
      vig.addColorStop(0, "rgba(255, 232, 180, 0.04)");
      vig.addColorStop(1, "rgba(12, 8, 5, 0.36)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    renderParticles(ctx) {
      ctx.save();
      // Reflection sparks
      for (const s of this.sparks) {
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Victory confetti
      ctx.globalAlpha = 1;
      for (const c of this.confetti) {
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
        ctx.restore();
      }
      ctx.restore();
    }

    renderTransition(ctx, width, height) {
      if (this.fadeAlpha <= 0.01) return;
      ctx.save();
      ctx.fillStyle = `rgba(11, 13, 18, ${this.fadeAlpha})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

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

    // Cross-browser rounded rectangle helper for Canvas 2D
    drawRoundRect(ctx, x, y, w, h, r) {
      if (typeof ctx.roundRect === "function") {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        return;
      }
      const radius = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + w - radius, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
      ctx.lineTo(x + w, y + h - radius);
      ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
      ctx.lineTo(x + radius, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.closePath();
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
   * Manages complete keyboard & mouse input, coordinate mapping, aiming,
   * clicking, dragging, and input buffering.
   */
  class InputManager {
    constructor(canvas, logicalWidth, logicalHeight) {
      this.canvas = canvas;
      this.logicalWidth = logicalWidth;
      this.logicalHeight = logicalHeight;

      // Keyboard state
      this.keys = new Set();
      this.keysPressed = new Set();
      this.keysReleased = new Set();

      // Mouse state (in logical canvas coordinates)
      this.mouse = {
        x: logicalWidth / 2,
        y: logicalHeight / 2,
        prevX: logicalWidth / 2,
        prevY: logicalHeight / 2,
        dx: 0,
        dy: 0,
        buttons: new Set(),
        buttonsPressed: new Set(),
        buttonsReleased: new Set(),
        inside: false,
        wheelY: 0,
      };

      // Dragging state
      this.drag = {
        active: false,
        button: -1,
        startX: 0,
        startY: 0,
        currentX: 0,
        currentY: 0,
        deltaX: 0,
        deltaY: 0,
        threshold: 4, // px before a press is considered a drag
        _pending: false,
      };

      // Input buffering: actionName -> remaining seconds
      this.buffers = new Map();
      this.defaultBufferTime = 0.15; // 150ms buffer window
    }

    init() {
      window.addEventListener("keydown", this.onKeyDown);
      window.addEventListener("keyup", this.onKeyUp);
      window.addEventListener("blur", this.clearAll);

      this.canvas.addEventListener("mousemove", this.onMouseMove);
      this.canvas.addEventListener("mousedown", this.onMouseDown);
      window.addEventListener("mouseup", this.onMouseUp);
      this.canvas.addEventListener("mouseenter", this.onMouseEnter);
      this.canvas.addEventListener("mouseleave", this.onMouseLeave);
      this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
      this.canvas.addEventListener("contextmenu", this.onContextMenu);
    }

    toLogicalCoords(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        return { x: this.mouse.x, y: this.mouse.y };
      }
      const x = ((clientX - rect.left) / rect.width) * this.logicalWidth;
      const y = ((clientY - rect.top) / rect.height) * this.logicalHeight;
      return {
        x: Utils.clamp(x, 0, this.logicalWidth),
        y: Utils.clamp(y, 0, this.logicalHeight),
      };
    }

    // --- Keyboard handlers ---

    onKeyDown = (event) => {
      const code = event.code;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
        event.preventDefault();
      }
      if (!this.keys.has(code)) {
        this.keysPressed.add(code);
        // Automatically buffer key presses by their code
        this.bufferAction(code, this.defaultBufferTime);
      }
      this.keys.add(code);
    };

    onKeyUp = (event) => {
      const code = event.code;
      this.keys.delete(code);
      this.keysReleased.add(code);
    };

    // --- Mouse handlers ---

    onMouseMove = (event) => {
      const pos = this.toLogicalCoords(event.clientX, event.clientY);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;

      if (this.drag._pending && !this.drag.active) {
        const dist = Utils.distance(this.drag.startX, this.drag.startY, pos.x, pos.y);
        if (dist >= this.drag.threshold) {
          this.drag.active = true;
        }
      }

      if (this.drag.active) {
        this.drag.currentX = pos.x;
        this.drag.currentY = pos.y;
        this.drag.deltaX = pos.x - this.drag.startX;
        this.drag.deltaY = pos.y - this.drag.startY;
      }
    };

    onMouseDown = (event) => {
      const pos = this.toLogicalCoords(event.clientX, event.clientY);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;

      const btn = event.button;
      if (!this.mouse.buttons.has(btn)) {
        this.mouse.buttonsPressed.add(btn);
        this.bufferAction(`Mouse${btn}`, this.defaultBufferTime);
      }
      this.mouse.buttons.add(btn);

      // Start potential drag tracking (left button by default)
      if (!this.drag.active && !this.drag._pending) {
        this.drag._pending = true;
        this.drag.button = btn;
        this.drag.startX = pos.x;
        this.drag.startY = pos.y;
        this.drag.currentX = pos.x;
        this.drag.currentY = pos.y;
        this.drag.deltaX = 0;
        this.drag.deltaY = 0;
      }
    };

    onMouseUp = (event) => {
      const btn = event.button;
      this.mouse.buttons.delete(btn);
      this.mouse.buttonsReleased.add(btn);

      if (btn === this.drag.button) {
        this.drag.active = false;
        this.drag._pending = false;
        this.drag.button = -1;
      }
    };

    onMouseEnter = () => {
      this.mouse.inside = true;
    };

    onMouseLeave = () => {
      this.mouse.inside = false;
    };

    onWheel = (event) => {
      event.preventDefault();
      this.mouse.wheelY += event.deltaY;
    };

    onContextMenu = (event) => {
      event.preventDefault();
    };

    clearAll = () => {
      this.keys.clear();
      this.keysPressed.clear();
      this.keysReleased.clear();
      this.mouse.buttons.clear();
      this.mouse.buttonsPressed.clear();
      this.mouse.buttonsReleased.clear();
      this.drag.active = false;
      this.drag._pending = false;
      this.drag.button = -1;
      this.buffers.clear();
    };

    // --- Keyboard queries ---

    isDown(code) {
      return this.keys.has(code);
    }

    wasPressed(code) {
      return this.keysPressed.has(code);
    }

    wasReleased(code) {
      return this.keysReleased.has(code);
    }

    // --- Mouse queries ---

    isMouseDown(button = 0) {
      return this.mouse.buttons.has(button);
    }

    wasMousePressed(button = 0) {
      return this.mouse.buttonsPressed.has(button);
    }

    wasMouseReleased(button = 0) {
      return this.mouse.buttonsReleased.has(button);
    }

    getAimAngle(fromX, fromY) {
      return Math.atan2(this.mouse.y - fromY, this.mouse.x - fromX);
    }

    isDragging(button = null) {
      if (!this.drag.active) return false;
      return button === null || this.drag.button === button;
    }

    // --- Input buffering ---

    bufferAction(action, duration = this.defaultBufferTime) {
      this.buffers.set(action, Math.max(this.buffers.get(action) || 0, duration));
    }

    hasBuffered(action) {
      return (this.buffers.get(action) || 0) > 0;
    }

    consumeBuffer(action) {
      if (this.hasBuffered(action)) {
        this.buffers.delete(action);
        return true;
      }
      return false;
    }

    // --- Per-frame update ---

    update(dt = 0) {
      // Track frame-to-frame mouse delta
      this.mouse.dx = this.mouse.x - this.mouse.prevX;
      this.mouse.dy = this.mouse.y - this.mouse.prevY;
      this.mouse.prevX = this.mouse.x;
      this.mouse.prevY = this.mouse.y;

      // Clear single-frame edge triggers
      this.keysPressed.clear();
      this.keysReleased.clear();
      this.mouse.buttonsPressed.clear();
      this.mouse.buttonsReleased.clear();
      this.mouse.wheelY = 0;

      // Tick down input buffer timers
      for (const [action, remaining] of this.buffers.entries()) {
        const next = remaining - dt;
        if (next <= 0) {
          this.buffers.delete(action);
        } else {
          this.buffers.set(action, next);
        }
      }
    }

    destroy() {
      window.removeEventListener("keydown", this.onKeyDown);
      window.removeEventListener("keyup", this.onKeyUp);
      window.removeEventListener("blur", this.clearAll);

      this.canvas.removeEventListener("mousemove", this.onMouseMove);
      this.canvas.removeEventListener("mousedown", this.onMouseDown);
      window.removeEventListener("mouseup", this.onMouseUp);
      this.canvas.removeEventListener("mouseenter", this.onMouseEnter);
      this.canvas.removeEventListener("mouseleave", this.onMouseLeave);
      this.canvas.removeEventListener("wheel", this.onWheel);
      this.canvas.removeEventListener("contextmenu", this.onContextMenu);
    }
  }

  /**
   * Pure Web Audio API sound & ambience manager (no external files required).
   */
  class AudioManager {
    constructor() {
      this.context = null;
      this.masterGain = null;
      this.ambienceGain = null;
      this.volume = 0.7;
      this.muted = false;
      this._unlocked = false;
      this._lastReflectTime = 0;
      this._lastMoveTime = 0;
    }

    init() {
      const unlock = () => {
        if (!this._unlocked) {
          this.ensureContext();
          this.startAmbience();
          this._unlocked = true;
        }
      };
      window.addEventListener("pointerdown", unlock, { once: true });
      window.addEventListener("keydown", unlock, { once: true });
    }

    ensureContext() {
      if (!this.context) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.context = new AudioCtx();
        this.masterGain = this.context.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume;
        this.masterGain.connect(this.context.destination);
      }
      if (this.context.state === "suspended") {
        this.context.resume().catch(() => {});
      }
      return this.context;
    }

    setVolume(value) {
      this.volume = Utils.clamp(value, 0, 1);
      if (this.masterGain) {
        this.masterGain.gain.value = this.muted ? 0 : this.volume;
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.masterGain) {
        this.masterGain.gain.value = this.muted ? 0 : this.volume;
      }
      return this.muted;
    }

    startAmbience() {
      const ctx = this.ensureContext();
      if (!ctx || this.ambienceGain) return;

      // Soft warm loft drone
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      this.ambienceGain = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.value = 110;
      filter.type = "lowpass";
      filter.frequency.value = 220;
      this.ambienceGain.gain.value = 0.04;

      osc.connect(filter);
      filter.connect(this.ambienceGain);
      this.ambienceGain.connect(this.masterGain);
      osc.start();
    }

    playTone(freq, duration = 0.12, type = "sine", gainVal = 0.15, freqEnd = null) {
      const ctx = this.ensureContext();
      if (!ctx || this.muted) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (freqEnd !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playUI() {
      this.playTone(520, 0.07, "triangle", 0.12, 660);
    }

    playMoveTick() {
      const now = performance.now();
      if (now - this._lastMoveTime < 140) return;
      this._lastMoveTime = now;
      this.playTone(180, 0.04, "sine", 0.035, 220);
    }

    playReflection() {
      const now = performance.now();
      if (now - this._lastReflectTime < 220) return;
      this._lastReflectTime = now;
      this.playTone(880 + Math.random() * 240, 0.09, "sine", 0.04);
    }

    playLockUnlock() {
      this.playTone(523.25, 0.18, "triangle", 0.18, 659.25);
      setTimeout(() => this.playTone(783.99, 0.28, "sine", 0.18), 90);
    }

    playInterruption() {
      this.playTone(210, 0.18, "sawtooth", 0.08, 120);
    }

    playVictoryMusic() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        setTimeout(() => this.playTone(n, 0.35, "triangle", 0.16), idx * 110);
      });
    }

    playFailureEffect() {
      const notes = [329.63, 277.18, 220];
      notes.forEach((n, idx) => {
        setTimeout(() => this.playTone(n, 0.28, "sawtooth", 0.09), idx * 140);
      });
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
   * Single-screen tapestry weaving loft environment with wooden flooring,
   * decorative looms, animated warp threads, ambient background details,
   * and solid collision walls/boundaries.
   */
  class TapestryEnvironment {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.time = 0;

      // Walkable floor area (inside the workshop walls)
      this.wallThickness = 40;
      this.backWallHeight = 175;
      this.bounds = {
        left: this.wallThickness,
        right: width - this.wallThickness,
        top: this.backWallHeight,
        bottom: height - this.wallThickness,
      };

      // Solid collision rectangles (outer walls + loom footprints)
      this.colliders = [
        // Outer boundary walls
        { x: 0, y: 0, w: width, h: this.backWallHeight, label: "north-wall" },
        { x: 0, y: height - this.wallThickness, w: width, h: this.wallThickness, label: "south-wall" },
        { x: 0, y: 0, w: this.wallThickness, h: height, label: "west-wall" },
        { x: width - this.wallThickness, y: 0, w: this.wallThickness, h: height, label: "east-wall" },
        // Large tapestry loom (left side)
        { x: 105, y: 205, w: 250, h: 170, label: "main-loom" },
        // Secondary weaving loom (upper right)
        { x: 925, y: 200, w: 230, h: 145, label: "side-loom" },
        // Yarn workbench (bottom right corner)
        { x: 980, y: 525, w: 210, h: 95, label: "workbench" },
      ];

      // Ambient floating dust motes
      this.dust = Array.from({ length: 34 }, () => ({
        x: Utils.randomRange(this.bounds.left, this.bounds.right),
        y: Utils.randomRange(60, this.bounds.bottom),
        r: Utils.randomRange(1.2, 2.8),
        vx: Utils.randomRange(6, 18),
        vy: Utils.randomRange(-4, 6),
        alpha: Utils.randomRange(0.18, 0.55),
        phase: Utils.randomRange(0, Math.PI * 2),
      }));

      // Color palettes for spools & tapestry rows
      this.threadColors = ["#d9534f", "#e8a838", "#3f7d7a", "#7e57a0", "#d47a4a", "#e8dfd1"];
    }

    update(dt) {
      this.time += dt;
      for (const m of this.dust) {
        m.x += m.vx * dt;
        m.y += (m.vy + Math.sin(this.time * 1.4 + m.phase) * 5) * dt;
        if (m.x > this.bounds.right) m.x = this.bounds.left;
        if (m.y < 50) m.y = this.bounds.bottom;
        if (m.y > this.bounds.bottom) m.y = 50;
      }
    }

    /**
     * Resolves AABB collisions between an entity ({ x, y, w, h }) and all walls/looms.
     */
    resolveCollisions(entity) {
      for (const wall of this.colliders) {
        if (!Utils.rectsOverlap(entity, wall)) continue;

        const overlapLeft = entity.x + entity.w - wall.x;
        const overlapRight = wall.x + wall.w - entity.x;
        const overlapTop = entity.y + entity.h - wall.y;
        const overlapBottom = wall.y + wall.h - entity.y;
        const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);

        if (minOverlap === overlapLeft) {
          entity.x = wall.x - entity.w;
        } else if (minOverlap === overlapRight) {
          entity.x = wall.x + wall.w;
        } else if (minOverlap === overlapTop) {
          entity.y = wall.y - entity.h;
        } else {
          entity.y = wall.y + wall.h;
        }
      }

      // Final safety clamp inside outer logical frame
      entity.x = Utils.clamp(entity.x, this.bounds.left, this.bounds.right - entity.w);
      entity.y = Utils.clamp(entity.y, this.bounds.top, this.bounds.bottom - entity.h);
    }

    render(ctx) {
      this.drawBackWall(ctx);
      this.drawWoodenFloor(ctx);
      this.drawWallDecor(ctx);
      this.drawRug(ctx, 515, 365, 250, 150);
      this.drawLoom(ctx, 105, 195, 250, 180, true);
      this.drawLoom(ctx, 925, 190, 230, 155, false);
      this.drawWorkbench(ctx, 980, 525, 210, 95);
      this.drawOuterWalls(ctx);
      this.drawSunbeams(ctx);
      this.drawDust(ctx);
    }

    drawBackWall(ctx) {
      // Warm plaster wall gradient
      const wallGrad = ctx.createLinearGradient(0, 0, 0, this.backWallHeight);
      wallGrad.addColorStop(0, "#3d332c");
      wallGrad.addColorStop(1, "#58483c");
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, this.width, this.backWallHeight);

      // Timber wainscot trim along the floor line
      ctx.fillStyle = "#3a281d";
      ctx.fillRect(0, this.backWallHeight - 18, this.width, 18);
      ctx.fillStyle = "#261912";
      ctx.fillRect(0, this.backWallHeight - 4, this.width, 4);

      // Two arched workshop windows letting in daylight
      this.drawWindow(ctx, 435, 34, 120, 118);
      this.drawWindow(ctx, 725, 34, 120, 118);
    }

    drawWindow(ctx, x, y, w, h) {
      const r = w / 2;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, y + h);
      ctx.lineTo(x, y + r);
      ctx.arc(x + r, y + r, r, Math.PI, 0, false);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();

      // Sky gradient inside window
      const sky = ctx.createLinearGradient(x, y, x, y + h);
      sky.addColorStop(0, "#8eb4c7");
      sky.addColorStop(1, "#e8d2a9");
      ctx.fillStyle = sky;
      ctx.fill();

      // Frame & mullions
      ctx.strokeStyle = "#2e1f16";
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x + w / 2, y);
      ctx.lineTo(x + w / 2, y + h);
      ctx.moveTo(x, y + h * 0.56);
      ctx.lineTo(x + w, y + h * 0.56);
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }

    drawWallDecor(ctx) {
      // Left yarn shelf above main loom
      this.drawShelf(ctx, 90, 88, 280);
      // Right yarn shelf above side loom
      this.drawShelf(ctx, 910, 88, 260);
    }

    drawShelf(ctx, x, y, w) {
      // Wooden plank
      ctx.fillStyle = "#4a3222";
      ctx.fillRect(x, y, w, 12);
      ctx.fillStyle = "#2d1d13";
      ctx.fillRect(x, y + 10, w, 3);

      // Spools sitting on the shelf
      const count = Math.floor((w - 30) / 36);
      for (let i = 0; i < count; i += 1) {
        const sx = x + 22 + i * 36;
        const color = this.threadColors[i % this.threadColors.length];
        // Spool thread cylinder
        ctx.fillStyle = color;
        ctx.fillRect(sx, y - 24, 18, 22);
        // Wooden spool rims
        ctx.fillStyle = "#7a5438";
        ctx.fillRect(sx - 2, y - 27, 22, 4);
        ctx.fillRect(sx - 2, y - 4, 22, 4);
      }
    }

    drawWoodenFloor(ctx) {
      const floorTop = this.backWallHeight;
      const floorHeight = this.height - floorTop;

      // Base warm oak tone
      const grad = ctx.createLinearGradient(0, floorTop, 0, this.height);
      grad.addColorStop(0, "#6c4c34");
      grad.addColorStop(0.5, "#7c583c");
      grad.addColorStop(1, "#5c3f2a");
      ctx.fillStyle = grad;
      ctx.fillRect(0, floorTop, this.width, floorHeight);

      // Horizontal planks with alternating tones and staggered seams
      const plankH = 38;
      for (let row = 0; row * plankH < floorHeight; row += 1) {
        const py = floorTop + row * plankH;
        if (row % 2 === 1) {
          ctx.fillStyle = "rgba(40, 24, 12, 0.08)";
          ctx.fillRect(0, py, this.width, plankH);
        }

        // Plank seam line
        ctx.fillStyle = "rgba(32, 19, 10, 0.35)";
        ctx.fillRect(0, py, this.width, 2);

        // Staggered vertical plank joints
        const offset = (row * 170) % 240;
        for (let jx = offset; jx < this.width; jx += 240) {
          ctx.fillRect(jx, py, 2, plankH);
        }

        // Subtle grain highlight
        ctx.fillStyle = "rgba(255, 225, 185, 0.04)";
        ctx.fillRect(0, py + 8, this.width, 2);
      }
    }

    drawRug(ctx, x, y, w, h) {
      // Woven floor tapestry rug in the center of the loft
      ctx.fillStyle = "#5b3230";
      ctx.fillRect(x, y, w, h);

      ctx.strokeStyle = "#d9a959";
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);

      // Inner diamond motif
      ctx.fillStyle = "#3f7d7a";
      ctx.beginPath();
      ctx.moveTo(x + w / 2, y + 26);
      ctx.lineTo(x + w - 42, y + h / 2);
      ctx.lineTo(x + w / 2, y + h - 26);
      ctx.lineTo(x + 42, y + h / 2);
      ctx.closePath();
      ctx.fill();

      // Fringe edges
      ctx.fillStyle = "#e8dfd1";
      for (let fy = y + 6; fy < y + h - 4; fy += 12) {
        ctx.fillRect(x - 6, fy, 6, 4);
        ctx.fillRect(x + w, fy, 6, 4);
      }
    }

    drawLoom(ctx, x, y, w, h, isMain) {
      // Ground shadow
      ctx.fillStyle = "rgba(20, 12, 6, 0.35)";
      ctx.fillRect(x + 8, y + 18, w, h - 8);

      // Rear timber uprights
      ctx.fillStyle = "#4d321f";
      ctx.fillRect(x, y, 18, h);
      ctx.fillRect(x + w - 18, y, 18, h);

      // Top & bottom warp beams
      ctx.fillStyle = "#6b472d";
      ctx.fillRect(x - 6, y + 10, w + 12, 22);
      ctx.fillRect(x - 6, y + h - 34, w + 12, 22);

      // Partially woven tapestry section (lower half)
      const clothX = x + 22;
      const clothW = w - 44;
      const clothY = y + h * 0.52;
      const clothH = h * 0.3;
      const stripeCount = 6;
      const stripeH = clothH / stripeCount;

      // Subtle cloth ripple along bottom edge of woven tapestry
      const clothWave = Math.sin(this.time * 2.0 + (isMain ? 0 : 1.5)) * 1.5;
      for (let i = 0; i < stripeCount; i += 1) {
        ctx.fillStyle = this.threadColors[(i + (isMain ? 0 : 2)) % this.threadColors.length];
        ctx.fillRect(clothX, clothY + i * stripeH + clothWave * 0.35, clothW, stripeH + 0.5);
      }

      // Tensioned warp threads stretched vertically across the loom
      const threadCount = isMain ? 18 : 15;
      const spacing = clothW / (threadCount - 1);
      for (let i = 0; i < threadCount; i += 1) {
        const sway = Math.sin(this.time * 2.2 + i * 0.6) * 0.9;
        const tx = clothX + i * spacing;
        ctx.strokeStyle = i % 2 === 0 ? "rgba(238, 228, 206, 0.85)" : "rgba(215, 198, 170, 0.72)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(tx, y + 32);
        ctx.quadraticCurveTo(tx + sway, y + h * 0.42, tx, clothY);
        ctx.stroke();
      }

      // Animated wooden shuttle sliding across the weft
      const shuttleProgress = (Math.sin(this.time * (isMain ? 1.15 : 0.9)) + 1) / 2;
      const shuttleX = clothX + 10 + shuttleProgress * (clothW - 44);
      ctx.fillStyle = "#c98a4b";
      ctx.fillRect(shuttleX, clothY - 8, 34, 10);
      ctx.fillStyle = "#e8a838";
      ctx.fillRect(shuttleX + 8, clothY - 6, 18, 6);

      // Front wooden handrail / beater bar
      ctx.fillStyle = "#3a2517";
      ctx.fillRect(x - 2, y + h * 0.44, w + 4, 8);
    }

    drawWorkbench(ctx, x, y, w, h) {
      // Shadow
      ctx.fillStyle = "rgba(20, 12, 6, 0.35)";
      ctx.fillRect(x + 6, y + 10, w, h);

      // Table top
      ctx.fillStyle = "#5b3b24";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "#3a2415";
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);

      // Folded yarn skeins & basket on the bench
      const skeins = [
        { ox: 26, oy: 24, color: "#d9534f" },
        { ox: 66, oy: 28, color: "#3f7d7a" },
        { ox: 108, oy: 22, color: "#e8a838" },
      ];
      for (const s of skeins) {
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.ellipse(x + s.ox, y + s.oy, 18, 12, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }

      // Wicker basket
      ctx.fillStyle = "#9c7448";
      ctx.beginPath();
      ctx.arc(x + 165, y + 48, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#5e4124";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#7e57a0";
      ctx.beginPath();
      ctx.arc(x + 160, y + 44, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e8dfd1";
      ctx.beginPath();
      ctx.arc(x + 174, y + 52, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    drawOuterWalls(ctx) {
      ctx.fillStyle = "#2b1d14";
      // West, East, South solid timber boundary walls
      ctx.fillRect(0, 0, this.wallThickness, this.height);
      ctx.fillRect(this.width - this.wallThickness, 0, this.wallThickness, this.height);
      ctx.fillRect(0, this.height - this.wallThickness, this.width, this.wallThickness);

      // Subtle inner trim edge so collision boundaries read clearly
      ctx.strokeStyle = "#4d3525";
      ctx.lineWidth = 2;
      ctx.strokeRect(
        this.bounds.left,
        this.bounds.top,
        this.bounds.right - this.bounds.left,
        this.bounds.bottom - this.bounds.top
      );
    }

    drawSunbeams(ctx) {
      ctx.save();
      const beams = [435, 725];
      for (const bx of beams) {
        const grad = ctx.createLinearGradient(bx, 60, bx + 110, 480);
        grad.addColorStop(0, "rgba(255, 234, 180, 0.16)");
        grad.addColorStop(1, "rgba(255, 234, 180, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(bx + 6, 152);
        ctx.lineTo(bx + 114, 152);
        ctx.lineTo(bx + 215, 500);
        ctx.lineTo(bx + 40, 500);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    drawDust(ctx) {
      for (const m of this.dust) {
        ctx.fillStyle = `rgba(255, 240, 200, ${m.alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  /**
   * Elemental lock requiring a specific spectral absorption band color
   * entering within its receptor direction cone.
   */
  class ElementalLock {
    constructor({
      x,
      y,
      radius = 26,
      colorName,
      colorHex,
      acceptAngle,
      tolerance = 1.1,
      label = "",
      minBounces = 0,
      requiresSplitter = false,
      requiresLock = null,
      sequenceOrder = null,
    }) {
      this.x = x;
      this.y = y;
      this.radius = radius;
      this.colorName = colorName;
      this.colorHex = colorHex;
      // Unit vector pointing OUT from the lock's receptor face
      this.acceptAngle = acceptAngle;
      this.nx = Math.cos(acceptAngle);
      this.ny = Math.sin(acceptAngle);
      this.tolerance = tolerance; // half-angle cone in radians
      this.label = label || colorName;

      // Complex validation rules
      this.minBounces = minBounces;
      this.requiresSplitter = requiresSplitter;
      this.requiresLock = requiresLock; // label of prerequisite lock
      this.sequenceOrder = sequenceOrder;
      this.prerequisiteMet = true;
      this.lastFailReason = "";

      this.charge = 0; // 0..1 activation progress
      this.chargeRate = 1.35; // seconds ~0.74s to unlock
      this.decayRate = 0.65;
      this.receivingCorrectBeam = false;
      this.receivingWrongBeam = false;
      this.unlocked = false;
      this.pulseTime = 0;
      this.particles = [];
    }

    /**
     * Checks if a ray hitting this lock matches color, direction, bounce chain,
     * splitter usage, and prerequisite lock dependencies.
     */
    validateHit(colorName, incomingDx, incomingDy, meta = {}) {
      if (this.unlocked) return true;

      if (!this.prerequisiteMet) {
        this.receivingWrongBeam = true;
        this.lastFailReason = `Requires ${this.requiresLock}`;
        return false;
      }

      if (colorName !== this.colorName) {
        this.receivingWrongBeam = true;
        this.lastFailReason = `Need ${this.colorName}`;
        return false;
      }

      const bounceCount = meta.bounce || 0;
      if (bounceCount < this.minBounces) {
        this.receivingWrongBeam = true;
        this.lastFailReason = `Need ${this.minBounces}+ bounce`;
        return false;
      }

      if (this.requiresSplitter && !meta.viaSplitter) {
        this.receivingWrongBeam = true;
        this.lastFailReason = "Use splitter";
        return false;
      }

      // Incoming beam must travel roughly OPPOSITE to the receptor outward normal
      const dot = -(incomingDx * this.nx + incomingDy * this.ny);
      if (dot >= Math.cos(this.tolerance)) {
        this.receivingCorrectBeam = true;
        this.lastFailReason = "";
        return true;
      }

      this.receivingWrongBeam = true;
      this.lastFailReason = "Wrong angle";
      return false;
    }

    beginFrame(unlockedLabels = null) {
      this.receivingCorrectBeam = false;
      this.receivingWrongBeam = false;
      this.lastFailReason = "";
      this.prerequisiteMet =
        !this.requiresLock || (unlockedLabels && unlockedLabels.has(this.requiresLock));
    }

    update(dt) {
      this.pulseTime += dt;

      if (!this.unlocked) {
        if (this.receivingCorrectBeam) {
          this.charge = Math.min(1, this.charge + this.chargeRate * dt);
          if (this.charge >= 1) {
            this.unlocked = true;
            this.spawnUnlockBurst();
          }
        } else {
          this.charge = Math.max(0, this.charge - this.decayRate * dt);
        }
      }

      // Update unlock burst particles
      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }
    }

    spawnUnlockBurst() {
      for (let i = 0; i < 20; i += 1) {
        const a = (Math.PI * 2 * i) / 20 + Utils.randomRange(-0.1, 0.1);
        const speed = Utils.randomRange(70, 180);
        this.particles.push({
          x: this.x,
          y: this.y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          life: Utils.randomRange(0.4, 0.85),
          maxLife: 0.85,
          r: Utils.randomRange(2.5, 5),
        });
      }
    }

    render(ctx) {
      ctx.save();

      // Radiant halo when unlocked or charging
      const glowStrength = this.unlocked
        ? 0.45 + Math.sin(this.pulseTime * 4) * 0.12
        : this.charge * 0.4;
      if (glowStrength > 0.02) {
        const grad = ctx.createRadialGradient(
          this.x,
          this.y,
          this.radius * 0.4,
          this.x,
          this.y,
          this.radius * 2.1
        );
        grad.addColorStop(0, this.colorHex);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = glowStrength;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius * 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Drop shadow
      ctx.fillStyle = "rgba(18, 10, 5, 0.42)";
      ctx.beginPath();
      ctx.arc(this.x + 2, this.y + 4, this.radius + 4, 0, Math.PI * 2);
      ctx.fill();

      // Directional receptor arc showing which side accepts light
      if (!this.unlocked) {
        ctx.strokeStyle = this.receivingCorrectBeam ? "#ffffff" : this.colorHex;
        ctx.lineWidth = 4;
        ctx.globalAlpha = this.receivingCorrectBeam ? 1 : 0.7;
        ctx.beginPath();
        ctx.arc(
          this.x,
          this.y,
          this.radius + 9,
          this.acceptAngle - 0.65,
          this.acceptAngle + 0.65
        );
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Outer brass lock ring
      ctx.fillStyle = "#2b1d14";
      ctx.strokeStyle = this.unlocked ? this.colorHex : "#b88948";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Charge progress ring
      if (this.charge > 0 && !this.unlocked) {
        ctx.strokeStyle = this.colorHex;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(
          this.x,
          this.y,
          this.radius - 5,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * this.charge
        );
        ctx.stroke();
      }

      // Inner elemental gem core
      ctx.fillStyle = this.colorHex;
      ctx.globalAlpha = this.unlocked ? 1 : 0.35 + this.charge * 0.65;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Subtle shake/tint when hit by wrong color or direction
      if (this.receivingWrongBeam && !this.unlocked && !this.receivingCorrectBeam) {
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius + 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Checkmark symbol when unlocked
      if (this.unlocked) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(this.x - 7, this.y + 1);
        ctx.lineTo(this.x - 2, this.y + 6);
        ctx.lineTo(this.x + 8, this.y - 6);
        ctx.stroke();
      }

      // Label below lock (+ failure reason / sequence order badge)
      ctx.fillStyle = "#f5efe2";
      ctx.font = "600 12px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const labelText = this.sequenceOrder
        ? `#${this.sequenceOrder} ${this.label}`
        : this.label;
      ctx.fillText(labelText.toUpperCase(), this.x, this.y + this.radius + 10);

      if (this.lastFailReason && !this.unlocked && !this.receivingCorrectBeam) {
        ctx.fillStyle = "#fca5a5";
        ctx.font = "600 11px system-ui, sans-serif";
        ctx.fillText(this.lastFailReason, this.x, this.y + this.radius + 25);
      }

      // Unlock burst particles
      for (const p of this.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = this.colorHex;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  /**
   * Optical beam splitter.
   * Divides an incoming light beam into multiple simultaneous child beams
   * propagating in different directions with independent collisions/bounces.
   */
  class BeamSplitter {
    constructor({ x, y, radius = 22, splitAngle = 0.55, label = "splitter" }) {
      this.x = x;
      this.y = y;
      this.radius = radius;
      this.splitAngle = splitAngle; // radians offset for each split ray (+/-)
      this.label = label;
      this.flash = 0;
      this.lastColor = "#e0f2fe";
      this.pulseTime = 0;
    }

    notifyHit(color) {
      this.flash = 1;
      this.lastColor = color;
    }

    update(dt) {
      this.pulseTime += dt;
      this.flash = Math.max(0, this.flash - dt * 4);
    }

    render(ctx) {
      ctx.save();

      // Active glow halo when splitting a beam
      if (this.flash > 0.05) {
        const grad = ctx.createRadialGradient(
          this.x,
          this.y,
          4,
          this.x,
          this.y,
          this.radius * 2.1
        );
        grad.addColorStop(0, this.lastColor);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = this.flash * 0.45;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius * 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Drop shadow
      ctx.fillStyle = "rgba(18, 10, 5, 0.38)";
      ctx.beginPath();
      ctx.arc(this.x + 2, this.y + 4, this.radius, 0, Math.PI * 2);
      ctx.fill();

      // Rotating diamond crystal housing
      ctx.translate(this.x, this.y);
      ctx.rotate(Math.sin(this.pulseTime * 1.4) * 0.06);

      ctx.fillStyle = "rgba(186, 230, 253, 0.25)";
      ctx.strokeStyle = this.flash > 0.1 ? this.lastColor : "#bae6fd";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -this.radius);
      ctx.lineTo(this.radius, 0);
      ctx.lineTo(0, this.radius);
      ctx.lineTo(-this.radius, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Internal half-silvered mirror line
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-this.radius * 0.55, -this.radius * 0.55);
      ctx.lineTo(this.radius * 0.55, this.radius * 0.55);
      ctx.stroke();

      // Brass center rivet
      ctx.fillStyle = "#d9a959";
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  /**
   * Physical angled reflective bumper wall.
   * Stores endpoints, unit normal, thickness, and hit-flash state for
   * visual feedback during multi-bounce reflection chains.
   */
  class AngledBumperWall {
    constructor(x1, y1, x2, y2, label = "bumper") {
      this.x1 = x1;
      this.y1 = y1;
      this.x2 = x2;
      this.y2 = y2;
      this.label = label;
      this.flash = 0; // 0..1 glow intensity when hit by a beam
      this.lastColor = "#dcebf7";

      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      this.nx = -dy / len;
      this.ny = dx / len;
    }

    toSegment() {
      return {
        x1: this.x1,
        y1: this.y1,
        x2: this.x2,
        y2: this.y2,
        reflective: true,
        label: this.label,
        bumper: this,
      };
    }

    notifyHit(color) {
      this.flash = 1;
      this.lastColor = color;
    }

    update(dt) {
      this.flash = Math.max(0, this.flash - dt * 4.5);
    }

    render(ctx) {
      ctx.save();
      ctx.lineCap = "round";

      // Drop shadow
      ctx.strokeStyle = "rgba(18, 10, 5, 0.4)";
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(this.x1 + 2, this.y1 + 5);
      ctx.lineTo(this.x2 + 2, this.y2 + 5);
      ctx.stroke();

      // Heavy brass bumper housing
      ctx.strokeStyle = "#7d562c";
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(this.x1, this.y1);
      ctx.lineTo(this.x2, this.y2);
      ctx.stroke();

      // Inner mirror glass strip (brightens with hit color on reflection)
      ctx.strokeStyle = this.flash > 0.05 ? this.lastColor : "#dcebf7";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(this.x1, this.y1);
      ctx.lineTo(this.x2, this.y2);
      ctx.stroke();

      // Crisp specular highlight
      ctx.strokeStyle = "#ffffff";
      ctx.globalAlpha = 0.45 + this.flash * 0.55;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(this.x1, this.y1);
      ctx.lineTo(this.x2, this.y2);
      ctx.stroke();

      // Brass end caps
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#d9a959";
      ctx.strokeStyle = "#3a2211";
      ctx.lineWidth = 1.5;
      for (const [ex, ey] of [
        [this.x1, this.y1],
        [this.x2, this.y2],
      ]) {
        ctx.beginPath();
        ctx.arc(ex, ey, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  /**
   * Dynamic Light Beam Engine.
   * Casts continuous multi-colored beams with exact ray-segment clipping,
   * total length budgets, multi-bounce mirror reflections, and hit tracking
   * for real-time optical interactions.
   */
  class LightBeamEngine {
    constructor() {
      this.segments = [];
      this.locks = [];
      this.splitters = [];
      this.beams = [];
      this.hits = [];
    }

    setLocks(locks) {
      this.locks = locks;
    }

    setSplitters(splitters) {
      this.splitters = splitters;
    }

    /**
     * Converts environment collision rectangles into clippable line segments.
     */
    setEnvironmentColliders(colliders) {
      this.segments = [];
      for (const rect of colliders) {
        this.addRectSegments(rect, { reflective: false, label: rect.label || "wall" });
      }
    }

    addRectSegments(rect, meta = {}) {
      const { x, y, w, h } = rect;
      this.segments.push(
        { x1: x, y1: y, x2: x + w, y2: y, ...meta },
        { x1: x + w, y1: y, x2: x + w, y2: y + h, ...meta },
        { x1: x + w, y1: y + h, x2: x, y2: y + h, ...meta },
        { x1: x, y1: y + h, x2: x, y2: y, ...meta }
      );
    }

    addMirror(x1, y1, x2, y2, label = "mirror") {
      this.segments.push({ x1, y1, x2, y2, reflective: true, label });
    }

    addBumper(bumper) {
      this.segments.push(bumper.toSegment());
    }

    clearFrame() {
      this.beams = [];
      this.hits = [];
      const unlockedLabels = new Set(
        this.locks.filter((l) => l.unlocked).map((l) => l.label)
      );
      for (const lock of this.locks) {
        lock.beginFrame(unlockedLabels);
      }
    }

    /**
     * Ray-segment intersection. Returns closest hit within maxLength or null.
     */
    castRay(ox, oy, dx, dy, maxLength) {
      let closest = null;
      const eps = 0.001;

      for (const seg of this.segments) {
        const sx = seg.x2 - seg.x1;
        const sy = seg.y2 - seg.y1;
        const denom = dx * sy - dy * sx;
        if (Math.abs(denom) < 1e-6) continue;

        const qpx = seg.x1 - ox;
        const qpy = seg.y1 - oy;
        const t = (qpx * sy - qpy * sx) / denom;
        const u = (qpx * dy - qpy * dx) / denom;

        if (t > eps && t <= maxLength && u >= 0 && u <= 1) {
          if (!closest || t < closest.t) {
            // Reuse precomputed normal on bumper segments when available
            let nx;
            let ny;
            if (seg.bumper) {
              nx = seg.bumper.nx;
              ny = seg.bumper.ny;
            } else {
              const len = Math.hypot(sx, sy) || 1;
              nx = -sy / len;
              ny = sx / len;
            }
            // Ensure normal faces against the incoming ray
            if (dx * nx + dy * ny > 0) {
              nx = -nx;
              ny = -ny;
            }
            closest = {
              x: ox + dx * t,
              y: oy + dy * t,
              t,
              nx,
              ny,
              segment: seg,
            };
          }
        }
      }

      // Check elemental lock circular receptors
      for (const lock of this.locks) {
        const fx = ox - lock.x;
        const fy = oy - lock.y;
        const b = 2 * (fx * dx + fy * dy);
        const c = fx * fx + fy * fy - lock.radius * lock.radius;
        const disc = b * b - 4 * c;
        if (disc < 0) continue;

        const sqrtDisc = Math.sqrt(disc);
        const t = (-b - sqrtDisc) / 2;
        if (t > eps && t <= maxLength && (!closest || t < closest.t)) {
          const hx = ox + dx * t;
          const hy = oy + dy * t;
          const len = Math.hypot(hx - lock.x, hy - lock.y) || 1;
          closest = {
            x: hx,
            y: hy,
            t,
            nx: (hx - lock.x) / len,
            ny: (hy - lock.y) / len,
            segment: { reflective: false, label: lock.label, lock },
          };
        }
      }

      // Check beam splitters
      for (const splitter of this.splitters) {
        const fx = ox - splitter.x;
        const fy = oy - splitter.y;
        const b = 2 * (fx * dx + fy * dy);
        const c = fx * fx + fy * fy - splitter.radius * splitter.radius;
        const disc = b * b - 4 * c;
        if (disc < 0) continue;

        const t = (-b - Math.sqrt(disc)) / 2;
        if (t > eps && t <= maxLength && (!closest || t < closest.t)) {
          const hx = ox + dx * t;
          const hy = oy + dy * t;
          const len = Math.hypot(hx - splitter.x, hy - splitter.y) || 1;
          closest = {
            x: hx,
            y: hy,
            t,
            nx: (hx - splitter.x) / len,
            ny: (hy - splitter.y) / len,
            segment: { reflective: false, label: splitter.label, splitter },
          };
        }
      }

      return closest;
    }

    /**
     * Traces a continuous beam with optional mirror reflections and length budget.
     */
    traceBeam({
      originX,
      originY,
      angle,
      color = "#ffffff",
      width = 3,
      maxLength = 1400,
      maxBounces = 4,
      alpha = 0.85,
      id = null,
      splitDepth = 0,
      maxSplits = 2,
    }) {
      let ox = originX;
      let oy = originY;
      let dx = Math.cos(angle);
      let dy = Math.sin(angle);
      let remaining = maxLength;

      const points = [{ x: ox, y: oy }];

      for (let bounce = 0; bounce <= maxBounces && remaining > 1; bounce += 1) {
        const hit = this.castRay(ox, oy, dx, dy, remaining);
        if (!hit) {
          points.push({ x: ox + dx * remaining, y: oy + dy * remaining });
          break;
        }

        points.push({ x: hit.x, y: hit.y });
        remaining -= hit.t;

        this.hits.push({
          id,
          color,
          x: hit.x,
          y: hit.y,
          bounce,
          segment: hit.segment,
        });

        if (hit.segment.lock && id) {
          hit.segment.lock.validateHit(id, dx, dy, {
            bounce,
            viaSplitter: splitDepth > 0,
          });
        }

        if (hit.segment.tangledThread) {
          hit.segment.tangledThread.notifyHit();
        }

        if (hit.segment.splitter) {
          const sp = hit.segment.splitter;
          sp.notifyHit(color);
          if (splitDepth < maxSplits && remaining > 10) {
            const incomingAngle = Math.atan2(dy, dx);
            const childOffsets = [-sp.splitAngle, sp.splitAngle];
            for (const offset of childOffsets) {
              const childAngle = incomingAngle + offset;
              this.traceBeam({
                originX: sp.x + Math.cos(childAngle) * (sp.radius + 2),
                originY: sp.y + Math.sin(childAngle) * (sp.radius + 2),
                angle: childAngle,
                color,
                width: Math.max(2, width * 0.85),
                maxLength: remaining,
                maxBounces: Math.max(1, maxBounces - bounce),
                alpha: alpha * 0.9,
                id,
                splitDepth: splitDepth + 1,
                maxSplits,
              });
            }
          }
          break;
        }

        if (!hit.segment.reflective) {
          break;
        }

        if (hit.segment.bumper) {
          hit.segment.bumper.notifyHit(color);
        }

        // Reflect direction vector: r = d - 2(d · n)n
        const dot = dx * hit.nx + dy * hit.ny;
        dx = dx - 2 * dot * hit.nx;
        dy = dy - 2 * dot * hit.ny;
        // Offset origin slightly along normal to avoid self-intersection
        ox = hit.x + hit.nx * 0.5;
        oy = hit.y + hit.ny * 0.5;
      }

      this.beams.push({ points, color, width, alpha });
      return points;
    }

    render(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      for (const beam of this.beams) {
        if (beam.points.length < 2) continue;

        ctx.beginPath();
        ctx.moveTo(beam.points[0].x, beam.points[0].y);
        for (let i = 1; i < beam.points.length; i += 1) {
          ctx.lineTo(beam.points[i].x, beam.points[i].y);
        }

        // Outer soft colored glow
        ctx.globalAlpha = beam.alpha * 0.32;
        ctx.strokeStyle = beam.color;
        ctx.lineWidth = beam.width * 3.2;
        ctx.stroke();

        // Crisp inner beam
        ctx.globalAlpha = beam.alpha;
        ctx.strokeStyle = beam.color;
        ctx.lineWidth = beam.width;
        ctx.stroke();

        // Bright white core for high-intensity readability
        ctx.globalAlpha = beam.alpha * 0.65;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = Math.max(1, beam.width * 0.35);
        ctx.stroke();
      }

      // Draw subtle impact sparks at clipped/reflected hit points
      for (const hit of this.hits) {
        ctx.globalAlpha = hit.segment.reflective ? 0.85 : 0.45;
        ctx.fillStyle = hit.color;
        ctx.beginPath();
        ctx.arc(hit.x, hit.y, hit.segment.reflective ? 4.5 : 3, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    renderMirrors(ctx) {
      ctx.save();
      ctx.lineCap = "round";
      for (const seg of this.segments) {
        if (!seg.reflective) continue;
        // Brass backing
        ctx.strokeStyle = "#8a6234";
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();

        // Reflective silver glass edge
        ctx.strokeStyle = "#dcebf7";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /**
   * Core Mechanic: Shuttle Weft Spectroscope.
   * Receives incoming white light and disperses it into multiple colored
   * spectral rays with dark Fraunhofer-style absorption bands.
   */
  class ShuttleSpectroscope {
    constructor(x, y, bands = null) {
      this.x = x;
      this.y = y;
      this.w = 56;
      this.h = 34;
      this.speed = 320; // px/s
      this.angle = -0.35; // gently angled toward the bumper
      this.rotateSpeed = 2.4; // rad/s for keyboard rotation
      this.spreadAngle = 0.28; // focused dispersion for 2-node mode
      this.rayLength = 520;
      this.useMouseAim = false;
      this.lastMouseX = 0;
      this.lastMouseY = 0;

      // Incoming white light source (sunlight slit between the arched windows)
      this.lightSource = { x: LOGICAL_WIDTH / 2, y: 152 };

      // Spectral bands with optional absorption notch positions (0..1 along band)
      this.bands = bands || [
        { name: "Red", color: "#ef4444", absorption: 0.42 },
        { name: "Blue", color: "#3b82f6", absorption: 0.48 },
      ];
    }

    get centerX() {
      return this.x + this.w / 2;
    }

    get centerY() {
      return this.y + this.h / 2;
    }

    update(dt, game, environment) {
      // 1. FPS-independent translation (WASD / Arrow keys)
      let moveX = 0;
      let moveY = 0;
      if (game.input.isDown("ArrowLeft") || game.input.isDown("KeyA")) moveX -= 1;
      if (game.input.isDown("ArrowRight") || game.input.isDown("KeyD")) moveX += 1;
      if (game.input.isDown("ArrowUp") || game.input.isDown("KeyW")) moveY -= 1;
      if (game.input.isDown("ArrowDown") || game.input.isDown("KeyS")) moveY += 1;

      if (moveX !== 0 && moveY !== 0) {
        const inv = 1 / Math.SQRT2;
        moveX *= inv;
        moveY *= inv;
      }

      this.x += moveX * this.speed * dt;
      this.y += moveY * this.speed * dt;
      environment.resolveCollisions(this);

      // 2. Keyboard rotation (Q/E or J/L)
      let rotInput = 0;
      if (game.input.isDown("KeyQ") || game.input.isDown("KeyJ")) rotInput -= 1;
      if (game.input.isDown("KeyE") || game.input.isDown("KeyL")) rotInput += 1;

      if (rotInput !== 0) {
        this.useMouseAim = false;
        this.angle += rotInput * this.rotateSpeed * dt;
      }

      // 3. Mouse rotation (activates whenever the cursor moves)
      const mx = game.input.mouse.x;
      const my = game.input.mouse.y;
      if (mx !== this.lastMouseX || my !== this.lastMouseY) {
        this.useMouseAim = true;
        this.lastMouseX = mx;
        this.lastMouseY = my;
      }

      if (this.useMouseAim) {
        this.angle = game.input.getAimAngle(this.centerX, this.centerY);
      }

      // Optional: adjust dispersion spread with mouse wheel
      if (game.input.mouse.wheelY !== 0) {
        this.spreadAngle = Utils.clamp(
          this.spreadAngle + Math.sign(game.input.mouse.wheelY) * 0.04,
          0.2,
          1.1
        );
      }
    }

    updateBeams(beamEngine) {
      const cx = this.centerX;
      const cy = this.centerY;

      beamEngine.clearFrame();

      // Incoming white light beam from the upper loft aperture
      const whiteAngle = Math.atan2(cy - this.lightSource.y, cx - this.lightSource.x);
      const whiteDist = Utils.distance(this.lightSource.x, this.lightSource.y, cx, cy);
      beamEngine.traceBeam({
        originX: this.lightSource.x,
        originY: this.lightSource.y,
        angle: whiteAngle,
        color: "#fff8e7",
        width: 4,
        maxLength: whiteDist,
        maxBounces: 0,
        alpha: 0.9,
        id: "incoming-white",
      });

      // Dispersed spectral beams (clipped by walls/looms and reflected by mirrors)
      const count = this.bands.length;
      const halfSpread = this.spreadAngle / 2;

      for (let i = 0; i < count; i += 1) {
        const band = this.bands[i];
        const t = count === 1 ? 0.5 : i / (count - 1);
        const angle = this.angle - halfSpread + t * this.spreadAngle;

        beamEngine.traceBeam({
          originX: cx,
          originY: cy,
          angle,
          color: band.color,
          width: 3,
          maxLength: 2200,
          maxBounces: 8,
          alpha: 0.85,
          id: band.name,
        });
      }
    }

    renderLight(ctx, beamEngine) {
      // Source glow aperture
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const srcGlow = ctx.createRadialGradient(
        this.lightSource.x,
        this.lightSource.y,
        2,
        this.lightSource.x,
        this.lightSource.y,
        22
      );
      srcGlow.addColorStop(0, "rgba(255, 255, 245, 0.95)");
      srcGlow.addColorStop(1, "rgba(255, 234, 180, 0)");
      ctx.fillStyle = srcGlow;
      ctx.beginPath();
      ctx.arc(this.lightSource.x, this.lightSource.y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Render all dynamic continuous beams, reflections, and impact sparks
      beamEngine.render(ctx);
    }

    renderBody(ctx) {
      const cx = this.centerX;
      const cy = this.centerY;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.angle);

      // Soft shadow under shuttle
      ctx.fillStyle = "rgba(18, 10, 5, 0.35)";
      ctx.beginPath();
      ctx.ellipse(2, 6, 32, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      // Wooden boat-shaped weaving shuttle body
      ctx.fillStyle = "#7a4e2b";
      ctx.strokeStyle = "#3a2211";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-34, 0);
      ctx.quadraticCurveTo(-12, -18, 34, 0);
      ctx.quadraticCurveTo(-12, 18, -34, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Brass tip caps
      ctx.fillStyle = "#d9a959";
      ctx.beginPath();
      ctx.arc(-30, 0, 3.5, 0, Math.PI * 2);
      ctx.arc(30, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Embedded crystal dispersion prism in the shuttle cavity
      ctx.fillStyle = "rgba(210, 238, 255, 0.88)";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-10, -10);
      ctx.lineTo(-10, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
  }

  /**
   * Tangled warp thread obstacle (static or animated along a predefined path).
   * Blocks beam paths dynamically and triggers warning sparks/vibration on contact.
   */
  class TangledWarpThread {
    constructor(x1, y1, x2, y2, color = "#d8c7af", motion = null) {
      this.baseX1 = x1;
      this.baseY1 = y1;
      this.baseX2 = x2;
      this.baseY2 = y2;
      this.x1 = x1;
      this.y1 = y1;
      this.x2 = x2;
      this.y2 = y2;
      this.color = color;
      this.motion = motion; // { dx, dy, speed, phase }
      this.hitFlash = 0; // 0..1 warning glow when a beam hits the thread
      this.hitTime = 0;
      this.blockedThisFrame = false;
      this._segment = {
        x1: this.x1,
        y1: this.y1,
        x2: this.x2,
        y2: this.y2,
        reflective: false,
        label: "tangled-warp",
        tangledThread: this,
      };
    }

    toSegment() {
      return this._segment;
    }

    beginFrame() {
      this.blockedThisFrame = false;
    }

    notifyHit() {
      this.blockedThisFrame = true;
      this.hitFlash = 1;
    }

    update(dt, syncClock = null) {
      this.hitTime += dt;

      // Move periodically along predefined path using shared sync clock when provided
      if (this.motion) {
        const { dx = 0, dy = 0, speed = 1, phase = 0 } = this.motion;
        const t = syncClock !== null ? syncClock : this.hitTime;
        const angle = t * speed + phase;
        const offset = Math.sin(angle);
        // Normalized 0..1 cycle progress for visual countdown indicators
        this.cycleProgress =
          (((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);

        this.x1 = this.baseX1 + dx * offset;
        this.y1 = this.baseY1 + dy * offset;
        this.x2 = this.baseX2 + dx * offset;
        this.y2 = this.baseY2 + dy * offset;

        // Keep LightBeamEngine segment synced with live animated position
        this._segment.x1 = this.x1;
        this._segment.y1 = this.y1;
        this._segment.x2 = this.x2;
        this._segment.y2 = this.y2;
      }

      if (!this.blockedThisFrame) {
        this.hitFlash = Math.max(0, this.hitFlash - dt * 3.5);
      }
    }

    /**
     * Pushes a rectangular entity (like the shuttle) away from the thread segment.
     */
    resolveEntityCollision(entity, minDist = 20) {
      const cx = entity.x + entity.w / 2;
      const cy = entity.y + entity.h / 2;
      const vx = this.x2 - this.x1;
      const vy = this.y2 - this.y1;
      const lenSq = vx * vx + vy * vy || 1;
      const t = Utils.clamp(((cx - this.x1) * vx + (cy - this.y1) * vy) / lenSq, 0, 1);
      const px = this.x1 + t * vx;
      const py = this.y1 + t * vy;
      const dx = cx - px;
      const dy = cy - py;
      const dist = Math.hypot(dx, dy);

      if (dist > 0.001 && dist < minDist) {
        const push = minDist - dist;
        entity.x += (dx / dist) * push;
        entity.y += (dy / dist) * push;
      }
    }

    render(ctx) {
      ctx.save();
      ctx.lineCap = "round";

      // Draw subtle travel track for animated warp threads so players can time routes
      if (this.motion) {
        const { dx = 0, dy = 0 } = this.motion;
        ctx.strokeStyle = "rgba(216, 199, 175, 0.22)";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(this.baseX1 - dx, this.baseY1 - dy);
        ctx.lineTo(this.baseX1 + dx, this.baseY1 + dy);
        ctx.moveTo(this.baseX2 - dx, this.baseY2 - dy);
        ctx.lineTo(this.baseX2 + dx, this.baseY2 + dy);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Subtle vibration offset when a beam touches the tangled thread
      const jitter = this.hitFlash > 0.05 ? Math.sin(this.hitTime * 48) * 1.8 * this.hitFlash : 0;
      const x1 = this.x1 + jitter;
      const y1 = this.y1;
      const x2 = this.x2 + jitter;
      const y2 = this.y2;

      // Warning halo when blocking a beam
      if (this.hitFlash > 0.05) {
        ctx.strokeStyle = `rgba(239, 68, 68, ${this.hitFlash * 0.45})`;
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      // Soft shadow
      ctx.strokeStyle = "rgba(18, 10, 5, 0.45)";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(x1 + 2, y1 + 4);
      ctx.lineTo(x2 + 2, y2 + 4);
      ctx.stroke();

      // Main thick knotted rope
      ctx.strokeStyle = "#5c3d28";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Tangled inner fibers (glows reddish-amber when blocking light)
      ctx.strokeStyle = this.hitFlash > 0.1 ? "#fca5a5" : this.color;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Brass anchor pins at both ends (+ cycle countdown ring for animated threads)
      ctx.fillStyle = "#b88948";
      ctx.strokeStyle = "#2b1d14";
      ctx.lineWidth = 1.5;
      for (const [px, py] of [
        [this.x1, this.y1],
        [this.x2, this.y2],
      ]) {
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (this.motion && typeof this.cycleProgress === "number") {
        ctx.strokeStyle = "rgba(250, 204, 21, 0.75)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(
          this.x1,
          this.y1,
          10,
          -Math.PI / 2,
          -Math.PI / 2 + Math.PI * 2 * this.cycleProgress
        );
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  /**
   * Synchronizes the published HTML HUD overlay with the live game state.
   */
  class HUDManager {
    constructor(game) {
      this.game = game;
      this.root = document.getElementById("hud");
      this.levelEl = document.getElementById("hud-level");
      this.objectiveEl = document.getElementById("hud-objective");
      this.locksEl = document.getElementById("hud-locks");
      this.progressFill = document.getElementById("hud-progress-fill");
      this.timerEl = document.getElementById("hud-timer");
      this.muteBtn = document.getElementById("hud-mute-btn");
      this.volumeSlider = document.getElementById("hud-volume-slider");
      this.levelsBtn = document.getElementById("hud-levels-btn");
      this.menuOverlay = document.getElementById("menu-overlay");
      this.menuPlayBtn = document.getElementById("menu-play-btn");
      this.pauseIndicator = document.getElementById("hud-pause-indicator");
      this.restartBtn = document.getElementById("hud-restart-btn");
      this.successModal = document.getElementById("hud-success-modal");
      this.successText = document.getElementById("hud-success-text");
      this.nextLevelBtn = document.getElementById("hud-next-level-btn");
      this.successRestartBtn = document.getElementById("hud-success-restart-btn");
      this.failureModal = document.getElementById("hud-failure-modal");
      this.failureText = document.getElementById("hud-failure-text");
      this.failureRestartBtn = document.getElementById("hud-failure-restart-btn");
    }

    init() {
      const handleRestart = () => {
        this.game.audio.playUI();
        this.game.restart();
      };
      this.restartBtn?.addEventListener("click", handleRestart);
      this.successRestartBtn?.addEventListener("click", handleRestart);
      this.failureRestartBtn?.addEventListener("click", handleRestart);
      this.nextLevelBtn?.addEventListener("click", () => {
        this.game.audio.playUI();
        this.game.nextLevel();
      });
      this.muteBtn?.addEventListener("click", () => {
        const muted = this.game.audio.toggleMute();
        if (this.muteBtn) this.muteBtn.textContent = muted ? "🔇" : "🔊";
      });
      this.volumeSlider?.addEventListener("input", (e) => {
        const val = Number(e.target.value) / 100;
        this.game.audio.setVolume(val);
        if (this.muteBtn && !this.game.audio.muted) {
          this.muteBtn.textContent = val === 0 ? "🔇" : "🔊";
        }
      });
      this.levelsBtn?.addEventListener("click", () => {
        this.game.audio.playUI();
        this.game.setState(GameState.MENU);
        this.game.scenes.switchTo(GameState.MENU, this.game);
        this.setMenuVisible(true);
      });
      this.menuPlayBtn?.addEventListener("click", () => {
        this.game.audio.playUI();
        this.setMenuVisible(false);
        this.game.startGame();
      });
      document.querySelectorAll(".level-tile").forEach((tile) => {
        tile.addEventListener("click", () => {
          const lvl = Number(tile.dataset.level) || 1;
          this.game.audio.playUI();
          this.game.currentLevel = lvl;
          this.setMenuVisible(false);
          this.game.setState(GameState.PLAYING);
          this.game.scenes.switchTo(GameState.PLAYING, this.game, { level: lvl });
        });
      });
    }

    setMenuVisible(visible) {
      this.menuOverlay?.classList.toggle("hidden", !visible);
    }

    setVisible(visible) {
      this.root?.classList.toggle("hidden", !visible);
    }

    update({
      visible = true,
      level = 1,
      objective = "",
      unlockedCount = 0,
      totalLocks = 0,
      elapsedTime = 0,
      paused = false,
      success = false,
      failure = false,
      hasNextLevel = false,
      successMessage = "",
      failureMessage = "",
    }) {
      this.setVisible(visible);
      if (!visible) return;

      if (this.levelEl) this.levelEl.textContent = `Level ${level}`;
      if (this.objectiveEl) this.objectiveEl.textContent = objective;
      if (this.locksEl) this.locksEl.textContent = `${unlockedCount} / ${totalLocks} Locks`;
      if (this.progressFill) {
        const pct = totalLocks > 0 ? (unlockedCount / totalLocks) * 100 : 0;
        this.progressFill.style.width = `${pct}%`;
      }
      if (this.timerEl) this.timerEl.textContent = Utils.formatTime(elapsedTime);
      this.pauseIndicator?.classList.toggle("hidden", !paused);

      this.successModal?.classList.toggle("hidden", !success);
      this.nextLevelBtn?.classList.toggle("hidden", !(success && hasNextLevel));
      if (success && this.successText && successMessage) {
        this.successText.textContent = successMessage;
      }

      this.failureModal?.classList.toggle("hidden", !failure);
      if (failure && this.failureText && failureMessage) {
        this.failureText.textContent = failureMessage;
      }
    }
  }

  /**
   * Level definitions for multi-level progression.
   */
  const LEVEL_CONFIGS = [
    {
      level: 1,
      objective: "Bounce the Red beam off the angled bumper into the Red Lock.",
      timeLimit: 180,
      hasFloorObstacles: false,
      spectroscope: {
        x: 340,
        y: 360,
        bands: [
          { name: "Red", color: "#ef4444", absorption: 0.45 },
          { name: "Blue", color: "#3b82f6", absorption: 0.55 },
        ],
      },
      bumpers: [
        [820, 225, 920, 345, "level1-bumper"],
      ],
      tangledThreads: [],
      splitters: [],
      locks: [
        {
          x: 640,
          y: 560,
          colorName: "Red",
          colorHex: "#ef4444",
          acceptAngle: -Math.PI / 4,
          tolerance: 1.05,
          label: "Red Lock",
        },
      ],
      showTutorial: true,
    },
    {
      level: 2,
      objective: "Route Green & Blue beams around tangled warp threads into both locks.",
      timeLimit: 240,
      hasFloorObstacles: false,
      spectroscope: {
        x: 220,
        y: 440,
        bands: [
          { name: "Red", color: "#ef4444", absorption: 0.42 },
          { name: "Green", color: "#22c55e", absorption: 0.52 },
          { name: "Blue", color: "#3b82f6", absorption: 0.62 },
        ],
      },
      bumpers: [
        [490, 220, 610, 260, "lvl2-bumper-nw"],
        [860, 235, 975, 320, "lvl2-bumper-ne"],
        [890, 560, 1015, 470, "lvl2-bumper-se"],
        [420, 590, 540, 535, "lvl2-bumper-sw"],
      ],
      tangledThreads: [
        [635, 315, 635, 475, "#d8c7af", { dx: 0, dy: 55, speed: 1.1, phase: 0 }],
        [700, 370, 815, 395, "#c9a67c"],
        [375, 295, 465, 355, "#b89c7d"],
      ],
      splitters: [
        { x: 760, y: 280, radius: 22, splitAngle: 0.52, label: "lvl2-splitter" },
      ],
      locks: [
        {
          x: 1095,
          y: 365,
          colorName: "Green",
          colorHex: "#22c55e",
          acceptAngle: Math.PI, // expects light from the left/NW bumpers
          tolerance: 1.1,
          label: "Green Lock",
        },
        {
          x: 720,
          y: 590,
          colorName: "Blue",
          colorHex: "#3b82f6",
          acceptAngle: 0, // expects reflected light from the SE bumper
          tolerance: 1.1,
          label: "Blue Lock",
        },
      ],
      showTutorial: false,
    },
    {
      level: 3,
      objective: "Use both beam splitters and multi-bounce chains to unlock all 3 locks.",
      timeLimit: 300,
      hasFloorObstacles: false,
      spectroscope: {
        x: 165,
        y: 365,
        bands: [
          { name: "Red", color: "#ef4444", absorption: 0.40 },
          { name: "Yellow", color: "#facc15", absorption: 0.50 },
          { name: "Green", color: "#22c55e", absorption: 0.60 },
          { name: "Blue", color: "#3b82f6", absorption: 0.70 },
        ],
      },
      bumpers: [
        [365, 220, 485, 250, "lvl3-bumper-nw"],
        [825, 215, 955, 265, "lvl3-bumper-ne"],
        [1035, 345, 1085, 475, "lvl3-bumper-e"],
        [835, 600, 965, 555, "lvl3-bumper-se"],
        [385, 585, 515, 550, "lvl3-bumper-sw"],
      ],
      tangledThreads: [
        [520, 290, 520, 465, "#d8c7af", { dx: 0, dy: 60, speed: 1.25, phase: 0 }],
        [640, 230, 640, 355, "#c9a67c", { dx: 0, dy: 45, speed: 1.5, phase: 1.8 }],
        [640, 445, 640, 580, "#c9a67c"],
        [765, 315, 860, 415, "#b89c7d", { dx: 35, dy: -20, speed: 0.95, phase: 0.9 }],
      ],
      splitters: [
        { x: 430, y: 395, radius: 22, splitAngle: 0.58, label: "lvl3-splitter-west" },
        { x: 745, y: 265, radius: 22, splitAngle: 0.48, label: "lvl3-splitter-east" },
      ],
      locks: [
        {
          x: 245,
          y: 575,
          colorName: "Red",
          colorHex: "#ef4444",
          acceptAngle: 0, // expects reflected light from the SW bumper
          tolerance: 1.1,
          label: "Red Lock",
        },
        {
          x: 1125,
          y: 255,
          colorName: "Green",
          colorHex: "#22c55e",
          acceptAngle: Math.PI, // expects light from the NE splitter/bumper
          tolerance: 1.1,
          label: "Green Lock",
        },
        {
          x: 745,
          y: 615,
          colorName: "Blue",
          colorHex: "#3b82f6",
          acceptAngle: 0, // expects reflected light from the SE bumper
          tolerance: 1.1,
          label: "Blue Lock",
        },
      ],
      showTutorial: false,
    },
    {
      level: 4,
      objective: "Time the moving warp threads to unlock all 4 elemental locks via indirect reflections.",
      timeLimit: 300,
      hasFloorObstacles: false,
      spectroscope: {
        x: 612,
        y: 350,
        bands: [
          { name: "Red", color: "#ef4444", absorption: 0.38 },
          { name: "Yellow", color: "#facc15", absorption: 0.50 },
          { name: "Green", color: "#22c55e", absorption: 0.62 },
          { name: "Blue", color: "#3b82f6", absorption: 0.74 },
        ],
      },
      bumpers: [
        [240, 215, 360, 255, "lvl4-bumper-nw"],
        [920, 255, 1040, 215, "lvl4-bumper-ne"],
        [1085, 355, 1115, 495, "lvl4-bumper-e"],
        [925, 595, 1045, 545, "lvl4-bumper-se"],
        [235, 545, 355, 595, "lvl4-bumper-sw"],
        [165, 355, 195, 495, "lvl4-bumper-w"],
      ],
      tangledThreads: [
        [430, 250, 430, 395, "#d8c7af", { dx: 0, dy: 65, speed: 1.55, phase: 0 }],
        [850, 250, 850, 395, "#d8c7af", { dx: 0, dy: 65, speed: 1.55, phase: Math.PI }],
        [520, 240, 760, 240, "#c9a67c", { dx: 55, dy: 0, speed: 1.2, phase: 0.7 }],
        [520, 510, 760, 510, "#c9a67c", { dx: -55, dy: 0, speed: 1.2, phase: 2.3 }],
        [345, 415, 430, 495, "#b89c7d"],
      ],
      splitters: [
        { x: 350, y: 340, radius: 22, splitAngle: 0.55, label: "lvl4-splitter-w" },
        { x: 930, y: 340, radius: 22, splitAngle: 0.55, label: "lvl4-splitter-e" },
      ],
      locks: [
        {
          x: 165,
          y: 255,
          colorName: "Red",
          colorHex: "#ef4444",
          acceptAngle: Math.PI / 2, // expects light reflected from the west side
          tolerance: 1.05,
          label: "Red Lock",
        },
        {
          x: 1115,
          y: 255,
          colorName: "Yellow",
          colorHex: "#facc15",
          acceptAngle: Math.PI / 2, // expects light reflected from the east side
          tolerance: 1.05,
          label: "Yellow Lock",
        },
        {
          x: 165,
          y: 595,
          colorName: "Green",
          colorHex: "#22c55e",
          acceptAngle: 0, // expects light reflected from the SW bumper
          tolerance: 1.05,
          label: "Green Lock",
        },
        {
          x: 1115,
          y: 595,
          colorName: "Blue",
          colorHex: "#3b82f6",
          acceptAngle: Math.PI, // expects light reflected from the SE bumper
          tolerance: 1.05,
          label: "Blue Lock",
        },
      ],
      showTutorial: false,
    },
    {
      level: 5,
      objective: "Grand Loom: Unlock #1→#4 sequentially using dual spectroscopes, splitters & bounces.",
      timeLimit: 240,
      hasFloorObstacles: false,
      spectroscope: {
        x: 612,
        y: 350,
        bands: [
          { name: "Red", color: "#ef4444", absorption: 0.36 },
          { name: "Yellow", color: "#facc15", absorption: 0.48 },
          { name: "Green", color: "#22c55e", absorption: 0.60 },
          { name: "Blue", color: "#3b82f6", absorption: 0.72 },
        ],
      },
      extraSpectroscopes: [
        {
          x: 240,
          y: 350,
          angle: -0.35,
          bands: [
            { name: "Red", color: "#ef4444", absorption: 0.45 },
            { name: "Blue", color: "#3b82f6", absorption: 0.55 },
          ],
        },
      ],
      bumpers: [
        [220, 210, 340, 245, "lvl5-bumper-nw"],
        [940, 245, 1060, 210, "lvl5-bumper-ne"],
        [1095, 345, 1125, 495, "lvl5-bumper-e"],
        [940, 600, 1065, 550, "lvl5-bumper-se"],
        [215, 550, 340, 600, "lvl5-bumper-sw"],
        [145, 345, 175, 495, "lvl5-bumper-w"],
      ],
      tangledThreads: [
        [435, 245, 435, 390, "#d8c7af", { dx: 0, dy: 70, speed: 1.45, phase: 0 }],
        [845, 245, 845, 390, "#d8c7af", { dx: 0, dy: 70, speed: 1.45, phase: Math.PI }],
        [520, 235, 760, 235, "#c9a67c", { dx: 60, dy: 0, speed: 1.25, phase: 0.8 }],
        [520, 520, 760, 520, "#c9a67c", { dx: -60, dy: 0, speed: 1.25, phase: 2.2 }],
      ],
      splitters: [
        { x: 355, y: 345, radius: 22, splitAngle: 0.54, label: "lvl5-splitter-w" },
        { x: 925, y: 345, radius: 22, splitAngle: 0.54, label: "lvl5-splitter-e" },
      ],
      locks: [
        {
          x: 170,
          y: 255,
          colorName: "Red",
          colorHex: "#ef4444",
          acceptAngle: Math.PI / 2,
          tolerance: 1.0,
          label: "Red Lock",
          sequenceOrder: 1,
          minBounces: 1,
        },
        {
          x: 1110,
          y: 255,
          colorName: "Yellow",
          colorHex: "#facc15",
          acceptAngle: Math.PI / 2,
          tolerance: 1.0,
          label: "Yellow Lock",
          sequenceOrder: 2,
          requiresLock: "Red Lock",
        },
        {
          x: 170,
          y: 595,
          colorName: "Green",
          colorHex: "#22c55e",
          acceptAngle: 0,
          tolerance: 1.0,
          label: "Green Lock",
          sequenceOrder: 3,
          requiresLock: "Yellow Lock",
          requiresSplitter: true,
        },
        {
          x: 1110,
          y: 595,
          colorName: "Blue",
          colorHex: "#3b82f6",
          acceptAngle: Math.PI,
          tolerance: 1.0,
          label: "Blue Lock",
          sequenceOrder: 4,
          requiresLock: "Green Lock",
          minBounces: 1,
        },
      ],
      showTutorial: false,
    },
    {
      level: 6,
      objective: "Final Tapestry: Master all 5 sequential locks under moving warp thread pressure!",
      timeLimit: 210,
      hasFloorObstacles: false,
      spectroscope: {
        x: 612,
        y: 350,
        bands: [
          { name: "Red", color: "#ef4444", absorption: 0.34 },
          { name: "Yellow", color: "#facc15", absorption: 0.46 },
          { name: "Green", color: "#22c55e", absorption: 0.56 },
          { name: "Blue", color: "#3b82f6", absorption: 0.66 },
          { name: "Violet", color: "#8b5cf6", absorption: 0.76 },
        ],
      },
      extraSpectroscopes: [
        {
          x: 235,
          y: 350,
          angle: -0.32,
          bands: [
            { name: "Red", color: "#ef4444", absorption: 0.45 },
            { name: "Violet", color: "#8b5cf6", absorption: 0.62 },
          ],
        },
      ],
      bumpers: [
        [210, 205, 330, 240, "lvl6-bumper-nw"],
        [950, 240, 1070, 205, "lvl6-bumper-ne"],
        [1105, 340, 1135, 495, "lvl6-bumper-e"],
        [945, 605, 1070, 555, "lvl6-bumper-se"],
        [210, 555, 335, 605, "lvl6-bumper-sw"],
        [140, 340, 170, 495, "lvl6-bumper-w"],
      ],
      tangledThreads: [
        [425, 240, 425, 385, "#d8c7af", { dx: 0, dy: 75, speed: 1.65, phase: 0 }],
        [855, 240, 855, 385, "#d8c7af", { dx: 0, dy: 75, speed: 1.65, phase: Math.PI }],
        [510, 230, 770, 230, "#c9a67c", { dx: 65, dy: 0, speed: 1.45, phase: 0.6 }],
        [510, 525, 770, 525, "#c9a67c", { dx: -65, dy: 0, speed: 1.45, phase: 2.1 }],
        [585, 415, 695, 470, "#b89c7d", { dx: 0, dy: -45, speed: 1.8, phase: 1.2 }],
      ],
      splitters: [
        { x: 350, y: 340, radius: 22, splitAngle: 0.54, label: "lvl6-splitter-w" },
        { x: 930, y: 340, radius: 22, splitAngle: 0.54, label: "lvl6-splitter-e" },
        { x: 640, y: 585, radius: 22, splitAngle: 0.58, label: "lvl6-splitter-s" },
      ],
      locks: [
        {
          x: 165,
          y: 255,
          colorName: "Red",
          colorHex: "#ef4444",
          acceptAngle: Math.PI / 2,
          tolerance: 0.98,
          label: "Red Lock",
          sequenceOrder: 1,
          minBounces: 1,
        },
        {
          x: 1115,
          y: 255,
          colorName: "Yellow",
          colorHex: "#facc15",
          acceptAngle: Math.PI / 2,
          tolerance: 0.98,
          label: "Yellow Lock",
          sequenceOrder: 2,
          requiresLock: "Red Lock",
          minBounces: 1,
        },
        {
          x: 165,
          y: 595,
          colorName: "Green",
          colorHex: "#22c55e",
          acceptAngle: 0,
          tolerance: 0.98,
          label: "Green Lock",
          sequenceOrder: 3,
          requiresLock: "Yellow Lock",
          requiresSplitter: true,
        },
        {
          x: 1115,
          y: 595,
          colorName: "Blue",
          colorHex: "#3b82f6",
          acceptAngle: Math.PI,
          tolerance: 0.98,
          label: "Blue Lock",
          sequenceOrder: 4,
          requiresLock: "Green Lock",
          minBounces: 1,
        },
        {
          x: 640,
          y: 215,
          colorName: "Violet",
          colorHex: "#8b5cf6",
          acceptAngle: Math.PI / 2,
          tolerance: 0.98,
          label: "Violet Lock",
          sequenceOrder: 5,
          requiresLock: "Blue Lock",
          requiresSplitter: true,
        },
      ],
      showTutorial: false,
    },
  ];

  /**
   * Main gameplay scene loading the active level config.
   */
  class PlayScene extends Scene {
    enter(game, params = {}) {
      const levelNumber = params.level || game.currentLevel || 1;
      const cfg =
        LEVEL_CONFIGS.find((l) => l.level === levelNumber) || LEVEL_CONFIGS[0];

      game.currentLevel = cfg.level;
      this.config = cfg;
      this.elapsedTime = 0;
      this.syncClock = 0; // shared clock synchronizing all animated warp threads
      this.interruptionTimer = 0; // brief flash when a beam is interrupted by a thread
      this.interruptionCount = 0;
      this.retryCooldown = 0;
      this.level = cfg.level;
      this.objective = cfg.objective;
      this.timeLimit = cfg.timeLimit;
      this.allUnlocked = false;
      this.failed = false;
      this.completionTime = null;
      this.completionAnimTime = 0;
      game.effects.clearParticles();
      game.effects.triggerTransition();

      this.environment = new TapestryEnvironment(LOGICAL_WIDTH, LOGICAL_HEIGHT);
      if (!cfg.hasFloorObstacles) {
        this.environment.colliders = this.environment.colliders.filter((c) =>
          c.label.endsWith("-wall")
        );
      }

      this.beamEngine = new LightBeamEngine();
      this.beamEngine.setEnvironmentColliders(this.environment.colliders);

      // Angled reflective bumpers
      this.bumpers = cfg.bumpers.map(
        ([x1, y1, x2, y2, label]) => new AngledBumperWall(x1, y1, x2, y2, label)
      );
      for (const bumper of this.bumpers) {
        this.beamEngine.addBumper(bumper);
      }

      // Static & animated tangled warp thread blockers (clip light beams)
      this.tangledThreads = cfg.tangledThreads.map(
        ([x1, y1, x2, y2, color, motion]) =>
          new TangledWarpThread(x1, y1, x2, y2, color, motion)
      );
      for (const thread of this.tangledThreads) {
        this.beamEngine.segments.push(thread.toSegment());
      }

      // Beam splitters (divide incoming beams into multiple simultaneous rays)
      this.splitters = (cfg.splitters || []).map((s) => new BeamSplitter(s));
      this.beamEngine.setSplitters(this.splitters);

      // Elemental locks
      this.locks = cfg.locks.map((lockCfg) => new ElementalLock(lockCfg));
      this.beamEngine.setLocks(this.locks);

      // Spectroscope
      this.spectroscope = new ShuttleSpectroscope(
        cfg.spectroscope.x,
        cfg.spectroscope.y,
        cfg.spectroscope.bands
      );

      // Optional auxiliary spectroscopes for multi-spectroscope layouts
      this.extraSpectroscopes = (cfg.extraSpectroscopes || []).map((s) => {
        const extra = new ShuttleSpectroscope(s.x, s.y, s.bands);
        extra.angle = s.angle || 0;
        return extra;
      });
    }

    update(dt, game) {
      if (!this.allUnlocked && !this.failed) {
        this.elapsedTime += dt;
        this.syncClock += dt;
        if (this.elapsedTime >= this.timeLimit) {
          this.failed = true;
          this.retryCooldown = 3.0;
          game.audio.playFailureEffect();
        }
      } else if (this.allUnlocked) {
        this.completionAnimTime += dt;
      } else if (this.failed && this.retryCooldown > 0) {
        this.retryCooldown = Math.max(0, this.retryCooldown - dt);
      }

      this.interruptionTimer = Math.max(0, this.interruptionTimer - dt);

      this.environment.update(dt);
      for (const bumper of this.bumpers) {
        bumper.update(dt);
      }
      for (const splitter of this.splitters) {
        splitter.update(dt);
      }
      for (const thread of this.tangledThreads) {
        thread.beginFrame();
      }
      this.spectroscope.update(dt, game, this.environment);
      for (const thread of this.tangledThreads) {
        thread.resolveEntityCollision(this.spectroscope, 24);
      }
      this.spectroscope.updateBeams(this.beamEngine);
      for (const extra of this.extraSpectroscopes) {
        // Trace extra spectroscope beams without clearing the primary beams
        const cx = extra.centerX;
        const cy = extra.centerY;
        const count = extra.bands.length;
        const halfSpread = extra.spreadAngle / 2;
        for (let i = 0; i < count; i += 1) {
          const band = extra.bands[i];
          const t = count === 1 ? 0.5 : i / (count - 1);
          const angle = extra.angle - halfSpread + t * extra.spreadAngle;
          this.beamEngine.traceBeam({
            originX: cx,
            originY: cy,
            angle,
            color: band.color,
            width: 3,
            maxLength: 1800,
            maxBounces: 6,
            alpha: 0.78,
            id: band.name,
          });
        }
      }

      // Detect beam interruption by animated or static tangled threads
      let anyBlocked = false;
      for (const thread of this.tangledThreads) {
        if (thread.blockedThisFrame) anyBlocked = true;
        thread.update(dt, this.syncClock);
      }
      if (anyBlocked && this.locks.some((l) => !l.unlocked && l.charge > 0.05)) {
        if (this.interruptionTimer <= 0) {
          this.interruptionCount += 1;
          game.effects.shake(4, 0.14);
          game.audio.playInterruption();
        }
        this.interruptionTimer = 0.6;
      }

      // Emit reflection sparks & subtle chimes on bumper hits
      for (const hit of this.beamEngine.hits) {
        if (hit.segment.reflective && Math.random() < 0.18) {
          game.effects.spawnSpark(hit.x, hit.y, hit.color);
          game.audio.playReflection();
        }
      }

      let unlockedCount = 0;
      for (const lock of this.locks) {
        const wasUnlocked = lock.unlocked;
        lock.update(dt);
        if (!wasUnlocked && lock.unlocked) {
          game.effects.shake(6, 0.22);
          game.audio.playLockUnlock();
        }
        if (lock.unlocked) unlockedCount += 1;
      }

      if (!this.allUnlocked && !this.failed && unlockedCount === this.locks.length) {
        this.allUnlocked = true;
        this.completionTime = this.elapsedTime;
        game.effects.spawnVictoryConfetti(LOGICAL_WIDTH);
        game.effects.shake(8, 0.3);
        game.audio.playVictoryMusic();
      }
    }

    renderTutorialHints(ctx) {
      if (this.allUnlocked || !this.config.showTutorial) return;

      ctx.save();
      ctx.font = "600 14px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const drawHintPill = (text, x, y) => {
        const padX = 12;
        const w = ctx.measureText(text).width + padX * 2;
        const h = 26;
        ctx.fillStyle = "rgba(31, 22, 16, 0.78)";
        ctx.strokeStyle = "rgba(217, 169, 89, 0.5)";
        ctx.lineWidth = 1.2;
        Utils.drawRoundRect(ctx, x - w / 2, y - h / 2, w, h, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#f4d38c";
        ctx.fillText(text, x, y + 0.5);
      };

      drawHintPill("1. Aim beam at the bumper", 870, 200);
      drawHintPill("2. Reflect Red into the Lock", 640, 622);

      // Subtle dashed guide arrow from bumper toward lock
      ctx.strokeStyle = "rgba(244, 211, 140, 0.28)";
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(845, 300);
      ctx.lineTo(665, 525);
      ctx.stroke();

      ctx.restore();
    }

    renderCompletionAnimation(ctx) {
      if (!this.allUnlocked) return;

      const t = this.completionAnimTime;
      const lock = this.locks[0];
      const pulseRadius = 32 + ((t * 110) % 160);
      const alpha = Math.max(0, 1 - pulseRadius / 192);

      ctx.save();
      // Expanding golden wave ring centered on the unlocked lock
      ctx.strokeStyle = `rgba(250, 204, 21, ${alpha * 0.85})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(lock.x, lock.y, pulseRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    render(renderer, game) {
      const ctx = renderer.ctx;

      ctx.save();
      game.effects.applyCameraShake(ctx);

      // 1. Render tapestry weaving loft environment
      this.environment.render(ctx);

      // 2. Render tutorial hints (under beams so beams stay crisp)
      this.renderTutorialHints(ctx);

      // 3. Render static tangled warp thread blockers
      for (const thread of this.tangledThreads) {
        thread.render(ctx);
      }

      // 4. Render angled reflective bumper walls
      for (const bumper of this.bumpers) {
        bumper.render(ctx);
      }

      // 4. Render incoming white light & dynamic reflected colored beams
      this.spectroscope.renderLight(ctx, this.beamEngine);

      // 4.5. Render beam splitters
      for (const splitter of this.splitters) {
        splitter.render(ctx);
      }

      // 5. Render elemental lock & completion ring
      for (const lock of this.locks) {
        lock.render(ctx);
      }
      this.renderCompletionAnimation(ctx);

      // 6. Render shuttle spectroscope housing (+ auxiliary spectroscopes)
      this.spectroscope.renderBody(ctx);
      for (const extra of this.extraSpectroscopes) {
        extra.renderBody(ctx);
      }

      // 7. Visual interruption warning indicator
      if (this.interruptionTimer > 0 && !this.allUnlocked && !this.failed) {
        renderer.drawText(
          "Beam Interrupted by Warp Thread!",
          LOGICAL_WIDTH / 2,
          96,
          {
            color: "#fca5a5",
            font: "700 18px system-ui, sans-serif",
          }
        );
      }

      // 8. Draw subtle aiming reticle + ambient lighting + particles
      ctx.strokeStyle = "rgba(245, 239, 226, 0.7)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(game.input.mouse.x, game.input.mouse.y, 9, 0, Math.PI * 2);
      ctx.stroke();

      game.effects.renderAmbientLighting(ctx, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      game.effects.renderParticles(ctx);

      ctx.restore();

      // Smooth fade-in scene transition overlay
      game.effects.renderTransition(ctx, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      // 8. Pause canvas dim overlay
      if (game.state === GameState.PAUSED) {
        renderer.drawOverlay();
        renderer.drawText("PAUSED", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 12, {
          font: "700 42px system-ui, sans-serif",
        });
        renderer.drawText(
          "Press P / Esc to Resume",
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
      this.input = new InputManager(canvas, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      this.audio = new AudioManager();
      this.assets = new AssetManager();
      this.scenes = new SceneManager();
      this.hud = new HUDManager(this);
      this.effects = new EffectsManager();

      this.state = GameState.MENU;
      this.currentLevel = 1;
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
      this.hud.init();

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

    nextLevel() {
      const next = this.currentLevel + 1;
      if (next <= LEVEL_CONFIGS.length) {
        this.currentLevel = next;
        this.setState(GameState.PLAYING);
        this.scenes.switchTo(GameState.PLAYING, this, { level: next });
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
      if (this.input.wasPressed("KeyM")) {
        const muted = this.audio.toggleMute();
        if (this.hud.muteBtn) this.hud.muteBtn.textContent = muted ? "🔇" : "🔊";
      }
      if (this.input.wasPressed("KeyN") && this.scenes.currentScene?.allUnlocked) {
        this.nextLevel();
      }
      if (this.input.wasPressed("Digit1")) {
        this.currentLevel = 1;
        this.setState(GameState.PLAYING);
        this.scenes.switchTo(GameState.PLAYING, this, { level: 1 });
      }
      if (this.input.wasPressed("Digit2")) {
        this.currentLevel = 2;
        this.setState(GameState.PLAYING);
        this.scenes.switchTo(GameState.PLAYING, this, { level: 2 });
      }
      if (this.input.wasPressed("Digit3")) {
        this.currentLevel = 3;
        this.setState(GameState.PLAYING);
        this.scenes.switchTo(GameState.PLAYING, this, { level: 3 });
      }
      if (this.input.wasPressed("Digit4")) {
        this.currentLevel = 4;
        this.setState(GameState.PLAYING);
        this.scenes.switchTo(GameState.PLAYING, this, { level: 4 });
      }
      if (this.input.wasPressed("Digit5")) {
        this.currentLevel = 5;
        this.setState(GameState.PLAYING);
        this.scenes.switchTo(GameState.PLAYING, this, { level: 5 });
      }
      if (this.input.wasPressed("Digit6")) {
        this.currentLevel = 6;
        this.setState(GameState.PLAYING);
        this.scenes.switchTo(GameState.PLAYING, this, { level: 6 });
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
        this.effects.update(dt);
      }

      this.input.update(dt);
    }

    render() {
      this.renderer.render(this);

      const scene = this.scenes.currentScene;
      if (this.state === GameState.PLAYING || this.state === GameState.PAUSED) {
        this.hud.setMenuVisible(false);
        const unlockedCount = scene?.locks ? scene.locks.filter((l) => l.unlocked).length : 0;
        const totalLocks = scene?.locks ? scene.locks.length : 0;
        this.hud.update({
          visible: true,
          level: scene?.level ?? 1,
          objective: scene?.objective ?? "",
          unlockedCount,
          totalLocks,
          elapsedTime: scene?.elapsedTime ?? 0,
          paused: this.state === GameState.PAUSED,
          success: Boolean(scene?.allUnlocked),
          failure: Boolean(scene?.failed),
          hasNextLevel: this.currentLevel < LEVEL_CONFIGS.length,
          successMessage: scene?.allUnlocked
            ? `Completed in ${Utils.formatTime(scene.completionTime)}!`
            : "",
          failureMessage: "Time ran out before all elemental locks were unlocked.",
        });
      } else {
        this.hud.setVisible(false);
        this.hud.setMenuVisible(true);
      }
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
