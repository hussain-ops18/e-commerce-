import fs from 'fs/promises';
import path from 'path';
import { persistUploadedImage, UPLOADS_DIR } from '../utils/upload.js';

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

async function resolveImageBuffer(imageUrl) {
  const raw = String(imageUrl || '').trim();
  if (!raw) {
    throw new Error('Product image URL is required to generate a 3D model.');
  }

  if (raw.startsWith('/uploads/')) {
    const safeName = path.basename(raw);
    const fullPath = path.join(UPLOADS_DIR, safeName);
    const buffer = await fs.readFile(fullPath);
    const ext = path.extname(safeName).toLowerCase();
    const mime =
      ext === '.jpg' || ext === '.jpeg'
        ? 'image/jpeg'
        : ext === '.webp'
          ? 'image/webp'
          : 'image/png';
    return { buffer, mime, filename: safeName };
  }

  if (raw.startsWith('data:image/')) {
    const match = raw.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) {
      throw new Error('Unsupported data URL format for 3D generation.');
    }
    return {
      buffer: Buffer.from(match[2], 'base64'),
      mime: match[1],
      filename: 'product.png',
    };
  }

  const parsed = new URL(raw);
  if (!['http:', 'https:'].includes(parsed.protocol) || isBlockedHost(parsed.hostname)) {
    throw new Error('Only public HTTP/HTTPS or uploaded images are supported.');
  }

  const res = await fetch(parsed.toString(), { signal: AbortSignal.timeout(12000) });
  if (!res.ok) {
    throw new Error(`Could not fetch source image (HTTP ${res.status}).`);
  }
  const mime = (res.headers.get('content-type') || 'image/png').split(';')[0].trim();
  const buffer = Buffer.from(await res.arrayBuffer());
  return { buffer, mime, filename: 'product.png' };
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function generateWithTripo({ buffer, mime, filename }, apiKey) {
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mime }), filename);

  const upRes = await fetch('https://api.tripo3d.ai/v2/openapi/upload', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
    signal: AbortSignal.timeout(20000),
  });
  const upJson = await upRes.json().catch(() => ({}));
  const fileToken = upJson?.data?.image_token;
  if (!upRes.ok || !fileToken) {
    throw new Error(upJson?.message || 'Tripo3D image upload failed.');
  }

  const taskRes = await fetch('https://api.tripo3d.ai/v2/openapi/task', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      type: 'image_to_model',
      file: { type: mime.split('/')[1] || 'png', file_token: fileToken },
      texture: true,
      pbr: true,
    }),
    signal: AbortSignal.timeout(20000),
  });
  const taskJson = await taskRes.json().catch(() => ({}));
  const taskId = taskJson?.data?.task_id;
  if (!taskRes.ok || !taskId) {
    throw new Error(taskJson?.message || 'Tripo3D task creation failed.');
  }

  for (let i = 0; i < 40; i++) {
    await sleep(2500);
    const pollRes = await fetch(`https://api.tripo3d.ai/v2/openapi/task/${taskId}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(15000),
    });
    const pollJson = await pollRes.json().catch(() => ({}));
    const status = pollJson?.data?.status;
    if (status === 'success') {
      const glbUrl = pollJson?.data?.output?.pbr_model || pollJson?.data?.output?.model;
      if (!glbUrl) throw new Error('Tripo3D finished without returning a .glb model URL.');
      const glbRes = await fetch(glbUrl, { signal: AbortSignal.timeout(30000) });
      if (!glbRes.ok) throw new Error('Failed to download Tripo3D .glb file.');
      return { buffer: Buffer.from(await glbRes.arrayBuffer()), provider: 'tripo3d' };
    }
    if (['failed', 'cancelled', 'unknown'].includes(status)) {
      throw new Error(`Tripo3D generation ${status}.`);
    }
  }
  throw new Error('Tripo3D generation timed out.');
}

async function generateWithMeshy({ buffer, mime }, apiKey) {
  const dataUri = `data:${mime};base64,${buffer.toString('base64')}`;
  const res = await fetch('https://api.meshy.ai/openapi/v1/image-to-3d', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      image_url: dataUri,
      enable_pbr: true,
      should_remesh: true,
    }),
    signal: AbortSignal.timeout(20000),
  });
  const json = await res.json().catch(() => ({}));
  const taskId = json?.result;
  if (!res.ok || !taskId) {
    throw new Error(json?.message || 'Meshy task creation failed.');
  }

  for (let i = 0; i < 45; i++) {
    await sleep(3000);
    const pollRes = await fetch(`https://api.meshy.ai/openapi/v1/image-to-3d/${taskId}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(15000),
    });
    const pollJson = await pollRes.json().catch(() => ({}));
    if (pollJson?.status === 'SUCCEEDED') {
      const glbUrl = pollJson?.model_urls?.glb;
      if (!glbUrl) throw new Error('Meshy succeeded without a .glb download URL.');
      const glbRes = await fetch(glbUrl, { signal: AbortSignal.timeout(30000) });
      if (!glbRes.ok) throw new Error('Failed to download Meshy .glb file.');
      return { buffer: Buffer.from(await glbRes.arrayBuffer()), provider: 'meshy' };
    }
    if (['FAILED', 'EXPIRED'].includes(pollJson?.status)) {
      throw new Error(pollJson?.task_error?.message || `Meshy generation ${pollJson.status}.`);
    }
  }
  throw new Error('Meshy generation timed out.');
}

/**
 * Generates a real .glb 3D model from a product image using an explicitly
 * configured Tripo3D or Meshy API key.
 */
export async function generate3dModelFromImage({ imageUrl, settings = {} }) {
  const source = await resolveImageBuffer(imageUrl);

  const tripoKey = (process.env.TRIPO_API_KEY || '').trim();
  const meshyKey = (process.env.MESHY_API_KEY || '').trim();
  const preferred = settings.ai3dProvider || 'auto';

  let result;
  if (preferred === 'tripo') {
    if (!tripoKey) throw new Error('Tripo3D API key is not configured on server.');
    result = await generateWithTripo(source, tripoKey);
  } else if (preferred === 'meshy') {
    if (!meshyKey) throw new Error('Meshy API key is not configured on server.');
    result = await generateWithMeshy(source, meshyKey);
  } else if (tripoKey) {
    result = await generateWithTripo(source, tripoKey);
  } else if (meshyKey) {
    result = await generateWithMeshy(source, meshyKey);
  } else {
    throw new Error(
      'Configure TRIPO_API_KEY or MESHY_API_KEY in server/.env to generate .glb models.'
    );
  }

  const saved = await persistUploadedImage(
    {
      buffer: result.buffer,
      mimetype: 'model/gltf-binary',
      originalname: 'product-3d.glb',
    },
    'models'
  );

  return {
    model3dUrl: saved.url,
    provider: result.provider,
  };
}
