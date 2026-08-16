import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));

fs.mkdirSync(path.dirname(config.databaseFile), { recursive: true });

export const db = new Database(config.databaseFile);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function runMigrations() {
  const compiledSchemaPath = path.resolve(currentDir, 'schema.sql');
  const sourceSchemaPath = path.resolve(currentDir, '../../src/db/schema.sql');
  const schemaPath = fs.existsSync(compiledSchemaPath) ? compiledSchemaPath : sourceSchemaPath;
  const schema = fs.readFileSync(schemaPath, 'utf-8');
  db.exec(schema);
}
