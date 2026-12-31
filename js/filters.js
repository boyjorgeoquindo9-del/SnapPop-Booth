/* ==========================================================================
   BoothFilters - Real-Time CSS & Canvas Filter Presets & Decorative Overlays
   ========================================================================== */

(function (global) {
  'use strict';

  var FILTERS = {
    normal: { label: 'Normal', css: 'none', overlay: null, vignette: 0 },
    bw: { label: 'Noir B&W', css: 'grayscale(100%) contrast(128%) brightness(102%)', overlay: null, vignette: 0.22 },
    vintage: { label: 'Retro 90s', css: 'sepia(42%) contrast(108%) brightness(104%) saturate(120%) hue-rotate(-6deg)', overlay: { color: 'rgba(255, 198, 120, 0.12)', mode: 'screen' }, vignette: 0.24 },
    cyber: { label: 'Cyber Neon', css: 'contrast(125%) saturate(165%) hue-rotate(14deg) brightness(104%)', overlay: { color: 'rgba(92, 225, 230, 0.10)', mode: 'screen' }, vignette: 0.16 },
    warmth: { label: 'Golden Sun', css: 'sepia(24%) saturate(145%) brightness(108%) contrast(104%)', overlay: { color: 'rgba(255, 175, 64, 0.14)', mode: 'soft-light' }, vignette: 0.1 },
    vibrant: { label: 'Vivid Pop', css: 'saturate(175%) contrast(116%) brightness(105%)', overlay: null, vignette: 0 },
    dreamy: { label: 'Pastel Dream', css: 'brightness(112%) contrast(92%) saturate(118%) sepia(10%)', overlay: { color: 'rgba(255, 168, 220, 0.16)', mode: 'screen' }, vignette: 0.08 }
  };

  var DECORATIVE_OVERLAYS = {
    none: { label: 'None' },
    'heart-halo': { label: 'Heart Halo' },
    'dog-ears': { label: 'Dog Ears & Nose' },
    'flower-crown': { label: 'Flower Crown' },
    'pixel-sunglasses': { label: 'Pixel Sunglasses' },
    'soft-blush': { label: 'Soft Blush' }
  };

  var PIXEL_SHADES_MAP = [
    'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
    'BBBGWWGGWGGGBBBBBBGWWGGWGGGBBB',
    '..BGGWWGGWGGGB....BGGWWGGWGGGB',
    '..BGGGWWGGGGGB....BGGGWWGGGGGB',
    '...BGGGGGGGGB......BGGGGGGGGB.',
    '....BBBBBBBB........BBBBBBBB..'
  ];

  function getPreset(name) {
    return FILTERS[name] || FILTERS.normal;
  }

  function getCssFilter(name) {
    return getPreset(name).css;
  }

  function computeCoverCrop(srcWidth, srcHeight, destWidth, destHeight) {
    var srcAspect = srcWidth / srcHeight;
    var destAspect = destWidth / destHeight;
    var sx = 0;
    var sy = 0;
    var sw = srcWidth;
    var sh = srcHeight;

    if (srcAspect > destAspect) {
      sw = srcHeight * destAspect;
      sx = (srcWidth - sw) / 2;
    } else if (srcAspect < destAspect) {
      sh = srcWidth / destAspect;
      sy = (srcHeight - sh) / 2;
    }

    return { sx: sx, sy: sy, sw: sw, sh: sh };
  }

  function mapLandmark(lm, crop, srcWidth, srcHeight, destWidth, destHeight, mirrored) {
    var px = ((lm.x * srcWidth) - crop.sx) / crop.sw * destWidth;
    var py = ((lm.y * srcHeight) - crop.sy) / crop.sh * destHeight;
    if (mirrored) {
      px = destWidth - px;
    }
    return { x: px, y: py };
  }

  function drawHeartHalo(ctx, metrics, timeSec) {
    var fw = metrics.faceWidth;
    var hearts = ['💕', '💗', '💖', '💝', '💖', '💗', '💕'];
    var count = hearts.length;

    ctx.save();
    ctx.translate(metrics.forehead.x, metrics.forehead.y);
    ctx.rotate(metrics.angle);

    var glow = ctx.createRadialGradient(0, -fw * 0.38, fw * 0.05, 0, -fw * 0.38, fw * 0.62);
    glow.addColorStop(0, 'rgba(255, 112, 184, 0.28)');
    glow.addColorStop(1, 'rgba(255, 112, 184, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -fw * 0.38, fw * 0.62, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (var i = 0; i < count; i++) {
      var t = (i / (count - 1)) * 2 - 1;
      var bob = Math.sin(timeSec * 3 + i * 0.9) * (fw * 0.025);
      var hx = t * fw * 0.48;
      var hy = -fw * 0.26 - (1 - t * t) * fw * 0.22 + bob;
      var size = Math.round(fw * (0.165 - Math.abs(t) * 0.045));

      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(t * 0.24);
      ctx.font = size + 'px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      ctx.fillText(hearts[i], 0, 0);
      ctx.restore();
    }

    var spSize = Math.round(fw * 0.095);
    ctx.font = spSize + 'px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    ctx.fillText('✨', -fw * 0.56, -fw * 0.32 + Math.sin(timeSec * 4) * fw * 0.02);
    ctx.fillText('✨', fw * 0.56, -fw * 0.32 + Math.cos(timeSec * 4) * fw * 0.02);

    ctx.restore();
  }

  function drawDogEarsAndNose(ctx, metrics) {
    var fw = metrics.faceWidth;

    ctx.save();
    ctx.translate(metrics.forehead.x, metrics.forehead.y);
    ctx.rotate(metrics.angle);

    [-1, 1].forEach(function (side) {
      ctx.save();
      ctx.scale(side, 1);

      var earGrad = ctx.createLinearGradient(fw * 0.22, -fw * 0.2, fw * 0.58, fw * 0.38);
      earGrad.addColorStop(0, '#8d5524');
      earGrad.addColorStop(1, '#5c3317');

      ctx.beginPath();
      ctx.moveTo(fw * 0.2, -fw * 0.02);
      ctx.bezierCurveTo(fw * 0.32, -fw * 0.32, fw * 0.58, -fw * 0.26, fw * 0.64, fw * 0.14);
      ctx.bezierCurveTo(fw * 0.68, fw * 0.38, fw * 0.52, fw * 0.5, fw * 0.42, fw * 0.36);
      ctx.bezierCurveTo(fw * 0.34, fw * 0.24, fw * 0.26, fw * 0.14, fw * 0.2, -fw * 0.02);
      ctx.closePath();

      ctx.fillStyle = earGrad;
      ctx.fill();
      ctx.lineWidth = Math.max(2, fw * 0.016);
      ctx.strokeStyle = '#3b1f0e';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(fw * 0.29, fw * 0.01);
      ctx.bezierCurveTo(fw * 0.38, -fw * 0.14, fw * 0.5, -fw * 0.08, fw * 0.54, fw * 0.18);
      ctx.bezierCurveTo(fw * 0.55, fw * 0.29, fw * 0.47, fw * 0.32, fw * 0.42, fw * 0.22);
      ctx.closePath();
      ctx.fillStyle = '#d49a6a';
      ctx.fill();

      ctx.restore();
    });

    ctx.restore();

    ctx.save();
    ctx.translate(metrics.noseTip.x, metrics.noseTip.y);
    ctx.rotate(metrics.angle);

    var nw = fw * 0.21;
    var nh = fw * 0.14;

    ctx.beginPath();
    ctx.moveTo(0, nh * 0.58);
    ctx.bezierCurveTo(-nw * 0.35, nh * 0.48, -nw * 0.6, nh * 0.05, -nw * 0.5, -nh * 0.32);
    ctx.bezierCurveTo(-nw * 0.42, -nh * 0.58, nw * 0.42, -nh * 0.58, nw * 0.5, -nh * 0.32);
    ctx.bezierCurveTo(nw * 0.6, nh * 0.05, nw * 0.35, nh * 0.48, 0, nh * 0.58);
    ctx.closePath();

    var noseGrad = ctx.createRadialGradient(-nw * 0.12, -nh * 0.22, nw * 0.03, 0, 0, nw * 0.6);
    noseGrad.addColorStop(0, '#4b3f3f');
    noseGrad.addColorStop(0.55, '#1f191a');
    noseGrad.addColorStop(1, '#09090b');
    ctx.fillStyle = noseGrad;
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.ellipse(-nw * 0.16, -nh * 0.18, nw * 0.15, nh * 0.11, -0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(24, 24, 27, 0.65)';
    ctx.lineWidth = Math.max(1.5, fw * 0.012);
    ctx.beginPath();
    ctx.moveTo(0, nh * 0.56);
    ctx.lineTo(0, nh * 0.78);
    ctx.stroke();

    ctx.restore();
  }

  function drawFlowerCrown(ctx, metrics) {
    var fw = metrics.faceWidth;
    var flowers = ['🌼', '🌸', '🌺', '🌸', '🌺', '🌸', '🌼'];
    var count = flowers.length;

    ctx.save();
    ctx.translate(metrics.forehead.x, metrics.forehead.y);
    ctx.rotate(metrics.angle);

    ctx.beginPath();
    ctx.moveTo(-fw * 0.52, fw * 0.12);
    ctx.quadraticCurveTo(0, -fw * 0.28, fw * 0.52, fw * 0.12);
    ctx.lineWidth = Math.max(3, fw * 0.032);
    ctx.strokeStyle = '#3f8f4e';
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (var i = 0; i < count; i++) {
      var u = i / (count - 1);
      var inv = 1 - u;
      var p0x = -fw * 0.50;
      var p0y = fw * 0.10;
      var p1x = 0;
      var p1y = -fw * 0.26;
      var p2x = fw * 0.50;
      var p2y = fw * 0.10;

      var fx = inv * inv * p0x + 2 * inv * u * p1x + u * u * p2x;
      var fy = inv * inv * p0y + 2 * inv * u * p1y + u * u * p2y;

      var dx = 2 * inv * (p1x - p0x) + 2 * u * (p2x - p1x);
      var dy = 2 * inv * (p1y - p0y) + 2 * u * (p2y - p1y);
      var tangentAngle = Math.atan2(dy, dx);

      var distFromCenter = Math.abs(u - 0.5) * 2;
      var fSize = Math.round(fw * (0.205 - distFromCenter * 0.06));

      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(tangentAngle * 0.6);

      ctx.fillStyle = '#56b365';
      ctx.beginPath();
      ctx.ellipse(-fSize * 0.42, fSize * 0.16, fSize * 0.26, fSize * 0.12, -0.5, 0, Math.PI * 2);
      ctx.ellipse(fSize * 0.42, fSize * 0.16, fSize * 0.26, fSize * 0.12, 0.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = fSize + 'px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      ctx.fillText(flowers[i], 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawPixelSunglasses(ctx, metrics) {
    var cols = PIXEL_SHADES_MAP[0].length;
    var rows = PIXEL_SHADES_MAP.length;
    var totalWidth = metrics.eyeSpan * 1.44;
    var px = totalWidth / cols;
    var startX = -totalWidth / 2;
    var startY = -(rows * px) * 0.36;

    ctx.save();
    ctx.translate(metrics.eyeMid.x, metrics.eyeMid.y);
    ctx.rotate(metrics.angle);

    for (var r = 0; r < rows; r++) {
      var line = PIXEL_SHADES_MAP[r];
      for (var c = 0; c < line.length; c++) {
        var ch = line[c];
        if (ch === '.') continue;
        if (ch === 'B') ctx.fillStyle = '#09090b';
        else if (ch === 'G') ctx.fillStyle = '#1f2937';
        else if (ch === 'W') ctx.fillStyle = '#ffffff';
        ctx.fillRect(startX + c * px, startY + r * px, px + 0.6, px + 0.6);
      }
    }

    ctx.restore();
  }

  function drawSoftBlush(ctx, metrics) {
    var fw = metrics.faceWidth;
    var r = fw * 0.21;

    [metrics.blushLeft, metrics.blushRight].forEach(function (pt) {
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(metrics.angle);
      ctx.scale(1.22, 0.85);

      var grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      grad.addColorStop(0, 'rgba(255, 92, 160, 0.45)');
      grad.addColorStop(0.5, 'rgba(255, 130, 185, 0.24)');
      grad.addColorStop(1, 'rgba(255, 130, 185, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function extractFaceMetrics(landmarks, crop, srcWidth, srcHeight, destWidth, destHeight, mirrored) {
    function pt(idx) {
      return mapLandmark(landmarks[idx], crop, srcWidth, srcHeight, destWidth, destHeight, mirrored);
    }

    var eyeAOuter = pt(33);
    var eyeAInner = pt(133);
    var eyeBOuter = pt(263);
    var eyeBInner = pt(362);

    var eyeACenter = { x: (eyeAOuter.x + eyeAInner.x) / 2, y: (eyeAOuter.y + eyeAInner.y) / 2 };
    var eyeBCenter = { x: (eyeBOuter.x + eyeBInner.x) / 2, y: (eyeBOuter.y + eyeBInner.y) / 2 };

    var eyeL = eyeACenter.x <= eyeBCenter.x ? eyeACenter : eyeBCenter;
    var eyeR = eyeACenter.x <= eyeBCenter.x ? eyeBCenter : eyeACenter;

    var outerL = eyeAOuter.x <= eyeBOuter.x ? eyeAOuter : eyeBOuter;
    var outerR = eyeAOuter.x <= eyeBOuter.x ? eyeBOuter : eyeAOuter;

    var angle = Math.atan2(eyeR.y - eyeL.y, eyeR.x - eyeL.x);
    var eyeSpan = Math.hypot(outerR.x - outerL.x, outerR.y - outerL.y);
    var eyeMid = { x: (eyeL.x + eyeR.x) / 2, y: (eyeL.y + eyeR.y) / 2 };

    var cheekEdgeA = pt(234);
    var cheekEdgeB = pt(454);
    var faceWidth = Math.max(
      Math.hypot(cheekEdgeB.x - cheekEdgeA.x, cheekEdgeB.y - cheekEdgeA.y),
      eyeSpan * 1.45
    );

    return {
      angle: angle,
      eyeSpan: eyeSpan,
      eyeMid: eyeMid,
      faceWidth: faceWidth,
      forehead: pt(10),
      noseTip: pt(1),
      blushLeft: pt(50),
      blushRight: pt(280)
    };
  }

  function drawFaceTrackedOverlay(ctx, srcWidth, srcHeight, destWidth, destHeight, faces, decName, options) {
    if (!decName || decName === 'none' || !faces || !faces.length) return;
    if (!srcWidth || !srcHeight || !destWidth || !destHeight) return;

    var opts = options || {};
    var mirrored = Boolean(opts.mirrored);
    var timeSec = typeof opts.time === 'number' ? opts.time : 0;
    var crop = computeCoverCrop(srcWidth, srcHeight, destWidth, destHeight);

    for (var i = 0; i < faces.length; i++) {
      var landmarks = faces[i];
      if (!landmarks || landmarks.length < 455) continue;

      var metrics = extractFaceMetrics(landmarks, crop, srcWidth, srcHeight, destWidth, destHeight, mirrored);
      if (decName === 'heart-halo') {
        drawHeartHalo(ctx, metrics, timeSec);
      } else if (decName === 'dog-ears') {
        drawDogEarsAndNose(ctx, metrics);
      } else if (decName === 'flower-crown') {
        drawFlowerCrown(ctx, metrics);
      } else if (decName === 'pixel-sunglasses') {
        drawPixelSunglasses(ctx, metrics);
      } else if (decName === 'soft-blush') {
        drawSoftBlush(ctx, metrics);
      }
    }
  }

  function drawDecorativeOverlay() {
    // Decorative overlays are now real-time face-tracked via drawFaceTrackedOverlay.
  }

  /**
   * Draws source image/video/canvas onto target canvas context with mirroring,
   * center-cover cropping, and the chosen color filter + subtle Y2K overlays.
   */
  function drawFilteredSource(ctx, source, srcWidth, srcHeight, destWidth, destHeight, options) {
    var opts = options || {};
    var filterName = opts.filterName || 'normal';
    var decorativeName = opts.decorativeName || 'none';
    var mirrored = Boolean(opts.mirrored);
    var preset = getPreset(filterName);

    // Compute cover crop from source so capture matches 4:3 viewfinder
    var srcAspect = srcWidth / srcHeight;
    var destAspect = destWidth / destHeight;
    var sx = 0;
    var sy = 0;
    var sw = srcWidth;
    var sh = srcHeight;

    if (srcAspect > destAspect) {
      sw = srcHeight * destAspect;
      sx = (srcWidth - sw) / 2;
    } else if (srcAspect < destAspect) {
      sh = srcWidth / destAspect;
      sy = (srcHeight - sh) / 2;
    }

    ctx.save();
    if ('filter' in ctx) {
      ctx.filter = preset.css;
    }

    if (mirrored) {
      ctx.translate(destWidth, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, destWidth, destHeight);
    ctx.restore();

    // Optional tonal overlay for extra photobooth character
    if (preset.overlay) {
      ctx.save();
      ctx.globalCompositeOperation = preset.overlay.mode || 'source-over';
      ctx.fillStyle = preset.overlay.color;
      ctx.fillRect(0, 0, destWidth, destHeight);
      ctx.restore();
    }

    // Optional subtle lens vignette
    if (preset.vignette > 0) {
      ctx.save();
      var cx = destWidth / 2;
      var cy = destHeight / 2;
      var innerR = Math.min(destWidth, destHeight) * 0.36;
      var outerR = Math.hypot(cx, cy);
      var grad = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(15,10,20,' + preset.vignette + ')');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, destWidth, destHeight);
      ctx.restore();
    }

    // Layer 2: Decorative Overlay drawn ON TOP of the color filter
    drawDecorativeOverlay(ctx, destWidth, destHeight, decorativeName);
  }

  global.BoothFilters = {
    FILTERS: FILTERS,
    DECORATIVE_OVERLAYS: DECORATIVE_OVERLAYS,
    getPreset: getPreset,
    getCssFilter: getCssFilter,
    drawDecorativeOverlay: drawDecorativeOverlay,
    drawFaceTrackedOverlay: drawFaceTrackedOverlay,
    drawFilteredSource: drawFilteredSource
  };
})(window);
