/* ==========================================================================
   App Controller - Y2K Pop Photobooth Orchestration & UI State
   ========================================================================== */

(function (global) {
  'use strict';

  var appState = {
    format: 'strip',
    timerSeconds: 3,
    filter: 'normal',
    decorative: 'none',
    frameColor: '#ffffff',
    caption: 'PHOTOBOOTH MEMORIES ★',
    showDateStamp: true,
    sticker: 'none',
    shots: [],
    historyStack: [],
    redoStack: [],
    isCapturing: false,
    cancelRequested: false,
    retakeIndex: null
  };

  var els = {};

  function cacheElements() {
    els.headerStatus = document.getElementById('headerStatus');
    els.cameraStatusText = document.getElementById('cameraStatusText');
    els.viewportWrapper = document.getElementById('viewportWrapper');
    els.webcam = document.getElementById('webcam');
    els.flashOverlay = document.getElementById('flashOverlay');
    els.countdownOverlay = document.getElementById('countdownOverlay');
    els.countdownNumber = document.getElementById('countdownNumber');
    els.currentShotNum = document.getElementById('currentShotNum');
    els.totalShotsNum = document.getElementById('totalShotsNum');
    els.mirrorToggleBtn = document.getElementById('mirrorToggleBtn');
    els.switchCameraBtn = document.getElementById('switchCameraBtn');

    els.formatSelector = document.getElementById('formatSelector');
    els.timerSelector = document.getElementById('timerSelector');
    els.filterOptions = document.getElementById('filterOptions');
    els.decorativeFilterOptions = document.getElementById('decorativeFilterOptions');
    els.decorativeOverlayCanvas = document.getElementById('decorativeOverlayCanvas');
    els.startCaptureBtn = document.getElementById('startCaptureBtn');
    els.cancelCaptureBtn = document.getElementById('cancelCaptureBtn');

    els.stripStatusTag = document.getElementById('stripStatusTag');
    els.frameColorPalette = document.getElementById('frameColorPalette');
    els.customCaption = document.getElementById('customCaption');
    els.customFileName = document.getElementById('customFileName');
    els.showDateStamp = document.getElementById('showDateStamp');
    els.currentDatePreview = document.getElementById('currentDatePreview');
    els.stickerSelector = document.getElementById('stickerSelector');

    els.pdfPaperSize = document.getElementById('pdfPaperSize');
    els.pdfOrientationToggle = document.getElementById('pdfOrientationToggle');
    els.pdfScaleRange = document.getElementById('pdfScaleRange');
    els.pdfScaleVal = document.getElementById('pdfScaleVal');

    els.mainExportCanvas = document.getElementById('mainExportCanvas');
    els.emptyStripPlaceholder = document.getElementById('emptyStripPlaceholder');
    els.thumbnailStrip = document.getElementById('thumbnailStrip');
    els.thumbList = document.getElementById('thumbList');

    els.undoBtn = document.getElementById('undoBtn');
    els.redoBtn = document.getElementById('redoBtn');

    els.downloadPngBtn = document.getElementById('downloadPngBtn');
    els.downloadJpgBtn = document.getElementById('downloadJpgBtn');
    els.downloadPdfBtn = document.getElementById('downloadPdfBtn');
    els.printStripBtn = document.getElementById('printStripBtn');
    els.retakeAllBtn = document.getElementById('retakeAllBtn');
    els.offscreenCanvas = document.getElementById('offscreenCanvas');
  }

  function getTotalShots() {
    return global.BoothStrip.getLayout(appState.format).totalShots;
  }

  function updateHeaderStatus(type, text) {
    els.cameraStatusText.textContent = text;
    els.headerStatus.classList.remove('is-capturing', 'is-error', 'is-demo');
    if (type === 'capturing') els.headerStatus.classList.add('is-capturing');
    else if (type === 'error') els.headerStatus.classList.add('is-error');
    else if (type === 'demo') els.headerStatus.classList.add('is-demo');
  }

  function updateShotCounter(overrideShotNum) {
    var total = getTotalShots();
    els.totalShotsNum.textContent = String(total);
    if (typeof overrideShotNum === 'number') {
      els.currentShotNum.textContent = String(overrideShotNum);
      return;
    }
    var nextNum = Math.min(appState.shots.length + 1, total);
    els.currentShotNum.textContent = String(nextNum);
  }

  function updateMirrorButtonUI() {
    var mirrored = global.BoothCamera.isMirrored();
    els.mirrorToggleBtn.classList.toggle('active', mirrored);
    els.mirrorToggleBtn.textContent = mirrored ? '🪞 Mirror: ON' : '🪞 Mirror: OFF';
  }

  function setControlsDisabled(disabled) {
    els.startCaptureBtn.disabled = disabled;
    els.cancelCaptureBtn.classList.toggle('hidden', !disabled);

    els.formatSelector.querySelectorAll('button').forEach(function (btn) {
      btn.disabled = disabled;
    });
    els.timerSelector.querySelectorAll('button').forEach(function (btn) {
      btn.disabled = disabled;
    });
    els.switchCameraBtn.disabled = disabled;

    els.thumbList.querySelectorAll('.thumb-retake-btn').forEach(function (btn) {
      btn.disabled = disabled;
    });
  }

  function updateExportButtons() {
    var total = getTotalShots();
    var hasAny = appState.shots.length > 0;
    var isComplete = appState.shots.length >= total && appState.shots.every(Boolean);

    els.downloadPngBtn.disabled = !isComplete || appState.isCapturing;
    els.downloadJpgBtn.disabled = !isComplete || appState.isCapturing;
    els.downloadPdfBtn.disabled = !isComplete || appState.isCapturing;
    els.printStripBtn.disabled = !isComplete || appState.isCapturing;
    els.retakeAllBtn.disabled = !hasAny || appState.isCapturing;

    els.undoBtn.disabled = appState.isCapturing || appState.historyStack.length === 0;
    els.redoBtn.disabled = appState.isCapturing || appState.redoStack.length === 0;

    els.stripStatusTag.classList.remove('ready', 'progress');
    if (isComplete) {
      els.stripStatusTag.textContent = 'Ready to Save!';
      els.stripStatusTag.classList.add('ready');
    } else if (hasAny) {
      els.stripStatusTag.textContent = appState.shots.length + ' / ' + total + ' Snapped';
      els.stripStatusTag.classList.add('progress');
    } else {
      els.stripStatusTag.textContent = 'Awaiting Shots';
    }
  }

  function pushToHistory() {
    appState.historyStack.push(JSON.stringify(appState.shots));
    appState.redoStack = [];
    updateExportButtons();
  }

  function undo() {
    if (appState.historyStack.length === 0 || appState.isCapturing) return;
    appState.redoStack.push(JSON.stringify(appState.shots));
    appState.shots = JSON.parse(appState.historyStack.pop());
    renderStripPreview();
  }

  function redo() {
    if (appState.redoStack.length === 0 || appState.isCapturing) return;
    appState.historyStack.push(JSON.stringify(appState.shots));
    appState.shots = JSON.parse(appState.redoStack.pop());
    renderStripPreview();
  }

  function renderThumbnails() {
    if (appState.shots.length === 0) {
      els.thumbnailStrip.classList.add('hidden');
      els.thumbList.replaceChildren();
      return;
    }

    els.thumbnailStrip.classList.remove('hidden');
    els.thumbList.replaceChildren();

    appState.shots.forEach(function (shot, idx) {
      if (!shot) return;
      var item = document.createElement('div');
      item.className = 'thumb-item' + (appState.retakeIndex === idx ? ' retaking' : '');

      var wrap = document.createElement('div');
      wrap.className = 'thumb-preview-wrap';

      var img = document.createElement('img');
      img.src = shot.dataUrl;
      img.alt = 'Shot ' + (idx + 1);

      var badge = document.createElement('span');
      badge.className = 'thumb-badge';
      badge.textContent = '#' + (idx + 1);

      wrap.appendChild(img);
      wrap.appendChild(badge);

      var retakeBtn = document.createElement('button');
      retakeBtn.type = 'button';
      retakeBtn.className = 'thumb-retake-btn';
      retakeBtn.textContent = '🔄 Retake';
      retakeBtn.disabled = appState.isCapturing;
      retakeBtn.addEventListener('click', function () {
        startSingleRetake(idx);
      });

      item.appendChild(wrap);
      item.appendChild(retakeBtn);
      els.thumbList.appendChild(item);
    });
  }

  function renderStripPreview() {
    var hasShots = appState.shots.some(Boolean);
    if (!hasShots) {
      els.mainExportCanvas.classList.remove('visible');
      els.emptyStripPlaceholder.classList.remove('hidden');
      updateExportButtons();
      renderThumbnails();
      return Promise.resolve();
    }

    els.emptyStripPlaceholder.classList.add('hidden');
    els.mainExportCanvas.classList.add('visible');

    return global.BoothStrip.render(els.mainExportCanvas, {
      format: appState.format,
      shots: appState.shots,
      frameColor: appState.frameColor,
      caption: appState.caption,
      showDateStamp: appState.showDateStamp,
      sticker: appState.sticker
    }).then(function () {
      updateExportButtons();
      renderThumbnails();
    });
  }

  function sleep(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  function triggerFlash() {
    els.flashOverlay.classList.remove('flashing');
    void els.flashOverlay.offsetWidth;
    els.flashOverlay.classList.add('flashing');
  }

  function runCountdown(seconds) {
    els.countdownOverlay.classList.remove('hidden');
    var remaining = seconds;

    function step() {
      if (appState.cancelRequested) {
        els.countdownOverlay.classList.add('hidden');
        return Promise.resolve(false);
      }

      els.countdownNumber.textContent = String(remaining);
      els.countdownNumber.style.animation = 'none';
      void els.countdownNumber.offsetWidth;
      els.countdownNumber.style.animation = '';

      global.BoothAudio.playBeep(remaining === 1);

      return sleep(950).then(function () {
        if (appState.cancelRequested) {
          els.countdownOverlay.classList.add('hidden');
          return false;
        }
        remaining -= 1;
        if (remaining > 0) {
          return step();
        }
        els.countdownOverlay.classList.add('hidden');
        return true;
      });
    }

    return step();
  }

  function snapSlot(slotIndex) {
    updateShotCounter(slotIndex + 1);
    return runCountdown(appState.timerSeconds).then(function (completed) {
      if (!completed || appState.cancelRequested) {
        return false;
      }

      triggerFlash();
      global.BoothAudio.playShutter();

      var captured = global.BoothCamera.captureShot(els.offscreenCanvas, appState.filter, appState.decorative);
      if (!captured) return false;

      appState.shots[slotIndex] = captured;
      return renderStripPreview().then(function () {
        return true;
      });
    });
  }

  function finishCaptureSession(wasCancelled) {
    appState.isCapturing = false;
    appState.cancelRequested = false;
    appState.retakeIndex = null;
    els.countdownOverlay.classList.add('hidden');
    setControlsDisabled(false);
    updateShotCounter();
    updateExportButtons();
    renderThumbnails();

    if (global.BoothCamera.isDemoMode()) {
      updateHeaderStatus('demo', 'Demo Cam Active');
    } else if (global.BoothCamera.isReady()) {
      updateHeaderStatus('ready', 'Camera Ready');
    }

    var total = getTotalShots();
    if (!wasCancelled && appState.shots.length >= total && appState.shots.every(Boolean)) {
      global.BoothAudio.playSuccess();
    }
  }

  function startBoothSession() {
    if (appState.isCapturing || !global.BoothCamera.isReady()) return;

    var total = getTotalShots();
    if (appState.shots.length >= total) {
      pushToHistory();
      appState.shots = [];
      renderStripPreview();
    }

    appState.isCapturing = true;
    appState.cancelRequested = false;
    appState.retakeIndex = null;
    setControlsDisabled(true);
    updateExportButtons();
    updateHeaderStatus('capturing', 'Booth Running...');

    var startIdx = appState.shots.length;

    function nextShot(idx) {
      if (appState.cancelRequested || idx >= total) {
        finishCaptureSession(appState.cancelRequested);
        return;
      }
      snapSlot(idx).then(function (ok) {
        if (!ok || appState.cancelRequested) {
          finishCaptureSession(true);
          return;
        }
        if (idx + 1 < total) {
          return sleep(650).then(function () {
            nextShot(idx + 1);
          });
        }
        finishCaptureSession(false);
      });
    }

    nextShot(startIdx);
  }

  function startSingleRetake(slotIndex) {
    if (appState.isCapturing || !global.BoothCamera.isReady()) return;

    pushToHistory();
    appState.isCapturing = true;
    appState.cancelRequested = false;
    appState.retakeIndex = slotIndex;
    setControlsDisabled(true);
    updateExportButtons();
    renderThumbnails();
    updateHeaderStatus('capturing', 'Retaking Shot #' + (slotIndex + 1));

    snapSlot(slotIndex).then(function (ok) {
      finishCaptureSession(!ok || appState.cancelRequested);
    });
  }

  function resetAllShots() {
    if (appState.isCapturing) return;
    pushToHistory();
    appState.shots = [];
    appState.retakeIndex = null;
    updateShotCounter();
    renderStripPreview();
  }


  function setActiveButton(container, selector, targetBtn) {
    container.querySelectorAll(selector).forEach(function (btn) {
      btn.classList.toggle('active', btn === targetBtn);
    });
  }

  function bindEvents() {
    els.formatSelector.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-format]');
      if (!btn || appState.isCapturing) return;
      setActiveButton(els.formatSelector, '.pill-btn', btn);
      appState.format = btn.dataset.format;
      var maxShots = getTotalShots();
      if (appState.shots.length > maxShots) {
        appState.shots = appState.shots.slice(0, maxShots);
      }
      updateShotCounter();
      renderStripPreview();
    });

    els.timerSelector.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-timer]');
      if (!btn || appState.isCapturing) return;
      setActiveButton(els.timerSelector, '.pill-btn', btn);
      appState.timerSeconds = parseInt(btn.dataset.timer, 10) || 3;
    });

    els.filterOptions.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      setActiveButton(els.filterOptions, '.filter-chip', btn);
      appState.filter = btn.dataset.filter;
      global.BoothCamera.setFilter(appState.filter);
    });

    els.mirrorToggleBtn.addEventListener('click', function () {
      global.BoothCamera.toggleMirror();
      updateMirrorButtonUI();
    });

    els.switchCameraBtn.addEventListener('click', function () {
      if (appState.isCapturing) return;
      global.BoothCamera.switchCamera().then(function () {
        updateMirrorButtonUI();
      });
    });

    els.startCaptureBtn.addEventListener('click', startBoothSession);

    els.cancelCaptureBtn.addEventListener('click', function () {
      appState.cancelRequested = true;
    });

    els.frameColorPalette.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-color]');
      if (!btn) return;
      setActiveButton(els.frameColorPalette, '.color-swatch', btn);
      appState.frameColor = btn.dataset.color;
      renderStripPreview();
    });

    els.customCaption.addEventListener('input', function () {
      appState.caption = els.customCaption.value;
      renderStripPreview();
    });

    els.showDateStamp.addEventListener('change', function () {
      appState.showDateStamp = els.showDateStamp.checked;
      renderStripPreview();
    });

    els.stickerSelector.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-sticker]');
      if (!btn) return;
      setActiveButton(els.stickerSelector, '.sticker-btn', btn);
      appState.sticker = btn.dataset.sticker;
      renderStripPreview();
    });

    els.downloadPngBtn.addEventListener('click', function () {
      if (els.downloadPngBtn.disabled) return;
      global.BoothStrip.downloadPNG(els.mainExportCanvas);
    });

    els.downloadJpgBtn.addEventListener('click', function () {
      if (els.downloadJpgBtn.disabled) return;
      global.BoothStrip.downloadJPEG(els.mainExportCanvas);
    });

    els.printStripBtn.addEventListener('click', function () {
      if (els.printStripBtn.disabled) return;
      global.BoothStrip.printStrip();
    });

    els.retakeAllBtn.addEventListener('click', resetAllShots);

    els.decorativeFilterOptions.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-decorative]');
      if (!btn) return;
      setActiveButton(els.decorativeFilterOptions, '.filter-chip', btn);
      appState.decorative = btn.dataset.decorative;
      global.BoothCamera.setDecorativeFilter(appState.decorative);
    });

    els.downloadPdfBtn.addEventListener('click', function () {
      if (els.downloadPdfBtn.disabled) return;
      global.BoothStrip.downloadPDF(els.mainExportCanvas);
    });

    els.undoBtn.addEventListener('click', undo);
    els.redoBtn.addEventListener('click', redo);

    document.addEventListener('keydown', function (e) {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (e.ctrlKey && e.key === 'z') {
        e.preventDefault();
        undo();
      } else if (e.ctrlKey && (e.key === 'y' || (e.shiftKey && e.key === 'Z'))) {
        e.preventDefault();
        redo();
      }
    });

    els.pdfOrientationToggle.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-orientation]');
      if (!btn) return;
      setActiveButton(els.pdfOrientationToggle, '.pill-btn', btn);
    });

    els.pdfScaleRange.addEventListener('input', function () {
      els.pdfScaleVal.textContent = Math.round(els.pdfScaleRange.value) + '%';
      global.BoothStrip.applyPrintStyles();
    });

    els.pdfPaperSize.addEventListener('change', function () {
      global.BoothStrip.applyPrintStyles();
    });
  }

  function init() {
    cacheElements();
    els.currentDatePreview.textContent = global.BoothStrip.formatDateString(new Date());
    appState.caption = els.customCaption.value;
    appState.showDateStamp = els.showDateStamp.checked;

    updateShotCounter();
    updateExportButtons();
    bindEvents();

    global.BoothCamera.init(els.webcam, els.viewportWrapper, updateHeaderStatus, els.decorativeOverlayCanvas).then(function () {
      updateMirrorButtonUI();
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);

