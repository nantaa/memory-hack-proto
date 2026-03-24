(function () {
    const COLORS = ["red", "blue", "green", "yellow"];

    const state = {
        sequence: [],
        playerInput: [],
        acceptingInput: false,
        round: 0,
        failStreak: 0,
        successStreak: 0,
        firstAnomalyShown: false,
    };

    const tiles = Array.from(document.querySelectorAll(".tile"));
    const startBtn = document.getElementById("startBtn");
    const statusEl = document.getElementById("status");
    const roundInfoEl = document.getElementById("roundInfo");
    const logEl = document.getElementById("log");
    const legendTextEl = document.getElementById("legendText");

    function log(message, type = "system") {
        const line = document.createElement("div");
        line.className = `log-entry ${type}`;
        const timestamp = new Date().toLocaleTimeString();
        line.textContent = `[${timestamp}] ${message}`;
        logEl.prepend(line);
    }

    function updateRoundInfo() {
        roundInfoEl.textContent = `Round: ${state.round} · Fail streak: ${state.failStreak}`;
    }

    function randomColor() {
        return COLORS[Math.floor(Math.random() * COLORS.length)];
    }

    function generatePattern(length) {
        const pattern = [];
        for (let i = 0; i < length; i++) {
            pattern.push(randomColor());
        }
        return pattern;
    }

    function flashTile(color, delayMs) {
        const tile = tiles.find((t) => t.dataset.color === color);
        if (!tile) return;
        setTimeout(() => {
            tile.classList.add("flash");
            setTimeout(() => tile.classList.remove("flash"), 350);
        }, delayMs);
    }

    async function playSequence(pattern) {
        state.acceptingInput = false;
        state.playerInput = [];

        const baseDelay = 550;
        pattern.forEach((color, index) => {
            flashTile(color, index * baseDelay);
        });

        const totalDelay = pattern.length * baseDelay + 300;
        await new Promise((resolve) => setTimeout(resolve, totalDelay));

        state.acceptingInput = true;
        statusEl.textContent = "Your turn. Repeat the sequence.";
    }

    function nextRound() {
        if (state.acceptingInput) return;

        state.round += 1;
        statusEl.textContent = "Watch carefully...";

        let length = 3;
        if (state.round > 4) length = 4;
        if (state.round > 8) length = 5;

        state.sequence = generatePattern(length);

        const legendIsLying = state.failStreak >= 2 && state.round >= 4;
        if (legendIsLying) {
            legendTextEl.textContent =
                "Legend: Red = Blue, Blue = Red, Green and Yellow are unchanged.";
            log("HUD legend updated. You trust the cards, right?", "anomaly");
        } else {
            legendTextEl.textContent =
                "Colors map directly to buttons. Repeat the sequence you see.";
        }

        log(`Round ${state.round}: presenting a pattern of length ${length}.`, "system");

        playSequence(state.sequence);
        updateRoundInfo();
    }

    function evaluateAndReport() {
        const actualCorrect =
            state.playerInput.length === state.sequence.length &&
            state.playerInput.every((c, i) => c === state.sequence[i]);

        let reportedCorrect = actualCorrect;
        let lied = false;

        // Simple lie rule: every 3rd round, invert feedback
        if (state.round % 3 === 0) {
            reportedCorrect = !actualCorrect;
            lied = true;
        }

        if (actualCorrect) {
            state.successStreak += 1;
            state.failStreak = 0;
        } else {
            state.successStreak = 0;
            state.failStreak += 1;
        }

        const actualLabel = actualCorrect ? "CORRECT" : "INCORRECT";
        const reportedLabel = reportedCorrect ? "CORRECT" : "INCORRECT";

        if (lied) {
            log(
                `System report: ${reportedLabel}. (Internal evaluation: ${actualLabel}.)`,
                "lie"
            );
            if (!state.firstAnomalyShown) {
                log(
                    "Anomaly detected in log output. Someone is not telling the whole truth.",
                    "anomaly"
                );
                state.firstAnomalyShown = true;
            }
        } else {
            log(`System report: ${reportedLabel}.`, actualCorrect ? "truth" : "system");
        }

        statusEl.textContent = reportedCorrect
            ? "Round complete. Press Start for the next one."
            : "Reported failure. Press Start to try another calibration.";

        updateRoundInfo();
        state.acceptingInput = false;
    }

    function handleTileClick(color) {
        if (!state.acceptingInput) return;

        state.playerInput.push(color);

        if (state.playerInput.length >= state.sequence.length) {
            evaluateAndReport();
        } else {
            statusEl.textContent = `Input ${state.playerInput.length}/${state.sequence.length}...`;
        }
    }

    function attachEvents() {
        tiles.forEach((tile) => {
            tile.addEventListener("click", () => {
                const color = tile.dataset.color;
                if (color) handleTileClick(color);
            });
        });

        startBtn.addEventListener("click", () => {
            nextRound();
        });

        log("System online. Awaiting calibration input.", "system");
    }

    attachEvents();
})();
