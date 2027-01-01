const PAGE_ZOOM_STORAGE_KEY = 'quranPageZoom';
const DEFAULT_PAGE_ZOOM = 50;
const MIN_PAGE_ZOOM = 20;
const MAX_PAGE_ZOOM = 200;
const PAGE_ZOOM_STEP = 10;

const pageResults = document.getElementById('pageResultsId');
const pageZoomValue = document.getElementById('pageZoomValue');
const zoomOutBtn = document.getElementById('zoomOutBtn');
const zoomInBtn = document.getElementById('zoomInBtn');

function setPageZoom(zoom) {
    const boundedZoom = Math.min(MAX_PAGE_ZOOM, Math.max(MIN_PAGE_ZOOM, zoom));
    pageResults.style.setProperty('--quran-page-zoom', `${boundedZoom}%`);
    pageZoomValue.value = `${boundedZoom}%`;
    pageZoomValue.textContent = `${boundedZoom}%`;
    localStorage.setItem(PAGE_ZOOM_STORAGE_KEY, String(boundedZoom));
}

function getSavedPageZoom() {
    const savedZoom = Number(localStorage.getItem(PAGE_ZOOM_STORAGE_KEY));
    return Number.isFinite(savedZoom) && savedZoom >= MIN_PAGE_ZOOM && savedZoom <= MAX_PAGE_ZOOM
        ? savedZoom
        : DEFAULT_PAGE_ZOOM;
}

zoomOutBtn.addEventListener('click', () => {
    setPageZoom(getCurrentPageZoom() - PAGE_ZOOM_STEP);
});

zoomInBtn.addEventListener('click', () => {
    setPageZoom(getCurrentPageZoom() + PAGE_ZOOM_STEP);
});

function getCurrentPageZoom() {
    return Number.parseFloat(pageResults.style.getPropertyValue('--quran-page-zoom')) || DEFAULT_PAGE_ZOOM;
}

setPageZoom(getSavedPageZoom());
