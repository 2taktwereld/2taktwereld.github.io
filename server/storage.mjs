import {createPersonal} from '../shared/personal.mjs';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
export const dataDir = resolve(process.env.DATA_DIR || 'data');
mkdirSync(dataDir, {recursive:true});
export const db = new DatabaseSync(join(dataDir,'personal.sqlite'));
db.exec(`
  PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS library (id TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK(id=1), value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS identity (key TEXT PRIMARY KEY, imdb TEXT NOT NULL);
`);
const imdbPath = join(dataDir,'imdb.sqlite');
export const imdb = existsSync(imdbPath) ? new DatabaseSync(imdbPath,{readOnly:true}) : null;

export const {state,resetPersonalData,saveProfile,updateItem,importState}=createPersonal(db);
