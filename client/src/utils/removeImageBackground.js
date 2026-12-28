function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image for background removal.'));
    img.src = src;
  });
}

function colorDistance(r1, g1, b1, r2, g2, b2) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Strips open, edge-connected studio backgrounds into a lossless transparent PNG
 * while using a 2-sided enclosure barrier so narrow white stripes, collars, or
 * light garment patterns touching the hem/edges are never eaten away.
 */
export async function removeImageBackground(source, tolerance = 24) {
  let objectUrl = '';
  let src = '';

  if (source instanceof File || source instanceof Blob) {
    objectUrl = URL.createObjectURL(source);
    src = objectUrl;
  } else {
    src = String(source || '');
  }

  try {
    const img = await loadImageElement(src);
    const maxDim = 2048;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, width, height);

    const imageData = ctx.getImageData(0, 0, width, height);
    const data = imageData.data;

    // Sample border pixels to estimate dominant background RGB (using median to ignore outliers)
    const rList = [];
    const gList = [];
    const bList = [];
    const stepX = Math.max(1, Math.floor(width / 28));
    const stepY = Math.max(1, Math.floor(height / 28));

    const pushSample = (idx) => {
      if (data[idx + 3] > 20) {
        rList.push(data[idx]);
        gList.push(data[idx + 1]);
        bList.push(data[idx + 2]);
      }
    };

    for (let x = 0; x < width; x += stepX) {
      pushSample(x * 4);
      pushSample(((height - 1) * width + x) * 4);
    }
    for (let y = 0; y < height; y += stepY) {
      pushSample(y * width * 4);
      pushSample((y * width + (width - 1)) * 4);
    }

    if (rList.length === 0) {
      const existingBlob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
      return new File([existingBlob], 'cutout.png', { type: 'image/png' });
    }

    const median = (arr) => {
      const sorted = [...arr].sort((a, b) => a - b);
      return sorted[Math.floor(sorted.length / 2)];
    };

    const bgR = median(rList);
    const bgG = median(gList);
    const bgB = median(bList);

    const total = width * height;
    const isBgCandidate = new Uint8Array(total);
    for (let i = 0; i < total; i++) {
      const o = i * 4;
      if (data[o + 3] < 15) {
        isBgCandidate[i] = 1;
      } else {
        const dist = colorDistance(data[o], data[o + 1], data[o + 2], bgR, bgG, bgB);
        if (dist <= tolerance) {
          isBgCandidate[i] = 1;
        }
      }
    }

    // 2-sided enclosure barrier: block flood-fill inside narrow stripes/gaps flanked on
    // both left & right (or top & bottom) by foreground product pixels within scanR.
    const scanR = Math.max(8, Math.round(Math.min(width, height) * 0.025));
    const enclosed = new Uint8Array(total);

    for (let y = 0; y < height; y++) {
      const rowOff = y * width;
      for (let x = 0; x < width; x++) {
        const pos = rowOff + x;
        if (!isBgCandidate[pos]) continue;

        let hitLeft = false;
        let hitRight = false;
        for (let dx = 1; dx <= scanR; dx++) {
          if (!hitLeft && x - dx >= 0 && !isBgCandidate[pos - dx]) hitLeft = true;
          if (!hitRight && x + dx < width && !isBgCandidate[pos + dx]) hitRight = true;
          if (hitLeft && hitRight) break;
        }
        if (hitLeft && hitRight) {
          enclosed[pos] = 1;
          continue;
        }

        let hitTop = false;
        let hitBottom = false;
        for (let dy = 1; dy <= scanR; dy++) {
          if (!hitTop && y - dy >= 0 && !isBgCandidate[pos - dy * width]) hitTop = true;
          if (!hitBottom && y + dy < height && !isBgCandidate[pos + dy * width]) hitBottom = true;
          if (hitTop && hitBottom) break;
        }
        if (hitTop && hitBottom) {
          enclosed[pos] = 1;
        }
      }
    }

    const visited = new Uint8Array(total);
    const removed = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    function tryEnqueue(x, y) {
      if (x < 0 || x >= width || y < 0 || y >= height) return;
      const pos = y * width + x;
      if (visited[pos]) return;
      visited[pos] = 1;

      if (!isBgCandidate[pos] || enclosed[pos]) return;

      removed[pos] = 1;
      data[pos * 4 + 3] = 0;
      queue[tail++] = pos;
    }

    for (let x = 0; x < width; x++) {
      tryEnqueue(x, 0);
      tryEnqueue(x, height - 1);
    }
    for (let y = 0; y < height; y++) {
      tryEnqueue(0, y);
      tryEnqueue(width - 1, y);
    }

    while (head < tail) {
      const pos = queue[head++];
      const x = pos % width;
      const y = (pos - x) / width;
      tryEnqueue(x + 1, y);
      tryEnqueue(x - 1, y);
      tryEnqueue(x, y + 1);
      tryEnqueue(x, y - 1);
    }

    // Smooth 1px outer silhouette feathering without touching interior stripes
    const softTol = tolerance + 16;
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const pos = y * width + x;
        if (removed[pos] || enclosed[pos]) continue;
        const touchesRemoved =
          removed[pos - 1] || removed[pos + 1] || removed[pos - width] || removed[pos + width];
        if (!touchesRemoved) continue;

        const offset = pos * 4;
        const dist = colorDistance(data[offset], data[offset + 1], data[offset + 2], bgR, bgG, bgB);
        if (dist <= softTol) {
          const factor = Math.max(0.15, (dist - tolerance) / 16);
          data[offset + 3] = Math.round(data[offset + 3] * factor * 0.72);
        }
      }
    }

    ctx.putImageData(imageData, 0, 0);

    // Trim excess transparent margin while keeping crisp native pixels
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    let outCanvas = canvas;
    if (maxX >= minX && maxY >= minY) {
      const pad = 14;
      const sx = Math.max(0, minX - pad);
      const sy = Math.max(0, minY - pad);
      const sw = Math.min(width - sx, maxX - minX + 1 + pad * 2);
      const sh = Math.min(height - sy, maxY - minY + 1 + pad * 2);

      outCanvas = document.createElement('canvas');
      outCanvas.width = sw;
      outCanvas.height = sh;
      outCanvas.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
    }

    const blob = await new Promise((resolve) => outCanvas.toBlob(resolve, 'image/png'));
    return new File([blob], `cutout-${Date.now()}.png`, { type: 'image/png' });
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}
