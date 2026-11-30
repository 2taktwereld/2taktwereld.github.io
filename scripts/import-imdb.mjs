import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { mkdir, rename, rm } from 'node:fs/promises';
import { dataset, dataDir, nullable, number } from './datasets.mjs';

await mkdir(dataDir, {recursive:true});
const target = join(dataDir,'imdb.sqlite');
const temporary = target + '.' + process.pid + '.part';
const db = new DatabaseSync(temporary);
try {
  db.exec(`
    PRAGMA journal_mode=OFF;
    PRAGMA synchronous=OFF;
    CREATE TABLE title(id TEXT PRIMARY KEY, type TEXT, name TEXT, original TEXT, year INTEGER, runtime INTEGER, genres TEXT, rating REAL, votes INTEGER) WITHOUT ROWID;
    CREATE TABLE person(id TEXT PRIMARY KEY, name TEXT, birth INTEGER, known TEXT) WITHOUT ROWID;
    CREATE TABLE credit(title TEXT, person TEXT, role TEXT, ordering INTEGER, characters TEXT, PRIMARY KEY(title,person,role)) WITHOUT ROWID;
  `);
  async function ingest(name, insert) {
    console.log('Importing ' + name);
    const rows = await dataset(name);
    db.exec('BEGIN');
    for await (const line of rows) insert(line.split('\t'));
    db.exec('COMMIT');
  }
  const title = db.prepare('INSERT INTO title VALUES (?,?,?,?,?,?,?,NULL,NULL)');
  await ingest('title.basics', ([id,type,name,original,adult,year,,runtime,genres]) => {
    if (adult === '0' && ['movie','tvMovie','tvSeries','tvMiniSeries','tvSpecial','tvShort','short','video'].includes(type)) {
      title.run(id, type.startsWith('tv') && type !== 'tvMovie' && type !== 'tvShort' ? 'tv' : 'movie', name, original, number(year), number(runtime), nullable(genres));
    }
  });
  const rating = db.prepare('UPDATE title SET rating=?,votes=? WHERE id=?');
  await ingest('title.ratings', ([id,rate,votes]) => {
    if (number(rate) !== null) rating.run(number(rate),number(votes),id);
  });
  const credit = db.prepare('INSERT OR IGNORE INTO credit SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM title WHERE id=?)');
  await ingest('title.principals', ([id,order,person,role,,characters]) => {
    if (['actor','actress','director','self','archive_footage','archive_sound'].includes(role)) credit.run(id,person,role,number(order),nullable(characters),id);
  });
  await ingest('title.crew', ([id,directors]) => {
    if (nullable(directors)) for (const director of directors.split(',')) credit.run(id,director,'director',0,null,id);
  });
  const person = db.prepare('INSERT INTO person VALUES (?,?,?,?)');
  await ingest('name.basics', ([id,name,birth,,,known]) => {
    if (id !== 'nconst') person.run(id,name,number(birth),nullable(known));
  });
  console.log('Building search indexes');
  db.exec(`
    CREATE INDEX credit_person ON credit(person,role);
    CREATE INDEX title_rating ON title(type,rating DESC,votes DESC);
    CREATE INDEX title_year ON title(type,year DESC,votes DESC);
    CREATE INDEX title_votes ON title(type,votes DESC);
    CREATE VIRTUAL TABLE title_search USING fts5(id UNINDEXED,name,original,tokenize='unicode61 remove_diacritics 2');
    INSERT INTO title_search SELECT id,name,original FROM title;
    CREATE VIRTUAL TABLE person_search USING fts5(id UNINDEXED,name,tokenize='unicode61 remove_diacritics 2');
    INSERT INTO person_search SELECT id,name FROM person;
    ANALYZE;
  `);
  db.close();
  await rename(temporary,target);
  console.log('IMDb catalog ready. Restart TIM MOVIES to load it.');
} catch (error) {
  try { db.close(); } catch {}
  await rm(temporary,{force:true});
  throw error;
}
