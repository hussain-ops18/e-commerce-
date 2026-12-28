import bcrypt from 'bcryptjs';
import { StoreSettings } from '../models/StoreSettings.js';
import { User } from '../models/User.js';

/**
 * Ensures singleton StoreSettings exists and bootstraps the initial Admin account
 * and initial hashed Admin Security PIN from environment variables on startup.
 */
export async function bootstrapStore() {
  let settings = await StoreSettings.findOne({ singletonKey: 'default' }).select('+adminPinHash');
  if (!settings) {
    settings = await StoreSettings.create({ singletonKey: 'default' });
    settings = await StoreSettings.findOne({ singletonKey: 'default' }).select('+adminPinHash');
  }

  if (!settings.adminPinHash) {
    const defaultPin = String(process.env.ADMIN_SECURITY_PIN || '246810').trim();
    settings.adminPinHash = await bcrypt.hash(defaultPin, 10);
    settings.adminPinCustomized = Boolean(process.env.ADMIN_SECURITY_PIN);
    await settings.save();
  }

  const adminEmail = (
    process.env.ADMIN_EMAIL || (process.env.NODE_ENV !== 'production' ? 'admin@store.local' : '')
  )
    .trim()
    .toLowerCase();
  const adminPassword =
    process.env.ADMIN_PASSWORD || (process.env.NODE_ENV !== 'production' ? 'Admin@12345' : '');
  const adminName = (process.env.ADMIN_NAME || 'Store Admin').trim();

  if (adminEmail && adminPassword) {
    const existing = await User.findOne({ email: adminEmail }).select('+password');
    if (!existing) {
      await User.create({
        name: adminName,
        email: adminEmail,
        password: adminPassword,
        role: 'admin',
        isActive: true,
      });
    } else if (existing.role !== 'admin') {
      existing.role = 'admin';
      existing.isActive = true;
      await existing.save();
    }
  }

  return settings;
}
