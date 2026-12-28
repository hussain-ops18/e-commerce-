import { StoreSettings } from '../models/StoreSettings.js';

const SECTION_FIELDS = {
  brand: [
    'storeName',
    'tagline',
    'logoUrl',
    'currencyCode',
    'currencySymbol',
    'shippingFee',
    'freeShippingThreshold',
  ],
  payment: [
    'enableCOD',
    'enableUPI',
    'upiId',
    'upiPayUrl',
    'upiQrCodeUrl',
    'upiMerchantName',
    'upiQrMode',
  ],
  headings: ['heroHeading', 'catalogHeading', 'carouselHeading', 'newsletterHeading'],
  bundle: ['bundleEnabled', 'bundleTitle', 'bundleSize', 'bundleDiscountAmount'],
  story: ['storyChapters'],
  faqs: ['faqs'],
  ai3d: ['ai3dProvider'],
};

const ALL_ALLOWED_FIELDS = Object.values(SECTION_FIELDS).flat();

async function getOrCreateSettings(withSnapshots = false) {
  let query = StoreSettings.findOne({ singletonKey: 'default' });
  if (withSnapshots) {
    query = query.select('+sectionSnapshots');
  }
  let settings = await query;
  if (!settings) {
    settings = await StoreSettings.create({ singletonKey: 'default' });
    if (withSnapshots) {
      settings = await StoreSettings.findOne({ singletonKey: 'default' }).select('+sectionSnapshots');
    }
  }
  return settings;
}

function sanitizeSettingsResponse(settings) {
  const obj = settings.toObject();
  delete obj.sectionSnapshots;
  delete obj.hfToken;
  delete obj.tripoApiKey;
  delete obj.meshyApiKey;
  delete obj.adminPinHash;
  delete obj.__v;
  return obj;
}

function buildAi3dStatus() {
  return {
    hfToken: Boolean(process.env.HF_TOKEN?.trim()),
    tripoApiKey: Boolean(process.env.TRIPO_API_KEY?.trim()),
    meshyApiKey: Boolean(process.env.MESHY_API_KEY?.trim()),
  };
}

export async function getPublicSettings(_req, res, next) {
  try {
    const settings = await getOrCreateSettings(false);
    return res.json({ settings: sanitizeSettingsResponse(settings) });
  } catch (err) {
    next(err);
  }
}

export async function getAdminSettings(_req, res, next) {
  try {
    const settings = await getOrCreateSettings(true);
    return res.json({
      settings: sanitizeSettingsResponse(settings),
      canUndoSections: Object.keys(settings.sectionSnapshots || {}),
      ai3dConfigured: buildAi3dStatus(settings),
    });
  } catch (err) {
    next(err);
  }
}

export async function updateSettings(req, res, next) {
  try {
    const settings = await getOrCreateSettings(true);
    const snapshots = { ...(settings.sectionSnapshots || {}) };

    for (const [sectionKey, fields] of Object.entries(SECTION_FIELDS)) {
      const touchesSection = fields.some((f) => req.body[f] !== undefined);
      if (touchesSection) {
        const prev = {};
        for (const f of fields) {
          prev[f] = structuredClone(settings.toObject()[f]);
        }
        snapshots[sectionKey] = prev;
      }
    }

    for (const field of ALL_ALLOWED_FIELDS) {
      if (req.body[field] !== undefined) {
        settings[field] = req.body[field] === null ? '' : req.body[field];
      }
    }

    settings.sectionSnapshots = snapshots;
    settings.markModified('sectionSnapshots');
    await settings.save();

    return res.json({
      settings: sanitizeSettingsResponse(settings),
      canUndoSections: Object.keys(settings.sectionSnapshots || {}),
      ai3dConfigured: buildAi3dStatus(settings),
    });
  } catch (err) {
    next(err);
  }
}

export async function undoSettingsSection(req, res, next) {
  try {
    const section = String(req.body?.section || '').trim();
    if (!SECTION_FIELDS[section]) {
      return res.status(400).json({ message: 'Valid section key is required for undo.' });
    }

    const settings = await getOrCreateSettings(true);
    const snapshots = { ...(settings.sectionSnapshots || {}) };
    const savedPrev = snapshots[section];

    if (!savedPrev) {
      return res.status(400).json({ message: 'No previous saved state to undo for this section.' });
    }

    for (const field of SECTION_FIELDS[section]) {
      if (savedPrev[field] !== undefined) {
        settings[field] = savedPrev[field];
      }
    }

    delete snapshots[section];
    settings.sectionSnapshots = snapshots;
    settings.markModified('sectionSnapshots');
    await settings.save();

    return res.json({
      settings: sanitizeSettingsResponse(settings),
      canUndoSections: Object.keys(settings.sectionSnapshots || {}),
      ai3dConfigured: buildAi3dStatus(settings),
    });
  } catch (err) {
    next(err);
  }
}
