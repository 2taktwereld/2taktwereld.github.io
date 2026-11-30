import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';

export const dataDir = resolve(process.env.DATA_DIR || 'data');
export async function dataset(name) {
  await mkdir(dataDir, { recursive: true });
  const target = join(dataDir, name + '.tsv.gz');
  if (!existsSync(target)) {
    console.log('Downloading ' + name);
    const response = await fetch('https://datasets.imdbws.com/' + name + '.tsv.gz', {signal: AbortSignal.timeout(30 * 60 * 1000)});
    if (!response.ok || !response.body) throw new Error(name + ' download returned ' + response.status);
    try {
      await pipeline(Readable.fromWeb(response.body), createWriteStream(target + '.part'));
      await rename(target + '.part', target);
    } finally {
      await rm(target + '.part', {force:true});
    }
  }
  const source = createReadStream(target);
  const gunzip = createGunzip();
  source.on('error', error => gunzip.destroy(error));
  return createInterface({input: source.pipe(gunzip), crlfDelay: Infinity});
}
export const nullable = value => !value || value === '\N' ? null : value;
export const number = value => nullable(value) === null ? null : Number(value);
