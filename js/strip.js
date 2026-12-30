/* ==========================================================================
   BoothStrip - High-Resolution Strip, 2x2 Grid & Polaroid Canvas Renderer
   ========================================================================== */

(function (global) {
  'use strict';

  var LAYOUTS = {
    strip: {
      totalShots: 4,
      cols: 1,
      rows: 4,
      canvasWidth: 900,
      padding: 56,
      gap: 32,
      photoWidth: 788,
      photoHeight: 591,
      footerHeight: 178
    },
    grid: {
      totalShots: 4,
      cols: 2,
      rows: 2,
      canvasWidth: 1440,
      padding: 64,
      gap: 36,
      photoWidth: 638,
      photoHeight: 478,
      footerHeight: 184
    },
    polaroid: {
      totalShots: 1,
      cols: 1,
      rows: 1,
      canvasWidth: 1080,
      padding: 76,
      gap: 0,
      photoWidth: 928,
      photoHeight: 696,
      footerHeight: 256
    }
  };

  var imageCache = {};

  function getLayout(format) {
    return LAYOUTS[format] || LAYOUTS.strip;
  }

  function getContrastInk(hexColor) {
    var hex = (hexColor || '#ffffff').replace('#', '');
    if (hex.length === 3) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    }
    var r = parseInt(hex.substr(0, 2), 16) || 0;
    var g = parseInt(hex.substr(2, 2), 16) || 0;
    var b = parseInt(hex.substr(4, 2), 16) || 0;
    var luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance < 0.45 ? '#ffffff' : '#18181b';
  }

  function loadImage(dataUrl) {
    if (imageCache[dataUrl]) {
      return Promise.resolve(imageCache[dataUrl]);
    }
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        imageCache[dataUrl] = img;
        resolve(img);
      };
      img.onerror = reject;
      img.src = dataUrl;
    });
  }

  function formatDateString(dateObj) {
    var d = dateObj || new Date();
    var month = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    var year = d.getFullYear();
    return month + '.' + day + '.' + year;
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawStickers(ctx, layout, totalH, sticker) {
    if (!sticker || sticker === 'none') return;

    var w = layout.canvasWidth;
    var pad = layout.padding;
    var footerTop = totalH - layout.footerHeight;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '52px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    ctx.save();
    ctx.translate(pad * 0.65, pad * 0.65);
    ctx.rotate(-0.18);
    ctx.fillText(sticker, 0, 0);
    ctx.restore();

    ctx.save();
    ctx.translate(w - pad * 0.65, pad * 0.65);
    ctx.rotate(0.18);
    ctx.fillText(sticker, 0, 0);
    ctx.restore();

    var footerMidY = footerTop + layout.footerHeight * 0.48;
    ctx.font = '58px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    ctx.save();
    ctx.translate(pad + 38, footerMidY);
    ctx.rotate(-0.12);
    ctx.fillText(sticker, 0, 0);
    ctx.restore();

    ctx.save();
    ctx.translate(w - pad - 38, footerMidY);
    ctx.rotate(0.12);
    ctx.fillText(sticker, 0, 0);
    ctx.restore();

    ctx.restore();
  }

  function render(canvas, options) {
    var opts = options || {};
    var format = opts.format || 'strip';
    var shots = opts.shots || [];
    var frameColor = opts.frameColor || '#ffffff';
    var caption = typeof opts.caption === 'string' ? opts.caption : '';
    var showDateStamp = Boolean(opts.showDateStamp);
    var sticker = opts.sticker || 'none';

    var layout = getLayout(format);
    var totalH =
      layout.padding +
      layout.rows * layout.photoHeight +
      (layout.rows - 1) * layout.gap +
      layout.footerHeight;

    canvas.width = layout.canvasWidth;
    canvas.height = totalH;

    var ctx = canvas.getContext('2d');
    var inkColor = getContrastInk(frameColor);
    var isDarkFrame = inkColor === '#ffffff';

    var loadPromises = [];
    for (var i = 0; i < layout.totalShots; i++) {
      if (shots[i] && shots[i].dataUrl) {
        loadPromises.push(loadImage(shots[i].dataUrl));
      } else {
        loadPromises.push(Promise.resolve(null));
      }
    }

    return Promise.all(loadPromises).then(function (images) {
      ctx.fillStyle = frameColor;
      ctx.fillRect(0, 0, layout.canvasWidth, totalH);

      ctx.strokeStyle = isDarkFrame ? 'rgba(255,255,255,0.22)' : 'rgba(24,24,27,0.16)';
      ctx.lineWidth = 6;
      ctx.strokeRect(12, 12, layout.canvasWidth - 24, totalH - 24);

      for (var idx = 0; idx < layout.totalShots; idx++) {
        var col = idx % layout.cols;
        var row = Math.floor(idx / layout.cols);
        var x = layout.padding + col * (layout.photoWidth + layout.gap);
        var y = layout.padding + row * (layout.photoHeight + layout.gap);
        var w = layout.photoWidth;
        var h = layout.photoHeight;

        ctx.save();
        drawRoundedRect(ctx, x, y, w, h, 8);
        ctx.clip();

        if (images[idx]) {
          ctx.drawImage(images[idx], x, y, w, h);
        } else {
          ctx.fillStyle = isDarkFrame ? '#27272a' : '#f1f1f5';
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = isDarkFrame ? '#a1a1aa' : '#71717a';
          ctx.font = 'bold 34px "Courier New", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('SHOT ' + (idx + 1), x + w / 2, y + h / 2);
        }
        ctx.restore();

        ctx.save();
        drawRoundedRect(ctx, x, y, w, h, 8);
        ctx.strokeStyle = isDarkFrame ? 'rgba(255,255,255,0.35)' : 'rgba(24,24,27,0.85)';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
      }

      var footerTop = totalH - layout.footerHeight;
      var centerX = layout.canvasWidth / 2;
      var cleanCaption = caption.trim();

      ctx.save();
      ctx.fillStyle = inkColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (cleanCaption) {
        var fontSize = format === 'polaroid' ? 46 : (format === 'grid' ? 44 : 38);
        ctx.font = '900 ' + fontSize + 'px "Trebuchet MS", "Segoe UI", sans-serif';
        var captionY = showDateStamp
          ? footerTop + layout.footerHeight * 0.36
          : footerTop + layout.footerHeight * 0.48;
        ctx.fillText(cleanCaption, centerX, captionY, layout.canvasWidth - layout.padding * 2.6);
      }

      if (showDateStamp) {
        var dateText = formatDateString(new Date()) + '  ★  SNAP POP BOOTH';
        ctx.font = 'bold 26px "Courier New", monospace';
        ctx.globalAlpha = 0.78;
        var dateY = cleanCaption
          ? footerTop + layout.footerHeight * 0.68
          : footerTop + layout.footerHeight * 0.5;
        ctx.fillText(dateText, centerX, dateY);
      }
      ctx.restore();

      drawStickers(ctx, layout, totalH, sticker);
      return canvas;
    });
  }

  function makeFilename(ext) {
    var d = new Date();
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var stamp =
      d.getFullYear() +
      pad(d.getMonth() + 1) +
      pad(d.getDate()) +
      '-' +
      pad(d.getHours()) +
      pad(d.getMinutes()) +
      pad(d.getSeconds());
    return 'snappop-photobooth-' + stamp + '.' + ext;
  }

  function triggerDownload(dataUrl, filename) {
    var link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function downloadPNG(canvas) {
    triggerDownload(canvas.toDataURL('image/png'), makeFilename('png'));
  }

  function downloadJPEG(canvas) {
    var temp = document.createElement('canvas');
    temp.width = canvas.width;
    temp.height = canvas.height;
    var ctx = temp.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, temp.width, temp.height);
    ctx.drawImage(canvas, 0, 0);
    triggerDownload(temp.toDataURL('image/jpeg', 0.95), makeFilename('jpg'));
  }

  function printStrip() {
    global.print();
  }

  global.BoothStrip = {
    LAYOUTS: LAYOUTS,
    getLayout: getLayout,
    formatDateString: formatDateString,
    render: render,
    downloadPNG: downloadPNG,
    downloadJPEG: downloadJPEG,
    printStrip: printStrip
  };
})(window);

