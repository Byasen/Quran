
// Global cache: { source: { index: {...}, [chapterNumber]: [availableVerses] } }
const tafseerCache = {};
const quranPageCount = 604;
let quranPagesObserver;

/**
 * Load available verses for a given chapter and tafseer source
 */
async function loadAvailableVerses(chapterNumber, source) {
    // Return from cache if available
    if (tafseerCache[source]?.[chapterNumber]) {
        return tafseerCache[source][chapterNumber];
    }

    // Load the index JSON once per source
    if (!tafseerCache[source]?.index) {
        try {
            const response = await fetch(`data/tafseer/${source}/tafseer_index.json`);
            const indexData = await response.json();
            tafseerCache[source] = tafseerCache[source] || {};
            tafseerCache[source].index = indexData.surahs || {};
        } catch (err) {
            console.error(`Failed to load tafseer index for ${source}:`, err);
            tafseerCache[source].index = {};
        }
    }

    const chapterEntry = tafseerCache[source].index[chapterNumber];
    const availableVerses = chapterEntry?.verses || [];

    // Cache available verses per chapter
    tafseerCache[source][chapterNumber] = availableVerses;
    return availableVerses;
}

/**
 * Fetch tafseer analysis for a specific chapter and verse
 */
async function fetchAnalysis(chapterNumber, verseNumber, source) {
    try {
        const verseNum = Number(verseNumber);
        const availableVerses = await loadAvailableVerses(chapterNumber, source);

        if (availableVerses.length === 0) {
            // Chapter has no tafseer → list all chapters in the book
            const allChapters = tafseerCache[source].index;
            const arabicLines = Object.keys(allChapters).map(ch => {
                const entry = allChapters[ch];
                return `${ch}: ${entry.name}`;
            });

            if (arabicLines.length > 0) {
                return `الكتاب لا يحتوي على تفسير للسورة المطلوبة, قائمة السور في هذا الكتاب : <br><hr class="dashed-line"><br>${arabicLines.join('<br>')}`;
            } else {
                return "لم يتم العثور على سور مدعومة في هذا الكتاب.";
            }
        }

        // Find closest verse ≤ requested verse
        let chosen = availableVerses.filter(v => v <= verseNum).pop();

        if (chosen !== undefined) {
            const filePath = `data/tafseer/${source}/${padNumber(chapterNumber)}_${padNumber(chosen)}.json`;
            const response = await fetch(filePath);
            if (!response.ok) throw new Error("Tafseer file not found");

            const analysisData = await response.json();
            const text = analysisData.text || ``;

            if (chosen !== verseNum) {
                return `لا يوجد تفسير منفصل لهذه الآية , المعروض هو تفسير آية سابقة<br><hr class="dashed-line"><br>${text}`;
            }
            return text;
        }

        // Otherwise pick first larger verse (forward search)
        const next = availableVerses.find(v => v > verseNum);
        if (next !== undefined) {
            return `تفسير السورة في هذا الكتاب يبدأ من الآية رقم ${next}<br><hr class="dashed-line"><br>`;
        }

        return "لا يوجد تفسير لهذه الآية في كتاب التفسير المختار";
    } catch (error) {
        return "لا يوجد تفسير لهذه الآية في كتاب التفسير المختار";
    }
}


async function fetchVerseWithAnalyses(chapterNumber, verseNumber) {
    try {
        
        // Fetch the main verse data
        const response = await fetch(`data/verses/${padNumber(chapterNumber)}_${padNumber(verseNumber)}.json`);
        if (!response.ok) {
            throw new Error('Verse file not found');
        }
        const verseData = await response.json();
        
        const select = document.getElementById('analysisSelect');
        const selectedSources = [select.value]; // Wrap in array for consistency
        
        // Fetch analyses in parallel using Promise.all
        const fetchPromises = selectedSources.map(source => fetchAnalysis(chapterNumber, verseNumber, source));
        const analysesResults = await Promise.all(fetchPromises);

        const analyses = selectedSources.reduce((acc, source, index) => {
            acc[source] = analysesResults[index];
            return acc;
        }, {});

        hideLoadingStatus();

        return {
            verseData,
            analyses
        };
    } catch (error) {
        hideLoadingStatus();
        //console.error(error);
        return null;
    }
}


document.getElementById('analysisSelect').addEventListener('change', displayVerseWithAnalyses);

let pendingVerseCenter = null;

async function displayVerseWithAnalyses() {
    const chapterSelect = document.getElementById('chapterSelect');
    const verseSelect = document.getElementById('verseSelect');
    const verseDisplay = document.getElementById('verseDisplay');
    const meaningsDisplay = document.getElementById('meaningsDisplay');

    const selectedChapter = chapterSelect.value;
    const selectedVerse = verseSelect.value;

    const verseWithAnalyses = await fetchVerseWithAnalyses(selectedChapter, selectedVerse);

    if (verseWithAnalyses) {
        let verseDisplayContent = '<hr class="dashed-line">';
        let meaningsDisplayContent = '';

        // Always display the main verse text
        verseDisplayContent += `<div class="rtl-text">${verseWithAnalyses.verseData.text.ar}</div><hr class="dashed-line">`;

        const analysisSelect = document.getElementById('analysisSelect');
        const selected = analysisSelect.value;
        const selectedText = analysisSelect.options[analysisSelect.selectedIndex]?.text || '';

        const analysisContent = verseWithAnalyses.analyses[selected];
        if (analysisContent !== undefined) {
            meaningsDisplayContent += `<div class="rtl-text">${analysisContent}</div>`;
        }

        verseDisplay.innerHTML = verseDisplayContent || 'No content selected.';
        meaningsDisplay.innerHTML = meaningsDisplayContent || 'No content selected.';

    } else {
        verseDisplay.textContent = 'Verse or analyses not available.';
        meaningsDisplay.textContent = 'Verse or analyses not available.';
    }
    updateChapterVerse();
}


async function displayQuranPagesWithHighlight(surahNumber, selectedVerse) {
    const chapterSelect = document.getElementById('chapterSelect');
    const verseSelect = document.getElementById('verseSelect');
    if (chapterSelect.value === String(surahNumber) &&
        verseSelect.value === String(selectedVerse)) {
        pendingVerseCenter = {
            chapter: String(surahNumber),
            verse: String(selectedVerse)
        };
    }

    try {
        const response = await fetch(`data/surah/surah_${surahNumber}.json`);
        if (!response.ok) {
            throw new Error(`Surah file not found: ${surahNumber}`);
        }
        const surahData = await response.json();

        if (chapterSelect.value !== String(surahNumber) ||
            verseSelect.value !== String(selectedVerse)) {
            return;
        }

        const pagesContainer = document.getElementById('pageResultsId');
        const verseInfo = surahData.verses.find(v => v.number === parseInt(selectedVerse));
        const selectedPage = verseInfo ? verseInfo.page : surahData.start_page;

        if (!pagesContainer.dataset.initialized) {
            initializeQuranPages(pagesContainer);
        }

        const targetPage = document.getElementById(`page_${selectedPage}`);
        const containerRect = pagesContainer.getBoundingClientRect();
        const targetRect = targetPage.getBoundingClientRect();
        const isTargetVisible = targetRect.bottom > containerRect.top &&
            targetRect.top < containerRect.bottom;

        if (!isTargetVisible) {
            pagesContainer.scrollTop = targetPage.offsetTop;
        }

        highlightSelectedChapterAndVerse();
        centerVerseInReader(surahNumber, selectedVerse);
    } catch (err) {
        console.error(`Error loading surah ${surahNumber}:`, err);
    }

}

function centerVerseInReader(chapter, verse) {
    const pagesContainer = document.getElementById('pageResultsId');
    const selectedBox = pagesContainer?.querySelector(
        `.overlay-box.highlighted[data-chapter="${chapter}"][data-verse="${verse}"]`
    );
    if (!pagesContainer || !selectedBox || pagesContainer.clientHeight === 0) {
        return false;
    }

    const containerRect = pagesContainer.getBoundingClientRect();
    const verseRect = selectedBox.getBoundingClientRect();
    const centerOffset = verseRect.top - containerRect.top - pagesContainer.clientTop
        - (pagesContainer.clientHeight - verseRect.height) / 2;
    if (Math.abs(centerOffset) > 1) {
        pagesContainer.scrollTo({
            top: pagesContainer.scrollTop + centerOffset,
            behavior: 'smooth'
        });
    }

    pendingVerseCenter = null;
    return true;
}

function initializeQuranPages(pagesContainer) {
    pagesContainer.innerHTML = '';
    quranPagesObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            const page = Number(entry.target.dataset.page);
            if (entry.isIntersecting) {
                loadQuranPage(page, entry.target);
            } else {
                unloadQuranPage(entry.target);
            }
        });
    }, {
        root: pagesContainer,
        rootMargin: '200% 0px'
    });

    for (let page = 1; page <= quranPageCount; page++) {
        const pageDiv = document.createElement('div');
        pageDiv.classList.add('pageimg');
        pageDiv.id = `page_${page}`;
        pageDiv.dataset.page = page;

        const pageNumber = document.createElement('span');
        pageNumber.classList.add('page-number');
        pageNumber.textContent = page;
        pageDiv.appendChild(pageNumber);

        pagesContainer.appendChild(pageDiv);
        quranPagesObserver.observe(pageDiv);
    }

    pagesContainer.dataset.initialized = 'true';
}

function loadQuranPage(page, pageDiv) {
    if (pageDiv.querySelector('img')) return;

    const img = document.createElement('img');
    img.src = `data/png/${page}.png`;
    img.alt = `Page ${page}`;

    const overlay = document.createElement('div');
    overlay.classList.add('overlay-layer');

    pageDiv.insertBefore(img, pageDiv.firstChild);
    pageDiv.appendChild(overlay);
    pageDiv.classList.add('has-page-image');
    img.onload = () => initializeVerseHighlightingForPage(img, pageDiv.id);
    img.onerror = () => unloadQuranPage(pageDiv);
}

function unloadQuranPage(pageDiv) {
    const image = pageDiv.querySelector('img');
    const overlay = pageDiv.querySelector('.overlay-layer');
    if (image) image.remove();
    if (overlay) overlay.remove();
    pageDiv.classList.remove('has-page-image');
}


function initializeVerseHighlightingForPage(imageElement, containerId) {
    if (!imageElement) return;

    const imageFilename = imageElement.src.split('/').pop();
    const jsonFile = "data/png_overlay/" + imageFilename.replace(/\.[^/.]+$/, "") + "_overlay.json";

    fetch(jsonFile)
        .then(response => {
            if (!response.ok) {
                throw new Error(`Overlay JSON not found for ${containerId}`);
            }
            return response.json();
        })
        .then(data => {
            renderBoundingBoxesForPage(data.regions, imageElement, containerId);
        })
        .catch(error => {
            const imageContainer = document.getElementById(containerId);
            const overlay = imageContainer?.querySelector('.overlay-layer');
            if (overlay) {
                overlay.innerHTML = '';
            }
            window[`lastRenderedRegions_${containerId}`] = [];
        });
}


function renderBoundingBoxesForPage(regions, imageElement, containerId) {
    const imageContainer = document.getElementById(containerId);
    const overlay = imageContainer?.querySelector('.overlay-layer');

    if (!overlay || !imageElement.isConnected) return;

    if (!imageElement.complete) {
        imageElement.onload = () => renderBoundingBoxesForPage(regions, imageElement, containerId);
        return;
    }

    const imageWidth = imageElement.naturalWidth;
    const imageHeight = imageElement.naturalHeight;
    const containerWidth = imageElement.clientWidth;
    const containerHeight = imageElement.clientHeight;

    const widthScale = containerWidth / imageWidth;
    const heightScale = containerHeight / imageHeight;
    const scale = Math.max(widthScale, heightScale);

    overlay.style.width = `${imageWidth * scale}px`;
    overlay.style.height = `${imageHeight * scale}px`;
    overlay.style.transform = 'translate(-50%, -50%)';
    overlay.innerHTML = '';

    regions.forEach(region => {
        const box = document.createElement('div');
        box.className = 'overlay-box blue-hover';

        const scaledX = region.bbox.x * scale;
        const scaledY = region.bbox.y * scale;
        const scaledWidth = region.bbox.width * scale;
        const scaledHeight = region.bbox.height * scale;

        box.style.left = `${scaledX - 0.75}px`;
        box.style.top = `${scaledY - 0.75 + scaledHeight / 8}px`;
        box.style.width = `${scaledWidth - 1}px`;
        box.style.height = `${scaledHeight - 1}px`;

        box.dataset.chapter = region.chapter;
        box.dataset.verse = region.verse;
        box.dataset.page = region.page; // assuming your overlay has page info

        box.addEventListener('click', () => {
            const allBoxes = document.querySelectorAll('.overlay-box');
            allBoxes.forEach(b => b.classList.remove('highlighted'));

            allBoxes.forEach(otherBox => {
                if (otherBox.dataset.chapter === box.dataset.chapter &&
                    otherBox.dataset.verse === box.dataset.verse) {
                    otherBox.classList.add('highlighted');
                }
            });



            selectThisVerseAndScrollMidNoPageLoad(region.chapter, region.verse);

        });
        overlay.appendChild(box);
    });

    window[`lastRenderedRegions_${containerId}`] = regions;
    highlightSelectedChapterAndVerse();
    if (pendingVerseCenter) {
        centerVerseInReader(pendingVerseCenter.chapter, pendingVerseCenter.verse);
    }
}

window.addEventListener('resize', () => {
    document.querySelectorAll('.pageimg img').forEach(image => {
        const regions = window[`lastRenderedRegions_${image.parentElement.id}`];
        if (regions) {
            renderBoundingBoxesForPage(regions, image, image.parentElement.id);
        }
    });
});




function highlightSelectedChapterAndVerse() {
    const chapterSelect = document.getElementById('chapterSelect');
    const verseSelect = document.getElementById('verseSelect');

    const selectedChapter = chapterSelect.value;
    const selectedVerse = verseSelect.value;

    const allBoxes = document.querySelectorAll('.overlay-box');
    allBoxes.forEach(box => box.classList.remove('highlighted'));

    allBoxes.forEach(box => {
        if (box.dataset.chapter === selectedChapter && box.dataset.verse === selectedVerse) {
            box.classList.add('highlighted');
        }
    });
}



function showMobileColumn(className) {
    const columns = ['pageColoumn', 'verseColoumn', 'searchColoumn', 'topicColoumn'];
    const zoomTabByColumn = {
        pageColoumn: 'quran',
        verseColoumn: 'tafseer',
        searchColoumn: 'search',
        topicColoumn: 'notes'
    };
    const verseSelectionControl = document.querySelector('.verseSelectionControl');
    columns.forEach(col => {
        const el = document.querySelector(`.${col}`);
        if (el) el.classList.remove('mobile-active');
    });

    const target = document.querySelector(`.${className}`);
    if (target) target.classList.add('mobile-active');
    if (className === 'pageColoumn' && pendingVerseCenter) {
        const verseToCenter = pendingVerseCenter;
        requestAnimationFrame(() => {
            if (pendingVerseCenter !== verseToCenter) return;
            if (!centerVerseInReader(verseToCenter.chapter, verseToCenter.verse)) {
                displayQuranPagesWithHighlight(verseToCenter.chapter, verseToCenter.verse);
            }
        });
    }
    if (verseSelectionControl) {
        verseSelectionControl.hidden = !['pageColoumn', 'verseColoumn'].includes(className);
    }
    const zoomTab = zoomTabByColumn[className];
    if (zoomTab) {
        setActivePageZoomTab(zoomTab);
    }
    document.querySelectorAll('.mobileColumnSelector [data-column]').forEach(button => {
        const isActive = button.dataset.column === className;
        button.classList.toggle('is-active', isActive);
        button.setAttribute('aria-pressed', String(isActive));
    });
    saveState();
    
}

function openSectionFromLink() {
    const params = new URLSearchParams(window.location.search);
    if (window.location.hash === '#topics' || params.get('section') === 'topics') {
        showMobileColumn('topicColoumn');
    }
}

window.addEventListener('hashchange', openSectionFromLink);


// Show the mobileColumnSelector only in mobile mode
function checkMobileMode() {
    const mobileColumnSelector = document.getElementById('mobileColumnSelectorID');
    const container = document.getElementById("mobileOnlyVerseContent");
    const verseColumn = document.getElementById('verseColoumnId');
    if (window.innerWidth <= 768) { // Adjust the width as per your mobile breakpoint
        mobileColumnSelector.style.display = 'block';
        verseColumn.style.width = '100%'; // Set verseColoumn width to 100%
        if (container.children.length === 0) {
            container.innerHTML = `
            <button onclick="incrementVerse()">&#60;</button>
            <select id="verseSelect" class="verseSelectClass" onchange="onVerseChange()"></select>
            <button onclick="decrementVerse()">&#62;</button>
            <select id="chapterSelect" class="chapterSelectClass" onchange="onChapterChange()"></select>
            `;
            // Default to showing the page column
        }
    } else {
        mobileColumnSelector.style.display = 'none';
    }
}
