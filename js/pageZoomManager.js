const PAGE_ZOOM_STORAGE_KEY = 'quranPageZoomV2';
const LEGACY_PAGE_ZOOM_STORAGE_KEY = 'quranPageZoom';
const DEFAULT_PAGE_ZOOM = 100;
const MIN_PAGE_ZOOM = 10;
const MAX_PAGE_ZOOM = 300;
const PAGE_ZOOM_STEP = 10;
const PAGE_ZOOM_TABS = ['quran', 'tafseer', 'search', 'notes'];

const pageResults = document.getElementById('pageResultsId');
const pageZoomValue = document.getElementById('pageZoomValue');
const zoomOutBtn = document.getElementById('zoomOutBtn');
const zoomInBtn = document.getElementById('zoomInBtn');
const pageZoomTargets = {
    tafseer: [document.querySelector('.verseResults2')],
    search: [
        document.querySelector('.searchResults1'),
        document.querySelector('.searchResults2')
    ],
    notes: [document.querySelector('.topicResults2')]
};
let activePageZoomTab = 'quran';

function setPageZoom(zoom) {
    const boundedZoom = Math.min(MAX_PAGE_ZOOM, Math.max(MIN_PAGE_ZOOM, zoom));
    const zoomValue = `${boundedZoom}%`;
    Object.values(pageZoomTargets).flat().forEach(target => {
        if (target) target.style.zoom = '';
    });

    if (activePageZoomTab === 'quran') {
        pageResults.style.setProperty('--quran-page-width', `${boundedZoom / 2}%`);
    } else {
        pageZoomTargets[activePageZoomTab].forEach(target => {
            if (target) target.style.zoom = zoomValue;
        });
    }

    pageZoomValue.value = zoomValue;
    pageZoomValue.textContent = zoomValue;
    localStorage.setItem(`${PAGE_ZOOM_STORAGE_KEY}:${activePageZoomTab}`, String(boundedZoom));
}

function getSavedPageZoom(tab) {
    let storedZoom = localStorage.getItem(`${PAGE_ZOOM_STORAGE_KEY}:${tab}`);
    if (storedZoom !== null) {
        const savedZoom = Number(storedZoom);
        return Number.isFinite(savedZoom) && savedZoom >= MIN_PAGE_ZOOM && savedZoom <= MAX_PAGE_ZOOM
            ? savedZoom
            : DEFAULT_PAGE_ZOOM;
    }

    let legacyZoom = localStorage.getItem(`${LEGACY_PAGE_ZOOM_STORAGE_KEY}:${tab}`);
    if (legacyZoom === null && tab === 'quran') {
        legacyZoom = localStorage.getItem(LEGACY_PAGE_ZOOM_STORAGE_KEY);
    }

    const savedLegacyZoom = Number(legacyZoom);
    return legacyZoom !== null && Number.isFinite(savedLegacyZoom) &&
        savedLegacyZoom >= 10 && savedLegacyZoom <= 200
        ? Math.min(MAX_PAGE_ZOOM, savedLegacyZoom * 2)
        : DEFAULT_PAGE_ZOOM;
}

function setActivePageZoomTab(tab) {
    if (!PAGE_ZOOM_TABS.includes(tab)) return;
    activePageZoomTab = tab;
    setPageZoom(getSavedPageZoom(tab));
}

zoomOutBtn.addEventListener('click', () => {
    setPageZoom(getCurrentPageZoom() - PAGE_ZOOM_STEP);
});

zoomInBtn.addEventListener('click', () => {
    setPageZoom(getCurrentPageZoom() + PAGE_ZOOM_STEP);
});

function getCurrentPageZoom() {
    return Number.parseFloat(pageZoomValue.value) || DEFAULT_PAGE_ZOOM;
}

setPageZoom(getSavedPageZoom(activePageZoomTab));
