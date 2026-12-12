import { env } from './config/env.js';
import mongoose from 'mongoose';
import { app } from './app.js';
import seed from './seed.js';
await mongoose.connect(env.mongo);
await seed();
const server = app.listen(env.port, () => console.log('Activity Register running on port ' + env.port));
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () =>
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    }),
  );
