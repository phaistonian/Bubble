import { build } from 'vite';
import path from 'path';

const rootDir = '/Users/gp/www/Bubble';

build({
  configFile: path.join(rootDir, 'vite.config.js'),
  root: rootDir,
}).then(() => {
  console.log("BUILD_SUCCESS");
  process.exit(0);
}).catch(err => {
  console.error("BUILD_FAILED", err);
  process.exit(1);
});
