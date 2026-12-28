import { persistUploadedImage } from '../utils/upload.js';

function isBlockedHost(hostname) {
  const host = hostname.toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    host === '169.254.169.254'
  );
}

export async function uploadImage(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please select an image file to upload.' });
    }
    const folder = typeof req.body.folder === 'string' ? req.body.folder : 'products';
    const result = await persistUploadedImage(req.file, folder);
    return res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function fetchExternalImage(req, res, next) {
  try {
    const rawUrl = String(req.body?.url || '').trim();
    if (!rawUrl) {
      return res.status(400).json({ message: 'Image URL is required.' });
    }

    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return res.status(400).json({ message: 'Please enter a valid image URL.' });
    }

    if (!['http:', 'https:'].includes(parsed.protocol) || isBlockedHost(parsed.hostname)) {
      return res.status(400).json({ message: 'Only public HTTP/HTTPS image URLs are allowed.' });
    }

    const response = await fetch(parsed.toString(), {
      signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': 'KartVault-Image-Processor/1.0' },
    });

    if (!response.ok) {
      return res.status(400).json({ message: `Could not fetch image (HTTP ${response.status}).` });
    }

    const contentType = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!contentType.startsWith('image/')) {
      return res.status(400).json({ message: 'The provided URL did not return an image.' });
    }

    const arrayBuf = await response.arrayBuffer();
    if (arrayBuf.byteLength > 5 * 1024 * 1024) {
      return res.status(400).json({ message: 'Remote image must be 5 MB or smaller.' });
    }

    const base64 = Buffer.from(arrayBuf).toString('base64');
    return res.json({ dataUrl: `data:${contentType};base64,${base64}` });
  } catch (err) {
    next(err);
  }
}
