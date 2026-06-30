// ==========================================
// CONSTANTS
// ==========================================
const BOARD_SIZE = 9;
const EMPTY = '';
const PLAYER = 'X';
const AI = 'O';
const CENTER = 4;
const THINKING_DELAY = 300;
const MODAL_DELAY = 600;

const WINNING_CONDITIONS = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
];

const AUDIO_CONFIG = {
    click: { freq: 800, duration: 100, volume: 0.2 },
    win: [
        { freq: 523, delay: 0 },
        { freq: 659, delay: 150 },
        { freq: 784, delay: 300 }
    ],
    draw: [
        { freq: 440, delay: 0 },
        { freq: 440, delay: 200 }
    ]
};

// ==========================================
// DOM ELEMENTS
// ==========================================
const DOM = {
    cells: document.querySelectorAll('.cell'),
    status: document.getElementById('status'),
    restart: document.getElementById('restartBtn'),
    playerScore: document.getElementById('playerScore'),
    aiScore: document.getElementById('aiScore'),
    difficulty: document.getElementById('difficultyDropdown'),
    mute: document.getElementById('muteBtn'),
    modal: {
        overlay: document.getElementById('modalOverlay'),
        emoji: document.getElementById('modalEmoji'),
        title: document.getElementById('modalTitle'),
        message: document.getElementById('modalMessage'),
        continue: document.getElementById('modalContinue'),
        reset: document.getElementById('modalReset')
    }
};

// ==========================================
// GAME STATE
// ==========================================
const gameState = {
    board: Array(BOARD_SIZE).fill(EMPTY),
    playerScore: 0,
    aiScore: 0,
    active: true,
    playerTurn: true,
    difficulty: 'impossible',
    soundEnabled: true
};

// ==========================================
// AUDIO SYSTEM
// ==========================================

function playSound(frequency, duration, volume = 0.3, type = 'sine') {
    if (!gameState.soundEnabled) return;
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = frequency;
        osc.type = type;
        const now = ctx.currentTime;
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + duration / 1000);
        osc.start(now);
        osc.stop(now + duration / 1000);
    } catch (e) {}
}

const sound = {
    click: () => playSound(AUDIO_CONFIG.click.freq, AUDIO_CONFIG.click.duration, AUDIO_CONFIG.click.volume),
    win: () => AUDIO_CONFIG.win.forEach(({ freq, delay }) => 
        setTimeout(() => playSound(freq, 150, 0.3, 'sine'), delay)),
    draw: () => AUDIO_CONFIG.draw.forEach(({ freq, delay }) => 
        setTimeout(() => playSound(freq, 200, 0.25, 'sine'), delay))
};

// ==========================================
// CORE GAME LOGIC
// ==========================================

const gameLogic = {
    checkWinner() {
        for (let [a, b, c] of WINNING_CONDITIONS) {
            if (gameState.board[a] && gameState.board[a] === gameState.board[b] && gameState.board[a] === gameState.board[c]) {
                return gameState.board[a];
            }
        }
        return null;
    },

    isFull() {
        return gameState.board.every(cell => cell !== EMPTY);
    },

    getAvailableMoves() {
        return gameState.board
            .map((cell, idx) => cell === EMPTY ? idx : null)
            .filter(idx => idx !== null);
    },

    findWinningMove(player) {
        for (let i = 0; i < BOARD_SIZE; i++) {
            if (gameState.board[i] === EMPTY) {
                gameState.board[i] = player;
                const hasWon = this.checkWinner() === player;
                gameState.board[i] = EMPTY;
                if (hasWon) return i;
            }
        }
        return -1;
    },

    minimax(depth, isMaximizing) {
        const winner = this.checkWinner();
        if (winner === AI) return 10 - depth;
        if (winner === PLAYER) return depth - 10;
        if (this.isFull()) return 0;

        if (isMaximizing) {
            let best = -Infinity;
            for (let i = 0; i < BOARD_SIZE; i++) {
                if (gameState.board[i] === EMPTY) {
                    gameState.board[i] = AI;
                    best = Math.max(best, this.minimax(depth + 1, false));
                    gameState.board[i] = EMPTY;
                }
            }
            return best;
        } else {
            let best = Infinity;
            for (let i = 0; i < BOARD_SIZE; i++) {
                if (gameState.board[i] === EMPTY) {
                    gameState.board[i] = PLAYER;
                    best = Math.min(best, this.minimax(depth + 1, true));
                    gameState.board[i] = EMPTY;
                }
            }
            return best;
        }
    }
};

// ==========================================
// AI STRATEGIES
// ==========================================

const aiStrategies = {
    easy() {
        const moves = gameLogic.getAvailableMoves();
        return moves[Math.floor(Math.random() * moves.length)];
    },

    medium() {
        if (Math.random() < 0.7) {
            let move = gameLogic.findWinningMove(AI);
            if (move !== -1) return move;
            move = gameLogic.findWinningMove(PLAYER);
            if (move !== -1) return move;
            if (gameState.board[CENTER] === EMPTY) return CENTER;
            return this.easy();
        }
        return this.easy();
    },

    impossible() {
        let best = -Infinity;
        let move = -1;
        for (let i = 0; i < BOARD_SIZE; i++) {
            if (gameState.board[i] === EMPTY) {
                gameState.board[i] = AI;
                const score = gameLogic.minimax(0, false);
                gameState.board[i] = EMPTY;
                if (score > best) {
                    best = score;
                    move = i;
                }
            }
        }
        return move;
    }
};

// ==========================================
// UI RENDERING
// ==========================================

const ui = {
    render() {
        DOM.cells.forEach((cell, idx) => {
            cell.textContent = gameState.board[idx];
            cell.className = 'cell';
            if (gameState.board[idx] === PLAYER) cell.classList.add('x');
            else if (gameState.board[idx] === AI) cell.classList.add('o');
            if (!gameState.active || gameState.board[idx] !== EMPTY) cell.classList.add('disabled');
        });
    },

    updateStatus(message) {
        DOM.status.textContent = message;
        DOM.status.classList.remove('winner', 'draw', 'thinking');
    },

    updateScores() {
        DOM.playerScore.textContent = gameState.playerScore;
        DOM.aiScore.textContent = gameState.aiScore;
    },

    highlightWinners() {
        for (let [a, b, c] of WINNING_CONDITIONS) {
            if (gameState.board[a] && gameState.board[a] === gameState.board[b] && gameState.board[a] === gameState.board[c]) {
                [a, b, c].forEach(idx => DOM.cells[idx].classList.add('winner'));
            }
        }
    },

    endGame(message, isWin, outcome) {
        gameState.active = false;
        this.updateStatus(message);
        if (isWin) {
            DOM.status.classList.add('winner');
            this.highlightWinners();
        } else {
            DOM.status.classList.add('draw');
        }
        this.render();
        setTimeout(() => this.showModal(outcome), MODAL_DELAY);
    },

    showModal(outcome) {
        const config = {
            X: { emoji: '🎉', title: 'You Won!', msg: 'Congratulations! You defeated the AI!' },
            O: { emoji: '🤖', title: 'AI Won!', msg: 'The AI outsmarted you! Better luck next time.' },
            draw: { emoji: '🤝', title: "It's a Draw!", msg: 'Great match! You and the AI are equally skilled.' }
        };
        const { emoji, title, msg } = config[outcome];
        DOM.modal.emoji.textContent = emoji;
        DOM.modal.title.textContent = title;
        DOM.modal.message.textContent = msg;
        DOM.modal.overlay.classList.add('show');
    },

    hideModal() {
        DOM.modal.overlay.classList.remove('show');
    },

    reset() {
        gameState.board = Array(BOARD_SIZE).fill(EMPTY);
        gameState.active = true;
        gameState.playerTurn = true;
        this.render();
        this.updateStatus('Your Turn');
    }
};

// ==========================================
// GAME FLOW
// ==========================================

const gameFlow = {
    playerMove(cellIndex) {
        if (!gameState.active || gameState.board[cellIndex] !== EMPTY || !gameState.playerTurn) return;
        
        sound.click();
        gameState.board[cellIndex] = PLAYER;
        gameState.playerTurn = false;
        ui.render();

        if (gameLogic.checkWinner() === PLAYER) {
            gameState.playerScore++;
            ui.updateScores();
            sound.win();
            ui.endGame('You Won! 🎉', true, PLAYER);
            return;
        }

        if (gameLogic.isFull()) {
            sound.draw();
            ui.endGame("It's a Draw!", false, 'draw');
            return;
        }

        this.aiMove();
    },

    aiMove() {
        ui.updateStatus('AI is thinking...');
        DOM.status.classList.add('thinking');

        const strategy = aiStrategies[gameState.difficulty] || aiStrategies.impossible;
        const move = strategy();

        setTimeout(() => {
            sound.click();
            gameState.board[move] = AI;
            ui.render();

            if (gameLogic.checkWinner() === AI) {
                gameState.aiScore++;
                ui.updateScores();
                sound.win();
                ui.endGame('AI Won! 🤖', true, AI);
                return;
            }

            if (gameLogic.isFull()) {
                sound.draw();
                ui.endGame("It's a Draw!", false, 'draw');
                return;
            }

            gameState.playerTurn = true;
            ui.updateStatus('Your Turn');
        }, THINKING_DELAY);
    }
};

// ==========================================
// EVENT HANDLERS
// ==========================================

DOM.cells.forEach(cell => {
    cell.addEventListener('click', (e) => {
        gameFlow.playerMove(parseInt(e.target.dataset.index));
    });
});

DOM.restart.addEventListener('click', () => {
    ui.reset();
});

DOM.difficulty.addEventListener('change', (e) => {
    gameState.difficulty = e.target.value;
    ui.reset();
});

DOM.mute.addEventListener('click', () => {
    gameState.soundEnabled = !gameState.soundEnabled;
    DOM.mute.classList.toggle('muted');
    DOM.mute.textContent = gameState.soundEnabled ? '🔊' : '🔇';
});

DOM.modal.continue.addEventListener('click', () => {
    ui.hideModal();
    ui.reset();
});

DOM.modal.reset.addEventListener('click', () => {
    ui.hideModal();
    gameState.playerScore = 0;
    gameState.aiScore = 0;
    ui.updateScores();
    ui.reset();
});

DOM.modal.overlay.addEventListener('click', (e) => {
    if (e.target === DOM.modal.overlay) {
        DOM.modal.continue.click();
    }
});

ui.reset();
