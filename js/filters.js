/* ==========================================================================
   BoothFilters - Real-Time CSS & Canvas Filter Presets
   ========================================================================== */

(function (global) {
  'use strict';

  var FILTERS = {
    normal: {
      label: 'Normal',
      css: 'none',
      overlay: null,
      vignette: 0
    },
    bw: {
      label: 'Noir B&W',
      css: 'grayscale(100%) contrast(128%) brightness(102%)',
      overlay: null,
      vignette: 0.22
    },
    vintage: {
      label: 'Retro 90s',
      css: 'sepia(42%) contrast(108%) brightness(104%) saturate(120%) hue-rotate(-6deg)',
      overlay: { color: 'rgba(255, 198, 120, 0.12)', mode: 'screen' },
      vignette: 0.24
    },
    cyber: {
      label: 'Cyber Neon',
      css: 'contrast(125%) saturate(165%) hue-rotate(14deg) brightness(104%)',
      overlay: { color: 'rgba(92, 225, 230, 0.10)', mode: 'screen' },
      vignette: 0.16
    },
    warmth: {
      label: 'Golden Sun',
      css: 'sepia(24%) saturate(145%) brightness(108%) contrast(104%)',
      overlay: { color: 'rgba(255, 175, 64, 0.14)', mode: 'soft-light' },
      vignette: 0.1
    },
    vibrant: {
      label: 'Vivid Pop',
      css: 'saturate(175%) contrast(116%) brightness(105%)',
      overlay: null,
      vignette: 0
    },
    dreamy: {
      label: 'Pastel Dream',
      css: 'brightness(112%) contrast(92%) saturate(118%) sepia(10%)',
      overlay: { color: 'rgba(255, 168, 220, 0.16)', mode: 'screen' },
      vignette: 0.08
    }
  };

  function getPreset(name) {
    return FILTERS[name] || FILTERS.normal;
  }

  function getCssFilter(name) {
    return getPreset(name).css;
  }

  /**
   * Draws source image/video/canvas onto target canvas context with mirroring,
   * center-cover cropping, and the chosen color filter + subtle Y2K overlays.
   */
  function drawFilteredSource(ctx, source, srcWidth, srcHeight, destWidth, destHeight, options) {
    var opts = options || {};
    var filterName = opts.filterName || 'normal';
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
  }

  global.BoothFilters = {
    FILTERS: FILTERS,
    getPreset: getPreset,
    getCssFilter: getCssFilter,
    drawFilteredSource: drawFilteredSource
  };
})(window);
