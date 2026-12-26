import { Stage3D } from './stage3d.js?v=2';
import { AudioEngine } from './audio.js?v=3';

const LEVEL_CONFIG = {
    1: {
        name: '花園漫步',
        targetName: '向日葵',
        targetTimeout: 10000,
        decoyTimeout: 3500
    },
    2: {
        name: '中速漂流',
        targetName: '小丑魚',
        targetTimeout: 7500,
        decoyTimeout: 3500
    },
    3: {
        name: '快速飛行',
        targetName: '火箭',
        targetTimeout: 7000,
        decoyTimeout: 3500
    }
};

const MILESTONE_PHRASES = [
    '做得好！',
    '好叻呀！',
    '真係好反應！',
    '繼續加油！',
    '太棒了！'
];

class CognitiveGameApp {
    constructor() {
        this.canvas = document.getElementById('stage-canvas');
        this.startScreen = document.getElementById('start-screen');
        this.gameScreen = document.getElementById('game-screen');
        this.startBtn = document.getElementById('start-btn');
        this.stopBtn = document.getElementById('stop-btn');
        this.muteBtn = document.getElementById('mute-btn');
        this.muteStartBtn = document.getElementById('mute-start-btn');
        this.hintImg = document.getElementById('hint-img');
        this.hintName = document.getElementById('hint-name');
        this.scoreVal = document.getElementById('score-val');
        this.streakVal = document.getElementById('streak-val');
        this.milestoneMsg = document.getElementById('milestone-msg');
        this.feedbackLayer = document.getElementById('feedback-layer');
        this.levelInputs = Array.from(document.querySelectorAll('input[name="level"]'));

        this.stage = new Stage3D(this.canvas);
        this.audio = new AudioEngine();

        this.isPlaying = false;
        this.currentLevel = 1;
        this.score = 0;
        this.streak = 0;
        this.attemptsInRound = 0;
        this.nextDecoyAt = 0;
        this.isDecoyActive = false;

        this.targetTimer = null;
        this.respawnTimer = null;
        this.milestoneTimer = null;

        this._applyThumbnails();
        this._bindEvents();
        this._updateMuteButtons();
    }

    _applyThumbnails() {
        const thumbs = this.stage.getThumbnails();
        for (const level of [1, 2, 3]) {
            const previewImg = document.getElementById(`preview-lvl${level}`);
            if (previewImg && thumbs[level]) {
                previewImg.src = thumbs[level];
            }
        }
        this.hintImg.src = thumbs[1] || '';
    }

    _bindEvents() {
        // Switching level on start screen previews that 3D world immediately
        this.levelInputs.forEach(input => {
            input.addEventListener('change', () => {
                if (input.checked) {
                    const lvl = Number(input.value);
                    this.currentLevel = lvl;
                    this.stage.setWorld(lvl);
                    this._updateThemeClass(lvl);
                }
            });
        });

        this.startBtn.addEventListener('click', () => this.startGame());
        this.stopBtn.addEventListener('click', () => this.stopGame());

        const handleMuteToggle = (e) => {
            e.stopPropagation();
            this.audio.toggleMute();
            this._updateMuteButtons();
        };
        this.muteBtn.addEventListener('click', handleMuteToggle);
        this.muteStartBtn.addEventListener('click', handleMuteToggle);

        // Direct pointerdown on the game screen for zero-delay tablet/iPad touch
        this.gameScreen.addEventListener('pointerdown', (e) => this._handlePointerDown(e));
    }

    _updateThemeClass(level) {
        document.body.classList.remove('theme-1', 'theme-2', 'theme-3');
        document.body.classList.add(`theme-${level}`);
    }

    _updateMuteButtons() {
        const muted = this.audio.isMuted();
        const label = muted ? '🔇 已靜音' : '🔊 音效開';
        const aria = muted ? '開啟音效' : '靜音';
        [this.muteBtn, this.muteStartBtn].forEach(btn => {
            if (!btn) return;
            btn.textContent = label;
            btn.setAttribute('aria-label', aria);
            btn.classList.toggle('is-muted', muted);
        });
    }

    _scheduleNextDecoy() {
        this.nextDecoyAt = this.attemptsInRound + Math.floor(Math.random() * 5) + 3;
    }

    _clearTimers() {
        clearTimeout(this.targetTimer);
        clearTimeout(this.respawnTimer);
        this.targetTimer = null;
        this.respawnTimer = null;
    }

    startGame() {
        this.audio.unlock();
        const checked = this.levelInputs.find(i => i.checked);
        this.currentLevel = checked ? Number(checked.value) : 1;

        const cfg = LEVEL_CONFIG[this.currentLevel];
        const thumbs = this.stage.getThumbnails();
        this.hintImg.src = thumbs[this.currentLevel] || '';
        this.hintName.textContent = cfg.targetName;

        this.stage.setWorld(this.currentLevel);
        this._updateThemeClass(this.currentLevel);

        this.startScreen.classList.add('hidden');
        this.gameScreen.classList.remove('hidden');

        this.isPlaying = true;
        this.score = 0;
        this.streak = 0;
        this.attemptsInRound = 0;
        this._scheduleNextDecoy();
        this._updateHud();

        this._spawnNext();
    }

    stopGame() {
        this.isPlaying = false;
        this._clearTimers();
        this.stage.clearActiveObject();
        this.feedbackLayer.innerHTML = '';
        this.milestoneMsg.classList.remove('show');

        this.gameScreen.classList.add('hidden');
        this.startScreen.classList.remove('hidden');
    }

    _updateHud() {
        this.scoreVal.textContent = String(this.score);
        this.streakVal.textContent = String(this.streak);
    }

    _spawnNext() {
        if (!this.isPlaying) return;
        this._clearTimers();

        this.attemptsInRound++;
        this.isDecoyActive = (this.attemptsInRound === this.nextDecoyAt);
        if (this.isDecoyActive) {
            this._scheduleNextDecoy();
        }

        this.stage.spawnObject(this.currentLevel, this.isDecoyActive);

        const cfg = LEVEL_CONFIG[this.currentLevel];
        const timeLimit = this.isDecoyActive ? cfg.decoyTimeout : cfg.targetTimeout;
        this.targetTimer = setTimeout(() => this._handleTimeout(), timeLimit);
    }

    _handlePointerDown(e) {
        if (!this.isPlaying) return;
        // Ignore secondary palm / multi-finger contacts common on tablets
        if (e.isPrimary === false) return;
        // Ignore taps on HUD controls
        if (e.target.closest('#stop-btn, #mute-btn, #hud')) return;

        e.preventDefault();
        this.audio.unlock();

        const result = this.stage.checkHit(e.clientX, e.clientY);

        if (result.hit) {
            if (result.isDecoy) {
                // Gently remind elderly patient not to tap the decoy
                this._handleMistake(result.screenPos, '唔好撳呢個呀', true);
            } else {
                this._handleSuccess(result.screenPos, false);
            }
        } else {
            // Missed tap on empty background — very gentle, zero punishment
            this._handleMistake({ x: e.clientX, y: e.clientY }, null, false);
        }
    }

    _handleTimeout() {
        if (!this.isPlaying) return;

        if (this.isDecoyActive) {
            // Patient successfully resisted tapping the decoy!
            const pos = this.stage.getActiveScreenPos();
            this._handleSuccess(pos, true);
        } else {
            // Target timed out calmly without harsh buzzer
            this.streak = 0;
            this._updateHud();
            this.stage.clearActiveObject();
            this.respawnTimer = setTimeout(() => this._spawnNext(), 500);
        }
    }

    _handleSuccess(screenPos, wasIgnoredDecoy) {
        this._clearTimers();

        this.score++;
        this.streak++;
        this._updateHud();

        // Warm pop pulse on score counter
        this.scoreVal.classList.remove('bump');
        void this.scoreVal.offsetWidth;
        this.scoreVal.classList.add('bump');

        if (wasIgnoredDecoy) {
            this.stage.playDecoySuccessExit();
            this._showFloatingText(screenPos.x, screenPos.y, '忍得好！+1', 'praise');
        } else {
            this.stage.playHitExit();
            this._showFloatingText(screenPos.x, screenPos.y, '+1', 'score');
        }

        if (this.streak > 0 && this.streak % 5 === 0) {
            this.audio.playMilestone();
            this.stage.triggerComboFlourish();
            const phrase = MILESTONE_PHRASES[((this.streak / 5) - 1) % MILESTONE_PHRASES.length];
            this._showMilestone(`${phrase} 連續 ${this.streak} 次`);
        } else {
            this.audio.playSuccess(this.streak);
        }

        if (navigator.vibrate) {
            navigator.vibrate(35);
        }

        const nextDelay = wasIgnoredDecoy ? 550 : 500;
        this.respawnTimer = setTimeout(() => this._spawnNext(), nextDelay);
    }

    _handleMistake(screenPos, hintText, tappedDecoy) {
        this.streak = 0;
        this._updateHud();
        this.audio.playGentleMiss();

        if (tappedDecoy) {
            this.stage.playGentleDecoyWobble();
            if (hintText) {
                this._showFloatingText(screenPos.x, screenPos.y - 24, hintText, 'gentle');
            }
        }
    }

    _showFloatingText(x, y, text, variant = 'score') {
        const el = document.createElement('div');
        el.className = `float-pop float-${variant}`;
        el.textContent = text;
        // Clamp neatly inside viewport so text is never cut off
        const safeX = Math.max(90, Math.min(window.innerWidth - 90, x));
        const safeY = Math.max(110, Math.min(window.innerHeight - 90, y));
        el.style.left = `${safeX}px`;
        el.style.top = `${safeY}px`;
        this.feedbackLayer.appendChild(el);
        setTimeout(() => el.remove(), 950);
    }

    _showMilestone(text) {
        clearTimeout(this.milestoneTimer);
        this.milestoneMsg.textContent = text;
        this.milestoneMsg.classList.add('show');
        this.milestoneTimer = setTimeout(() => {
            this.milestoneMsg.classList.remove('show');
        }, 1500);
    }
}

window.addEventListener('DOMContentLoaded', () => {
    new CognitiveGameApp();
});
