import 'dotenv/config';
import { createApp } from './app.js';
import { bootstrapStore } from './config/bootstrap.js';
import { connectDB } from './config/db.js';

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  await connectDB();
  await bootstrapStore();

  const app = createApp();
  app.listen(PORT, () => {
    console.log(`E-Commerce API listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
