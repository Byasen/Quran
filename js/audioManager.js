let audioPlayer = document.getElementById('audioPlayer');
let autoPlay = false;
let repeat = 0;
let silence = 0; // seconds or "1X", "2X", "3X"
let reciter = 'alhosary';
let playCount = 0; // repeat counter
let silenceTimeout = null;
let audioLoadId = 0;
let playbackGeneration = 0;

// DOM elements
const reciterSelect = document.getElementById('reciter');
const repeatSelect = document.getElementById('repeatSelect');
const silenceSelect = document.getElementById('silenceSelect');
const playBtn = document.getElementById('playAudioBtn');
const stopBtn = document.getElementById('stopAudioBtn');
const playOneBtn = document.getElementById('playOneAudioBtn');
const settingsBtn = document.getElementById("settingsBtn");
const playControl2 = document.getElementById("playControl2");

// ------------------ Setup UI ------------------
reciterSelect.value = reciter;

// Reciter change
reciterSelect.addEventListener('change', () => {
    reciter = reciterSelect.value;
    saveStateToLocal();
});

// Repeat dropdown
const repeatOptions = [0, 1, 2, 3, 5, 7, 10, 20];
repeatOptions.forEach(num => {
    const option = document.createElement('option');
    option.value = num;
    option.textContent = num;
    repeatSelect.appendChild(option);
});
repeatSelect.value = repeat;
repeatSelect.addEventListener('change', () => {
    repeat = parseInt(repeatSelect.value);
    saveStateToLocal();
});

// Silence dropdown
const silenceOptionsSec = Array.from({ length: 16 }, (_, seconds) => seconds);
silenceOptionsSec.forEach(sec => {
    const option = document.createElement('option');
    option.value = sec;
    option.textContent = `${sec} sec`;
    silenceSelect.appendChild(option);
});
silenceSelect.value = typeof silence === 'number' ? silence : '5';
silenceSelect.addEventListener('change', () => {
    silence = parseInt(silenceSelect.value);
    saveStateToLocal();
});


// Play / Stop buttons
playBtn.addEventListener('click', () => {
    if (!autoPlay) {
        clearSilenceTimeout();
        playbackGeneration++;
        playCount = 0;
        autoPlay = true;
        loadVerseAudio(getCurrentChapter(), getCurrentVerse());
        initAudioPlayer();
    }
});

stopBtn.addEventListener('click', () => {
    autoPlay = false;
    stopAudio();
});

playOneBtn.addEventListener('click', () => {
    clearSilenceTimeout();
    playbackGeneration++;
    playCount = 0;
    autoPlay = false;
    loadVerseAudio(getCurrentChapter(), getCurrentVerse());
    initAudioPlayer();
});

// Settings toggle
settingsBtn.addEventListener("click", e => {
    e.stopPropagation();
    playControl2.classList.toggle("show");
});
playControl2.addEventListener("click", e => e.stopPropagation());
document.addEventListener("click", () => {
    if (playControl2.classList.contains("show")) playControl2.classList.remove("show");
});

// ------------------ Audio Functions ------------------

function initAudioPlayer() {
    if (!audioPlayer) return;

    stopBtn.classList.add('playing');
    const activeLoadId = audioLoadId;

    audioPlayer.onended = function () {
        if (activeLoadId !== audioLoadId) return;

        if (playCount < repeat) {
            playCount++;
            const activeGeneration = playbackGeneration;
            // Repeat current verse after silence
            playSilence(getSilenceSeconds(), () => {
                if (activeLoadId !== audioLoadId || activeGeneration !== playbackGeneration) return;
                audioPlayer.currentTime = 0;
                playLoadedAudio(activeLoadId);
            });
        } else if (autoPlay) {
            if (!isAtLastVerse()) {
                incrementVerse();
                playCount = 0;
                const activeGeneration = playbackGeneration;
                playSilence(getSilenceSeconds(), () => {
                    if (activeLoadId !== audioLoadId || activeGeneration !== playbackGeneration) return;
                    handleAudioVerseChange(getCurrentChapter(), getCurrentVerse());
                });
            } else {
                autoPlay = false;
                stopBtn.classList.remove('playing');
            }
        } else {
            stopBtn.classList.remove('playing');
        }
    };
}

function getSilenceSeconds() {
    if (typeof silence === 'string' && silence.endsWith('X')) {
        const multiplier = parseInt(silence.replace('X',''),10);
        if (audioPlayer && !isNaN(audioPlayer.duration)) {
            return Math.round(audioPlayer.duration * multiplier);
        }
        return 1; // fallback
    } else {
        return silence;
    }
}

function playSilence(seconds, callback) {
    clearSilenceTimeout();

    if (seconds <= 0) {
        callback();
        return;
    }

    silenceTimeout = window.setTimeout(() => {
        silenceTimeout = null;
        callback();
    }, seconds * 1000);
}

function clearSilenceTimeout() {
    if (silenceTimeout !== null) {
        window.clearTimeout(silenceTimeout);
        silenceTimeout = null;
    }
}

function playLoadedAudio(loadId) {
    audioPlayer.play().catch(error => {
        if (loadId !== audioLoadId) return;
        console.warn("Play blocked:", error);
        autoPlay = false;
        clearSilenceTimeout();
        stopBtn.classList.remove('playing');
    });
}

function stopAudio() {
    playbackGeneration++;
    audioLoadId++;
    clearSilenceTimeout();
    if (audioPlayer) {
        audioPlayer.oncanplay = null;
        audioPlayer.onerror = null;
        audioPlayer.pause();
        audioPlayer.src = "";
        audioPlayer.load();
    }
    stopBtn.classList.remove('playing');
}

function isAtLastVerse() {
    const verseSelect = document.getElementById('verseSelect');
    return verseSelect.selectedIndex === verseSelect.options.length - 1;
}

function padNumber(num) {
    return num.toString().padStart(3,'0');
}

// Dummy loading functions
function showLoadingStatus(msg) { console.log(msg); }
function hideLoadingStatus() { console.log("Loaded"); }

function getCurrentChapter() {
    return parseInt(document.getElementById('chapterSelect').value);
}
function getCurrentVerse() {
    return parseInt(document.getElementById('verseSelect').value);
}

function loadVerseAudio(chapter, verse) {
    if (!audioPlayer) return;

    const loadId = ++audioLoadId;
    const chapter_padded = padNumber(chapter);
    const verse_padded = padNumber(verse);
    const audioPath = `data/sounds/${reciter}/${chapter_padded}${verse_padded}.mp3`;

    audioPlayer.pause();
    audioPlayer.oncanplay = null;
    audioPlayer.onerror = null;
    audioPlayer.src = audioPath;
    showLoadingStatus(`Loading verse ${chapter}:${verse}...`);

    audioPlayer.oncanplay = () => {
        if (loadId !== audioLoadId) return;
        audioPlayer.oncanplay = null;
        hideLoadingStatus();
        if (autoPlay || stopBtn.classList.contains("playing")) {
            playLoadedAudio(loadId);
        }

        // Optional Media Session API
        if ('mediaSession' in navigator) {
            navigator.mediaSession.metadata = new MediaMetadata({
                title: `Verse ${chapter}:${verse}`,
                artist: reciter,
                album: "Quran"
            });

            navigator.mediaSession.setActionHandler("nexttrack", () => {
                if (!isAtLastVerse()) {
                    incrementVerse();
                    handleAudioVerseChange(getCurrentChapter(), getCurrentVerse());
                }
            });
            navigator.mediaSession.setActionHandler("previoustrack", () => {
                const verseSelect = document.getElementById('verseSelect');
                if (verseSelect.selectedIndex > 0) {
                    verseSelect.selectedIndex--;
                    handleAudioVerseChange(getCurrentChapter(), getCurrentVerse());
                }
            });
        }
    };

    audioPlayer.onerror = () => {
        if (loadId !== audioLoadId) return;
        console.error(`Failed to load: ${audioPath}`);
        hideLoadingStatus();
        autoPlay = false;
        clearSilenceTimeout();
        stopBtn.classList.remove('playing');
    };

    audioPlayer.load();
}

function handleAudioVerseChange(chapter, verse) {
    playbackGeneration++;
    clearSilenceTimeout();
    playCount = 0;
    loadVerseAudio(chapter, verse);

    if (autoPlay || stopBtn.classList.contains("playing")) {
        initAudioPlayer();
    }
}

// Dummy saveStateToLocal
function saveStateToLocal() {
    // implement your localStorage save if needed
}
