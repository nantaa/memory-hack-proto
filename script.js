(function () {
    const COLORS = ["red", "blue", "green", "yellow"];

    const MODES = {
        NORMAL: "NORMAL",
        EASY: "EASY",
        HARD: "HARD",
        CHAOS: "CHAOS"
    };

    const state = {
        sequence: [],
        playerInput: [],
        acceptingInput: false,
        round: 0,
        failStreak: 0,
        successStreak: 0,
        firstAnomalyShown: false,
        act: "CALIBRATION", // CALIBRATION -> CORRUPTION -> BREAKDOWN
        mode: MODES.NORMAL,
        chaosTruthHint: "HONEST" // HONEST or DECEPTIVE for Chaos mode
    };

    const tiles = Array.from(document.querySelectorAll(".tile"));
    const startBtn = document.getElementById("startBtn");
    const modeSelect = document.getElementById("modeSelect");
    const statusEl = document.getElementById("status");
    const roundInfoEl = document.getElementById("roundInfo");
    const logEl = document.getElementById("log");
    const legendTextEl = document.getElementById("legendText");

    // Optional audio hint for Chaos mode
    const clueAudioUrl = "/assets/sound/clue.mp3";
    let clueAudio;
    try {
        clueAudio = new Audio(clueAudioUrl);
    } catch (e) {
        // If audio fails to load, Chaos still works; just no sound hint.
    }

    function log(message, type = "system") {
        const line = document.createElement("div");
        line.className = `log-entry ${type}`;
        const timestamp = new Date().toLocaleTimeString();
        line.textContent = `[${timestamp}] ${message}`;
        logEl.prepend(line);
    }

    function updateAct() {
        if (state.round <= 3) {
            state.act = "CALIBRATION";
        } else if (state.round <= 8) {
            state.act = "CORRUPTION";
        } else {
            state.act = "BREAKDOWN";
        }
    }

    function updateRoundInfo() {
        roundInfoEl.textContent =
            `Round: ${state.round} · Fail streak: ${state.failStreak} · Act: ${state.act}`;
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

    function getBaseDelay() {
        // Easy = slower flashes
        if (state.mode === MODES.EASY) return 900;
        // Normal / Hard / Chaos share default speed for now
        return 550;
    }

    function playChaosClue() {
        if (state.mode !== MODES.CHAOS) return;
        if (!clueAudio) return;
        if (state.act === "CALIBRATION") return; // no chaos hint in tutorial

        // HONEST: 1 beep. DECEPTIVE: 2 quick beeps.
        const once = () => {
            try {
                clueAudio.currentTime = 0;
                clueAudio.play();
            } catch (e) { }
        };

        once();
        if (state.chaosTruthHint === "DECEPTIVE") {
            setTimeout(() => {
                // use a fresh instance to avoid overlap issues in some browsers
                try {
                    const a = new Audio(clueAudioUrl);
                    a.play();
                } catch (e) { }
            }, 450);
        }
    }

    async function playSequence(pattern) {
        state.acceptingInput = false;
        state.playerInput = [];

        const baseDelay = getBaseDelay();
        pattern.forEach((color, index) => {
            flashTile(color, index * baseDelay);
        });

        const totalDelay = pattern.length * baseDelay + 300;
        await new Promise((resolve) => setTimeout(resolve, totalDelay));

        state.acceptingInput = true;
        statusEl.textContent = "Your turn. Repeat the sequence.";
    }

    function updateLegend() {
        // Act I: always honest in every mode
        if (state.act === "CALIBRATION") {
            legendTextEl.textContent =
                "Colors map directly to buttons. Repeat the sequence you see.";
            return;
        }

        // HARD mode: HUD is pure deception after calibration.
        if (state.mode === MODES.HARD) {
            legendTextEl.textContent =
                "Legend: Red = Blue, Blue = Red, Green = Yellow, Yellow = Red.";
            log("HUD legend rewritten. In this protocol, reference cards never tell the truth.", "anomaly");
            return;
        }

        // CHAOS mode: legend honesty follows chaosTruthHint
        if (state.mode === MODES.CHAOS) {
            if (state.chaosTruthHint === "DECEPTIVE") {
                legendTextEl.textContent =
                    "Legend: Red = Blue, Blue = Red, Green = Yellow, Yellow = Red.";
                log("Legend alignment: unstable. Acoustic hint may be more reliable than text.", "anomaly");
            } else {
                legendTextEl.textContent =
                    "Colors map directly to buttons. Acoustic hint suggests alignment with ground truth.";
            }
            return;
        }

        // NORMAL / EASY: original scripted corruption schedule
        // Act II: lie in HUD every 4th round
        if (state.act === "CORRUPTION" && state.round % 4 === 0) {
            legendTextEl.textContent =
                "Legend: Red = Blue, Blue = Red, Green and Yellow are unchanged.";
            log("HUD legend updated. You trust the cards, right?", "anomaly");
            return;
        }

        // Act III: more aggressive HUD corruption on even rounds
        if (state.act === "BREAKDOWN" && state.round % 2 === 0) {
            legendTextEl.textContent =
                "Legend: Red = Blue, Blue = Red, Green = Yellow, Yellow = Red.";
            log(
                "Reference card integrity degraded. Calibration tables may be stale.",
                "anomaly"
            );
            return;
        }

        // Default honest legend
        legendTextEl.textContent =
            "Colors map directly to buttons. Repeat the sequence you see.";
    }

    function nextRound() {
        if (state.acceptingInput) return;

        state.round += 1;
        updateAct();

        // For Chaos mode, decide whether this round's system is HONEST or DECEPTIVE
        if (state.mode === MODES.CHAOS) {
            if (state.act === "CALIBRATION") {
                state.chaosTruthHint = "HONEST";
            } else {
                state.chaosTruthHint = Math.random() < 0.5 ? "HONEST" : "DECEPTIVE";
            }
            playChaosClue();
        }

        statusEl.textContent =
            state.act === "CALIBRATION"
                ? "Calibration in progress. Watch carefully..."
                : state.act === "CORRUPTION"
                    ? "Corruption phase. The interface may not match what you saw."
                    : "System breakdown. Trust the board, not the UI.";

        let length = 3;
        if (state.act === "CORRUPTION") {
            length = state.round > 5 ? 4 : 3;
        } else if (state.act === "BREAKDOWN") {
            length = 5;
        }

        state.sequence = generatePattern(length);

        updateLegend();

        log(
            `Round ${state.round} (Act: ${state.act}, Mode: ${state.mode}): presenting a pattern of length ${length}.`,
            "system"
        );

        playSequence(state.sequence);
        updateRoundInfo();
    }

    function evaluateAndReport() {
        const actualCorrect =
            state.playerInput.length === state.sequence.length &&
            state.playerInput.every((c, i) => c === state.sequence[i]);

        let reportedCorrect = actualCorrect;
        let lied = false;

        let truthMode = "HONEST";

        // Determine deception policy based on mode
        if (state.mode === MODES.CHAOS) {
            // In Chaos, the hidden flag controls whether we lie on a correct answer.
            if (state.chaosTruthHint === "DECEPTIVE" && actualCorrect) {
                truthMode = "DECEPTIVE_FEEDBACK";
            }
        } else {
            // Original schedule for NORMAL / EASY / HARD
            if (state.act === "CORRUPTION") {
                // Lie every 3rd round, but ONLY if player was actually correct.
                if (state.round % 3 === 0 && actualCorrect) {
                    truthMode = "DECEPTIVE_FEEDBACK";
                }
            } else if (state.act === "BREAKDOWN") {
                // In breakdown, deception is more frequent.
                if (state.round % 2 === 0 && actualCorrect) {
                    truthMode = "DECEPTIVE_FEEDBACK";
                }
            }
        }

        if (truthMode === "DECEPTIVE_FEEDBACK") {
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
            // First anomaly: show internal evaluation explicitly.
            if (!state.firstAnomalyShown) {
                log(
                    `System report: ${reportedLabel}. (Internal evaluation: ${actualLabel}.)`,
                    "lie"
                );
                log(
                    "Anomaly detected in log output. Someone is not telling the whole truth.",
                    "anomaly"
                );
                state.firstAnomalyShown = true;
            } else {
                // Later lies look like normal reports to the player (but are tagged in log).
                log(`System report: ${reportedLabel}.`, "lie");
            }
        } else {
            log(
                `System report: ${reportedLabel}.`,
                actualCorrect ? "truth" : "system"
            );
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
            statusEl.textContent =
                `Input ${state.playerInput.length}/${state.sequence.length}...`;
        }
    }

    function handleModeChange(newMode) {
        if (!MODES[newMode]) return;
        state.mode = newMode;
        log(`Mode changed to ${newMode}.`, "system");

        // Reset lightweight round state but keep log so you can see the transition.
        state.sequence = [];
        state.playerInput = [];
        state.acceptingInput = false;
        state.round = 0;
        state.failStreak = 0;
        state.successStreak = 0;
        state.firstAnomalyShown = false;
        state.act = "CALIBRATION";
        state.chaosTruthHint = "HONEST";

        statusEl.textContent =
            "Mode switched. System online. Press Start to begin calibration.";
        legendTextEl.textContent =
            "Colors map directly to buttons. Repeat the sequence you see.";
        updateRoundInfo();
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

        modeSelect.addEventListener("change", () => {
            handleModeChange(modeSelect.value);
        });

        log("System online. Awaiting calibration input.", "system");
        updateRoundInfo();
    }

    attachEvents();
})();
