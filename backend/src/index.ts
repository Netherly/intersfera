import { createApp } from './app.js';
import { env } from './config/env.js';
import { scheduleMailSweep } from './services/office.js';

const app = createApp();

app.listen(env.port, () => {
  console.log(`API слушает порт ${env.port}`);
  setInterval(() => {
    void scheduleMailSweep();
  }, 5 * 60 * 1000);
});
