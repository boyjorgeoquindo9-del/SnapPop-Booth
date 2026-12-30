/* ==========================================================================
   BoothCamera - Webcam Stream, Switching, Mirroring & High-Res Capture
   ========================================================================== */

(function (global) {
  'use strict';

  var CAPTURE_WIDTH = 1200;
  var CAPTURE_HEIGHT = 900;

  var state = {
    videoEl: null,
    viewportEl: null,
    stream: null,
    devices: [],
    currentDeviceIndex: 0,
    facingMode: 'user',
    isMirrored: true,
    isReady: false,
    isDemoMode: false,
    activeFilter: 'normal',
    demoCanvas: null,
    demoRafId: null,
    onStatusChange: null
  };

  function notifyStatus(type, text) {
    if (typeof state.onStatusChange === 'function') {
      state.onStatusChange(type, text);
    }
  }

  function stopStream() {
    if (state.stream) {
      state.stream.getTracks().forEach(function (track) {
        track.stop();
      });
      state.stream = null;
    }
  }

  function stopDemoMode() {
    if (state.demoRafId) {
      cancelAnimationFrame(state.demoRafId);
      state.demoRafId = null;
    }
    if (state.demoCanvas && state.demoCanvas.parentNode) {
      state.demoCanvas.parentNode.removeChild(state.demoCanvas);
    }
    state.demoCanvas = null;
    state.isDemoMode = false;
  }

  function removeFallbackOverlay() {
    if (!state.viewportEl) return;
    var existing = state.viewportEl.querySelector('.camera-fallback-overlay');
    if (existing) {
      existing.parentNode.removeChild(existing);
    }
  }

  function applyMirrorVisual() {
    if (state.videoEl) {
      state.videoEl.classList.toggle('mirrored', state.isMirrored);
    }
    if (state.demoCanvas) {
      state.demoCanvas.style.transform = state.isMirrored ? 'scaleX(-1)' : 'none';
    }
  }

  function applyFilterVisual() {
    var css = global.BoothFilters ? global.BoothFilters.getCssFilter(state.activeFilter) : 'none';
    if (state.videoEl) {
      state.videoEl.style.filter = css;
    }
    if (state.demoCanvas) {
      state.demoCanvas.style.filter = css;
    }
  }

  function showFallbackOverlay(message) {
    if (!state.viewportEl) return;
    removeFallbackOverlay();

    var overlay = document.createElement('div');
    overlay.className = 'camera-fallback-overlay';
    overlay.innerHTML =
      '<h3>📷 Camera Access Needed</h3>' +
      '<p>' + message + '</p>' +
      '<div class="fallback-actions">' +
      '  <button type="button" class="fallback-btn primary" data-action="retry">🔄 Retry Camera</button>' +
      '  <button type="button" class="fallback-btn secondary" data-action="demo">✨ Use Demo Cam</button>' +
      '</div>';

    overlay.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-action]');
      if (!btn) return;
      if (btn.dataset.action === 'retry') {
        startCamera();
      } else if (btn.dataset.action === 'demo') {
        enableDemoMode();
      }
    });

    state.viewportEl.appendChild(overlay);
  }

  function enableDemoMode() {
    stopStream();
    removeFallbackOverlay();
    stopDemoMode();

    state.isDemoMode = true;
    state.isReady = true;

    var canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 720;
    canvas.className = 'demo-feed-canvas';
    state.viewportEl.insertBefore(canvas, state.viewportEl.firstChild);
    state.demoCanvas = canvas;

    if (state.videoEl) {
      state.videoEl.classList.add('hidden');
    }

    applyMirrorVisual();
    applyFilterVisual();
    notifyStatus('demo', 'Demo Cam Active');

    var ctx = canvas.getContext('2d');
    var startTime = performance.now();

    function renderDemoFrame(now) {
      if (!state.isDemoMode) return;
      var t = (now - startTime) * 0.001;
      var w = canvas.width;
      var h = canvas.height;

      var grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#ff85c0');
      grad.addColorStop(0.5, '#ffe066');
      grad.addColorStop(1, '#7afcff');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      for (var i = 0; i < 6; i++) {
        var bx = w * 0.15 + ((i * 150 + t * 35) % (w * 0.85));
        var by = h * 0.2 + Math.sin(t * 1.6 + i) * 70 + (i % 3) * 140;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(24,24,27,0.12)';
        ctx.beginPath();
        ctx.arc(bx, by, 26 + (i % 3) * 12, 0, Math.PI * 2);
        ctx.fill();
      }

      var cx = w / 2;
      var cy = h / 2 + Math.sin(t * 2.2) * 12;
      ctx.fillStyle = '#ffe066';
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, 130, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(cx - 46, cy - 28, 16, 0, Math.PI * 2);
      ctx.arc(cx + 46, cy - 28, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ff6b9d';
      ctx.beginPath();
      ctx.arc(cx - 72, cy + 8, 18, 0, Math.PI * 2);
      ctx.arc(cx + 72, cy + 8, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy + 12, 58, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();

      ctx.fillStyle = '#18181b';
      ctx.font = 'bold 28px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('★ Y2K DEMO BOOTH ★', cx, h - 54);

      state.demoRafId = requestAnimationFrame(renderDemoFrame);
    }

    state.demoRafId = requestAnimationFrame(renderDemoFrame);
  }

  function refreshDevices() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      return Promise.resolve([]);
    }
    return navigator.mediaDevices.enumerateDevices().then(function (all) {
      state.devices = all.filter(function (d) {
        return d.kind === 'videoinput';
      });
      return state.devices;
    }).catch(function () {
      return [];
    });
  }

  function startCamera(preferredDeviceId) {
    stopDemoMode();
    removeFallbackOverlay();
    stopStream();

    if (state.videoEl) {
      state.videoEl.classList.remove('hidden');
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      state.isReady = false;
      notifyStatus('error', 'Camera Unsupported');
      showFallbackOverlay('This browser or context does not support live webcam access. Try HTTPS/localhost or use Demo Cam!');
      return Promise.resolve(false);
    }

    notifyStatus('loading', 'Starting Camera...');

    var videoConstraints = {
      width: { ideal: 1280 },
      height: { ideal: 960 }
    };

    if (preferredDeviceId) {
      videoConstraints.deviceId = { exact: preferredDeviceId };
    } else {
      videoConstraints.facingMode = state.facingMode;
    }

    return navigator.mediaDevices.getUserMedia({
      video: videoConstraints,
      audio: false
    }).then(function (stream) {
      state.stream = stream;
      state.videoEl.srcObject = stream;
      return state.videoEl.play().then(function () {
        state.isReady = true;
        applyMirrorVisual();
        applyFilterVisual();
        notifyStatus('ready', 'Camera Ready');
        return refreshDevices();
      }).then(function () {
        return true;
      });
    }).catch(function (err) {
      state.isReady = false;
      var msg = 'Please allow camera permissions to use the photobooth, or test it with Demo Cam!';
      if (err && err.name === 'NotFoundError') {
        msg = 'No webcam was detected on this device. Plug in a camera or try Demo Cam!';
      } else if (err && err.name === 'NotAllowedError') {
        msg = 'Camera access was blocked. Allow permission in your browser bar and click Retry, or use Demo Cam!';
      }
      notifyStatus('error', 'Camera Unavailable');
      showFallbackOverlay(msg);
      return false;
    });
  }

  function init(videoEl, viewportEl, onStatusChange) {
    state.videoEl = videoEl;
    state.viewportEl = viewportEl;
    state.onStatusChange = onStatusChange;
    applyMirrorVisual();
    return startCamera();
  }

  function setFilter(filterName) {
    state.activeFilter = filterName || 'normal';
    applyFilterVisual();
  }

  function toggleMirror() {
    state.isMirrored = !state.isMirrored;
    applyMirrorVisual();
    return state.isMirrored;
  }

  function switchCamera() {
    if (state.isDemoMode) {
      return startCamera();
    }
    if (state.devices.length > 1) {
      state.currentDeviceIndex = (state.currentDeviceIndex + 1) % state.devices.length;
      return startCamera(state.devices[state.currentDeviceIndex].deviceId);
    }
    state.facingMode = state.facingMode === 'user' ? 'environment' : 'user';
    state.isMirrored = state.facingMode !== 'environment';
    applyMirrorVisual();
    return startCamera();
  }

  function captureShot(offscreenCanvas, filterName) {
    var source = state.isDemoMode ? state.demoCanvas : state.videoEl;
    if (!source || !state.isReady) {
      return null;
    }

    var srcW = state.isDemoMode ? source.width : (source.videoWidth || 1280);
    var srcH = state.isDemoMode ? source.height : (source.videoHeight || 960);
    if (!srcW || !srcH) return null;

    offscreenCanvas.width = CAPTURE_WIDTH;
    offscreenCanvas.height = CAPTURE_HEIGHT;
    var ctx = offscreenCanvas.getContext('2d');

    global.BoothFilters.drawFilteredSource(ctx, source, srcW, srcH, CAPTURE_WIDTH, CAPTURE_HEIGHT, {
      filterName: filterName || state.activeFilter,
      mirrored: state.isMirrored
    });

    return {
      dataUrl: offscreenCanvas.toDataURL('image/png'),
      width: CAPTURE_WIDTH,
      height: CAPTURE_HEIGHT
    };
  }

  global.BoothCamera = {
    init: init,
    startCamera: startCamera,
    enableDemoMode: enableDemoMode,
    setFilter: setFilter,
    toggleMirror: toggleMirror,
    switchCamera: switchCamera,
    captureShot: captureShot,
    isMirrored: function () { return state.isMirrored; },
    isReady: function () { return state.isReady; },
    isDemoMode: function () { return state.isDemoMode; }
  };
})(window);

