/* ==========================================================================
   BoothCamera - Webcam Stream, Switching, Mirroring & High-Res Capture
   ========================================================================== */

(function (global) {
  'use strict';

  var CAPTURE_WIDTH = 1200;
  var CAPTURE_HEIGHT = 900;
  var FACE_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task';
  var MEDIAPIPE_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm';
  var MEDIAPIPE_MODULE_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs';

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
    activeDecorative: 'none',
    overlayCanvas: null,
    demoCanvas: null,
    demoRafId: null,
    faceLandmarker: null,
    faceLandmarkerPromise: null,
    faceRafId: null,
    lastVideoTime: -1,
    lastFaceLandmarks: null,
    lastAnimTime: 0,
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

  function clearOverlayCanvas() {
    if (!state.overlayCanvas) return;
    var ctx = state.overlayCanvas.getContext('2d');
    ctx.clearRect(0, 0, state.overlayCanvas.width || 960, state.overlayCanvas.height || 720);
  }

  function stopFaceTrackingLoop() {
    if (state.faceRafId) {
      cancelAnimationFrame(state.faceRafId);
      state.faceRafId = null;
    }
    state.lastFaceLandmarks = null;
    state.lastVideoTime = -1;
    clearOverlayCanvas();
  }

  function loadMediaPipeVision() {
    if (global.MediaPipeVision && global.MediaPipeVision.FilesetResolver && global.MediaPipeVision.FaceLandmarker) {
      return Promise.resolve(global.MediaPipeVision);
    }

    return new Promise(function (resolve, reject) {
      var settled = false;
      function onReady() {
        if (settled) return;
        settled = true;
        global.removeEventListener('mediapipe-vision-ready', onReady);
        resolve(global.MediaPipeVision);
      }
      global.addEventListener('mediapipe-vision-ready', onReady);

      // Fallback dynamic import if module script has not dispatched yet
      setTimeout(function () {
        if (settled) return;
        if (global.MediaPipeVision && global.MediaPipeVision.FilesetResolver && global.MediaPipeVision.FaceLandmarker) {
          onReady();
          return;
        }
        import(MEDIAPIPE_MODULE_URL).then(function (mod) {
          if (settled) return;
          settled = true;
          global.removeEventListener('mediapipe-vision-ready', onReady);
          global.MediaPipeVision = {
            FilesetResolver: mod.FilesetResolver,
            FaceLandmarker: mod.FaceLandmarker
          };
          resolve(global.MediaPipeVision);
        }).catch(function (err) {
          if (settled) return;
          settled = true;
          global.removeEventListener('mediapipe-vision-ready', onReady);
          reject(err);
        });
      }, 600);
    });
  }

  function ensureFaceLandmarker() {
    if (state.faceLandmarker) return Promise.resolve(state.faceLandmarker);
    if (state.faceLandmarkerPromise) return state.faceLandmarkerPromise;

    state.faceLandmarkerPromise = loadMediaPipeVision().then(function (visionPkg) {
      return visionPkg.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL).then(function (fileset) {
        function createWithDelegate(delegate) {
          return visionPkg.FaceLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath: FACE_MODEL_URL,
              delegate: delegate
            },
            runningMode: 'VIDEO',
            numFaces: 2,
            minFaceDetectionConfidence: 0.5,
            minFacePresenceConfidence: 0.5,
            minTrackingConfidence: 0.5
          });
        }
        return createWithDelegate('GPU').catch(function () {
          return createWithDelegate('CPU');
        });
      });
    }).then(function (landmarker) {
      state.faceLandmarker = landmarker;
      return landmarker;
    }).catch(function (err) {
      console.warn('SnapPop AR Face Landmarker unavailable:', err);
      state.faceLandmarkerPromise = null;
      return null;
    });

    return state.faceLandmarkerPromise;
  }

  function renderFaceTrackingFrame(now) {
    if (state.activeDecorative === 'none' || state.isDemoMode) {
      stopFaceTrackingLoop();
      return;
    }

    state.lastAnimTime = now * 0.001;

    if (state.videoEl && state.isReady && state.videoEl.readyState >= 2) {
      if (state.faceLandmarker && state.videoEl.currentTime !== state.lastVideoTime) {
        state.lastVideoTime = state.videoEl.currentTime;
        try {
          var results = state.faceLandmarker.detectForVideo(state.videoEl, now);
          state.lastFaceLandmarks = (results && results.faceLandmarks) ? results.faceLandmarks : [];
        } catch (err) {
          state.lastFaceLandmarks = [];
        }
      }

      clearOverlayCanvas();
      if (state.overlayCanvas && global.BoothFilters && state.lastFaceLandmarks && state.lastFaceLandmarks.length > 0) {
        var srcW = state.videoEl.videoWidth || 1280;
        var srcH = state.videoEl.videoHeight || 960;
        var w = state.overlayCanvas.width || 960;
        var h = state.overlayCanvas.height || 720;
        var ctx = state.overlayCanvas.getContext('2d');
        global.BoothFilters.drawFaceTrackedOverlay(ctx, srcW, srcH, w, h, state.lastFaceLandmarks, state.activeDecorative, {
          mirrored: state.isMirrored,
          time: state.lastAnimTime
        });
      }
    } else {
      clearOverlayCanvas();
    }

    state.faceRafId = requestAnimationFrame(renderFaceTrackingFrame);
  }

  function startFaceTrackingLoop() {
    if (state.activeDecorative === 'none' || state.isDemoMode) {
      stopFaceTrackingLoop();
      return;
    }
    ensureFaceLandmarker();
    if (!state.faceRafId) {
      state.faceRafId = requestAnimationFrame(renderFaceTrackingFrame);
    }
  }

  function applyDecorativeVisual() {
    if (!state.overlayCanvas || !global.BoothFilters) return;
    if (state.activeDecorative === 'none' || state.isDemoMode) {
      stopFaceTrackingLoop();
      return;
    }
    startFaceTrackingLoop();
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
    stopFaceTrackingLoop();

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
        state.lastVideoTime = -1;
        applyMirrorVisual();
        applyFilterVisual();
        applyDecorativeVisual();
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

  function init(videoEl, viewportEl, onStatusChange, overlayCanvas) {
    state.videoEl = videoEl;
    state.viewportEl = viewportEl;
    state.onStatusChange = onStatusChange;
    state.overlayCanvas = overlayCanvas || document.getElementById('decorativeOverlayCanvas');
    if (state.overlayCanvas) {
      state.overlayCanvas.width = 960;
      state.overlayCanvas.height = 720;
    }
    applyMirrorVisual();
    applyDecorativeVisual();
    return startCamera();
  }

  function setFilter(filterName) {
    state.activeFilter = filterName || 'normal';
    applyFilterVisual();
  }

  function setDecorativeFilter(decorativeName) {
    state.activeDecorative = decorativeName || 'none';
    applyDecorativeVisual();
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

  function captureShot(offscreenCanvas, filterName, decorativeName) {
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
    var activeDec = decorativeName || state.activeDecorative || 'none';

    global.BoothFilters.drawFilteredSource(ctx, source, srcW, srcH, CAPTURE_WIDTH, CAPTURE_HEIGHT, {
      filterName: filterName || state.activeFilter,
      decorativeName: 'none',
      mirrored: state.isMirrored
    });

    if (!state.isDemoMode && activeDec !== 'none' && global.BoothFilters.drawFaceTrackedOverlay) {
      var facesToDraw = state.lastFaceLandmarks;
      if (state.faceLandmarker && state.videoEl && state.videoEl.readyState >= 2) {
        try {
          var freshNow = performance.now();
          if (state.videoEl.currentTime !== state.lastVideoTime) {
            state.lastVideoTime = state.videoEl.currentTime;
            var freshResults = state.faceLandmarker.detectForVideo(state.videoEl, freshNow);
            facesToDraw = (freshResults && freshResults.faceLandmarks) ? freshResults.faceLandmarks : [];
            state.lastFaceLandmarks = facesToDraw;
          }
        } catch (err) {
          // Graceful fallback: reuse last tracked landmarks if available
        }
      }

      if (facesToDraw && facesToDraw.length > 0) {
        global.BoothFilters.drawFaceTrackedOverlay(ctx, srcW, srcH, CAPTURE_WIDTH, CAPTURE_HEIGHT, facesToDraw, activeDec, {
          mirrored: state.isMirrored,
          time: state.lastAnimTime
        });
      }
    }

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
    setDecorativeFilter: setDecorativeFilter,
    toggleMirror: toggleMirror,
    switchCamera: switchCamera,
    captureShot: captureShot,
    isMirrored: function () { return state.isMirrored; },
    isReady: function () { return state.isReady; },
    isDemoMode: function () { return state.isDemoMode; }
  };
})(window);

