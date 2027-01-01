const CONTROLS_SCALE_STORAGE_KEY = 'quranControlsScale';
const DEFAULT_CONTROLS_SCALE = 100;
const MIN_CONTROLS_SCALE = 50;
const MAX_CONTROLS_SCALE = 300;
const CONTROLS_SCALE_STEP = 10;

const appHeader = document.querySelector('.appHeader');
const appFooter = document.querySelector('.appFooter');
const toolbarScaleValue = document.getElementById('toolbarScaleValue');
const toolbarScaleDownBtn = document.getElementById('toolbarScaleDownBtn');
const toolbarScaleUpBtn = document.getElementById('toolbarScaleUpBtn');

function setControlsScale(scale) {
    const boundedScale = Math.min(MAX_CONTROLS_SCALE, Math.max(MIN_CONTROLS_SCALE, scale));
    const zoom = `${boundedScale}%`;
    appHeader.style.zoom = zoom;
    appFooter.style.zoom = zoom;
    toolbarScaleValue.value = zoom;
    toolbarScaleValue.textContent = zoom;
    localStorage.setItem(CONTROLS_SCALE_STORAGE_KEY, String(boundedScale));
}

function getSavedControlsScale() {
    let storedScale = localStorage.getItem(CONTROLS_SCALE_STORAGE_KEY);
    if (storedScale === null) {
        storedScale = localStorage.getItem(`${CONTROLS_SCALE_STORAGE_KEY}:quran`);
    }

    const savedScale = Number(storedScale);
    return storedScale !== null && Number.isFinite(savedScale) &&
        savedScale >= MIN_CONTROLS_SCALE && savedScale <= MAX_CONTROLS_SCALE
        ? savedScale
        : DEFAULT_CONTROLS_SCALE;
}

function getCurrentControlsScale() {
    return Number.parseFloat(toolbarScaleValue.value) || DEFAULT_CONTROLS_SCALE;
}

toolbarScaleDownBtn.addEventListener('click', () => {
    setControlsScale(getCurrentControlsScale() - CONTROLS_SCALE_STEP);
});

toolbarScaleUpBtn.addEventListener('click', () => {
    setControlsScale(getCurrentControlsScale() + CONTROLS_SCALE_STEP);
});

setControlsScale(getSavedControlsScale());
