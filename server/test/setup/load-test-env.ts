import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';

const envPath = fs.existsSync(path.resolve(__dirname, '../../.env.test'))
  ? path.resolve(__dirname, '../../.env.test')
  : path.resolve(process.cwd(), '.env.test');

dotenv.config({
  path: envPath,
  override: true,
});

