document.addEventListener('DOMContentLoaded', () => {
    // --- DOM Elements ---
    const gridContainer = document.getElementById('grid-container');
    const gridSizeSelect = document.getElementById('grid-size');
    const difficultySelect = document.getElementById('difficulty');
    const btnStart = document.getElementById('btn-start');
    const btnReset = document.getElementById('btn-reset');
    const btnStats = document.getElementById('btn-stats');
    
    // Info Panel
    const nextTargetEl = document.getElementById('next-target');
    const timerEl = document.getElementById('timer');
    const bestTimeEl = document.getElementById('best-time');
    const bestContextEl = document.getElementById('best-context');
    
    // Modals
    const modalOverlay = document.getElementById('modal-overlay');
    const modalGameOver = document.getElementById('modal-game-over');
    const modalStats = document.getElementById('modal-stats');
    const finalTimeEl = document.getElementById('final-time');
    const newBestBadge = document.getElementById('new-best-badge');
    const btnPlayAgain = document.getElementById('btn-play-again');
    const btnCloseStats = document.getElementById('btn-close-stats');
    const statsContainer = document.getElementById('stats-container');

    // --- State Variables ---
    let currentGridSize = 5;
    let currentDifficulty = 'easy';
    let maxNumber = 25;
    let nextExpectedNumber = 1;
    let isPlaying = false;
    
    // Timer
    let startTime = 0;
    let timerInterval = null;
    let latestTime = 0;

    // --- Initialization ---
    init();

    function init() {
        bindEvents();
        loadSettings();
        buildGrid();
        updateBestScoreDisplay();
    }

    function bindEvents() {
        btnStart.addEventListener('click', startGame);
        btnReset.addEventListener('click', () => resetGame(false));
        gridSizeSelect.addEventListener('change', handleSettingsChange);
        difficultySelect.addEventListener('change', handleSettingsChange);
        btnPlayAgain.addEventListener('click', hideModalAndRestart);
        
        btnStats.addEventListener('click', showStatsModal);
        btnCloseStats.addEventListener('click', closeModal);
        
        // Use event delegation for grid items
        gridContainer.addEventListener('mousedown', handleCellClick);
        gridContainer.addEventListener('touchstart', handleCellClick, {passive: false});
    }

    function loadSettings() {
        currentGridSize = parseInt(gridSizeSelect.value, 10);
        currentDifficulty = difficultySelect.value;
        maxNumber = currentGridSize * currentGridSize;
        updateBestContextStr();
    }

    function handleSettingsChange() {
        if (isPlaying) resetGame(false);
        loadSettings();
        buildGrid();
        updateBestScoreDisplay();
    }

    // --- Grid Logic ---
    function buildGrid() {
        gridContainer.innerHTML = '';
        gridContainer.style.setProperty('--grid-size', currentGridSize);
        
        const numbers = Array.from({length: maxNumber}, (_, i) => i + 1);
        shuffleArray(numbers);
        
        const fragment = document.createDocumentFragment();
        
        numbers.forEach(num => {
            const cell = document.createElement('div');
            cell.classList.add('grid-item');
            cell.textContent = num;
            cell.dataset.val = num;
            fragment.appendChild(cell);
        });
        
        gridContainer.appendChild(fragment);
    }

    // Fisher-Yates Shuffle
    function shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
    }

    // --- Game Logic ---
    function startGame(rebuildGrid = true) {
        if (isPlaying) return;
        
        resetGame(false, false); // Light reset without touching UI unnecessarily
        if (rebuildGrid) {
            buildGrid(); // Regenerate grid
        }
        isPlaying = true;
        
        nextTargetEl.textContent = nextExpectedNumber;
        btnStart.disabled = true;
        gridSizeSelect.disabled = true;
        difficultySelect.disabled = true;
        gridContainer.style.opacity = '1';
    }

    function resetGame(reshufflePenalty = false, rebuild = true) {
        stopTimer();
        timerEl.textContent = '0.00s';
        isPlaying = false;
        nextExpectedNumber = 1;
        nextTargetEl.textContent = nextExpectedNumber;
        btnStart.disabled = false;
        gridSizeSelect.disabled = false;
        difficultySelect.disabled = false;
        
        if (rebuild) {
            buildGrid();
        }

        if (reshufflePenalty) {
            startGame(true);
        }
    }

    function handleCellClick(e) {
        if (!isPlaying && e.target.classList.contains('grid-item')) {
            startGame(false);
        }

        const cell = e.target;
        if (!cell.classList.contains('grid-item') || cell.classList.contains('solved')) {
            return;
        }

        const clickedNum = parseInt(cell.dataset.val, 10);

        if (clickedNum === nextExpectedNumber) {
            // CORRECT
            if (nextExpectedNumber === 1 && !timerInterval) {
                startTimer();
            }

            animateCell(cell, 'correct-anim');
            cell.classList.add('solved');
            
            if (nextExpectedNumber === maxNumber) {
                handleWin();
            } else {
                nextExpectedNumber++;
                nextTargetEl.textContent = nextExpectedNumber;
            }
        } else {
            // INCORRECT
            animateCell(cell, 'wrong-anim');
            
            if (currentDifficulty === 'hard') {
                // Hard Mode Penalty: Reset timer, reshuffle, keep playing
                setTimeout(() => {
                    resetGame(true);
                }, 200); 
            }
        }
    }
    
    function animateCell(cell, animClass) {
        cell.classList.add(animClass);
        setTimeout(() => {
            cell.classList.remove(animClass);
        }, 300);
    }

    function handleWin() {
        if (timerInterval) {
            latestTime = performance.now() - startTime;
            stopTimer();
        }
        isPlaying = false;
        const finalFormatted = (latestTime / 1000).toFixed(2);
        
        btnStart.disabled = false;
        gridSizeSelect.disabled = false;
        difficultySelect.disabled = false;

        const isNewBest = saveScore(latestTime, currentDifficulty, currentGridSize);
        
        finalTimeEl.textContent = `${finalFormatted}s`;
        if (isNewBest) {
            newBestBadge.classList.remove('hidden');
        } else {
            newBestBadge.classList.add('hidden');
        }
        updateBestScoreDisplay();
        
        modalGameOver.classList.remove('hidden');
        modalOverlay.classList.remove('hidden');
    }

    // --- Timer Logic ---
    function startTimer() {
        stopTimer();
        startTime = performance.now();
        
        const tick = (timestamp) => {
            latestTime = timestamp - startTime;
            timerEl.textContent = (latestTime / 1000).toFixed(2) + 's';
            timerInterval = requestAnimationFrame(tick);
        };
        timerInterval = requestAnimationFrame(tick);
    }

    function stopTimer() {
        if (timerInterval) {
            cancelAnimationFrame(timerInterval);
            timerInterval = null;
        }
    }

    // --- Storage & Stats ---
    function getScores() {
        const data = localStorage.getItem('schulte_scores');
        return data ? JSON.parse(data) : { easy: {}, hard: {} };
    }

    function saveScore(timeMs, difficulty, size) {
        const scores = getScores();
        const prevBest = scores[difficulty][`${size}x${size}`];
        
        if (!prevBest || timeMs < prevBest) {
            scores[difficulty][`${size}x${size}`] = timeMs;
            localStorage.setItem('schulte_scores', JSON.stringify(scores));
            return true; // Is new best
        }
        return false;
    }

    function updateBestContextStr() {
        const diffStr = currentDifficulty === 'easy' ? 'Easy' : 'Hard';
        bestContextEl.textContent = `${currentGridSize}x${currentGridSize} ${diffStr}`;
    }

    function updateBestScoreDisplay() {
        const scores = getScores();
        const bestTime = scores[currentDifficulty][`${currentGridSize}x${currentGridSize}`];
        
        if (bestTime) {
            bestTimeEl.textContent = (bestTime / 1000).toFixed(2) + 's';
        } else {
            bestTimeEl.textContent = '--';
        }
    }

    // --- Modal Logic ---
    function hideModalAndRestart() {
        closeModal();
        let oldDiff = currentDifficulty;
        resetGame(false, true);
        // Do not auto-start after "Play Again" unless we want to, wait, "Play Again" implies starting.
        startGame();
    }

    function closeModal() {
        modalOverlay.classList.add('hidden');
        modalGameOver.classList.add('hidden');
        modalStats.classList.add('hidden');
    }

    function showStatsModal() {
        updateStatsView();
        modalStats.classList.remove('hidden');
        modalOverlay.classList.remove('hidden');
    }

    function updateStatsView() {
        const scores = getScores();
        statsContainer.innerHTML = '';
        
        ['easy', 'hard'].forEach(diff => {
            const keys = Object.keys(scores[diff] || {}).sort();
            
            const group = document.createElement('div');
            group.classList.add('stat-group');
            
            const title = document.createElement('h3');
            title.textContent = diff === 'easy' ? 'Easy Mode' : 'Hard Mode';
            group.appendChild(title);
            
            if (keys.length === 0) {
                const empty = document.createElement('div');
                empty.classList.add('stat-row');
                empty.style.color = 'var(--text-secondary)';
                empty.textContent = 'No scores yet';
                group.appendChild(empty);
            } else {
                keys.forEach(k => {
                    const row = document.createElement('div');
                    row.classList.add('stat-row');
                    
                    const sizeSpan = document.createElement('span');
                    sizeSpan.textContent = `Grid ${k}`;
                    
                    const timeSpan = document.createElement('span');
                    timeSpan.classList.add('highlight');
                    timeSpan.textContent = (scores[diff][k] / 1000).toFixed(2) + 's';
                    
                    row.appendChild(sizeSpan);
                    row.appendChild(timeSpan);
                    group.appendChild(row);
                });
            }
            
            statsContainer.appendChild(group);
        });
    }
});
