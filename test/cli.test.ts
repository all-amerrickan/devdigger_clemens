import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { execSync } from 'child_process';
import { join } from 'path';
import { mkdirSync, rmSync, existsSync } from 'fs';
import Database from 'better-sqlite3';

const TEST_DIR = join(__dirname, 'test-data');
const DB_PATH = join(TEST_DIR, 'test.db');
const CLI_PATH = join(__dirname, '../devdigger-cli');

// Helper function to initialize the database
const initTestDatabase = () => {
  if (existsSync(DB_PATH)) {
    rmSync(DB_PATH);
  }
  const db = new Database(DB_PATH);

  // Create tables
  db.exec(`
    CREATE TABLE sources (
      id TEXT PRIMARY KEY,
      url TEXT,
      title TEXT,
      crawl_status TEXT,
      type TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE documents (
      id TEXT PRIMARY KEY,
      source_id TEXT,
      content TEXT,
      embedding BLOB
    );
    CREATE TABLE code_examples (
      id TEXT PRIMARY KEY,
      source_id TEXT,
      code TEXT,
      language TEXT,
      description TEXT
    );
  `);

  // Insert test data
  db.prepare('INSERT INTO sources (id, url, title, crawl_status, type) VALUES (?, ?, ?, ?, ?)').run('source1', 'https://example.com', 'Example Site', 'completed', 'website');
  db.prepare('INSERT INTO sources (id, url, title, crawl_status, type) VALUES (?, ?, ?, ?, ?)').run('source2', 'https://empty.com', 'Empty Site', 'completed', 'website');
  db.prepare('INSERT INTO documents (id, source_id, content) VALUES (?, ?, ?)').run('doc1', 'source1', 'This is a test document about vitest.');
  db.prepare('INSERT INTO documents (id, source_id, content) VALUES (?, ?, ?)').run('doc2', 'source1', 'This is another test document.');
  db.prepare('INSERT INTO documents (id, source_id, content) VALUES (?, ?, ?)').run('doc3', 'source2', ''); // empty doc
  db.prepare('INSERT INTO code_examples (id, source_id, code, language, description) VALUES (?, ?, ?, ?, ?)').run('code1', 'source1', 'console.log("hello world")', 'javascript', 'Hello world example');

  db.close();
};

describe('DevDigger CLI', () => {
  beforeAll(() => {
    if (!existsSync(TEST_DIR)) {
      mkdirSync(TEST_DIR, { recursive: true });
    }
    initTestDatabase();
  });

  afterAll(() => {
    if (existsSync(TEST_DIR)) {
      rmSync(TEST_DIR, { recursive: true });
    }
  });

  const runCli = (command) => {
    // devdigger-cli is a js file, so we need to run it with node
    return execSync(`node ${CLI_PATH} ${command}`, {
      env: { ...process.env, DEVDIGGER_DB_PATH: DB_PATH },
      encoding: 'utf-8',
    });
  }

  it('should show stats with the stats command', () => {
    const output = runCli('stats');
    expect(output).toContain('DevDigger Database Statistics');
    expect(output).toContain('Sources:     2');
    expect(output).toContain('Documents:   3');
    expect(output).toContain('Code Examples: 1');
  });

  it('should list sources with the sources command', () => {
    const output = runCli('sources');
    expect(output).toContain('Crawled Sources:');
    expect(output).toContain('Example Site');
    expect(output).toContain('Empty Site');
  });

  it('should find documents with the search command', () => {
    const output = runCli('search vitest');
    expect(output).toContain('Search Results for "vitest"');
    expect(output).toContain('This is a test document about vitest.');
  });

  it('should find code with the code command', () => {
    const output = runCli('code --language javascript');
    expect(output).toContain('Code Examples (javascript)');
    expect(output).toContain('console.log("hello world")');
  });

  it('should identify items to clean with clean --dry-run', () => {
    const output = runCli('clean --dry-run');
    expect(output).toContain('Database Analysis:');
    expect(output).toContain('Empty Documents: 1');
    // After inserting an empty doc for an empty source, the source is no longer empty
    // so empty sources should be 0
    expect(output).toContain('Empty Sources: 0');
  });

  it('should clean the database with the clean command', () => {
    // First, run with --dry-run to see what will be cleaned
    const dryRunOutput = runCli('clean --dry-run');
    expect(dryRunOutput).toContain('Empty Documents: 1');

    // Then, run the actual clean command
    const cleanOutput = runCli('clean');
    expect(cleanOutput).toContain('Cleaning Database...');
    expect(cleanOutput).toContain('Empty Documents Removed: 1');

    // After cleaning, the stats should be updated
    const statsOutput = runCli('stats');
    expect(statsOutput).toContain('Documents:   2');
  });

  it('should provide context with the answer command', () => {
    const output = runCli('answer vitest');
    expect(output).toContain('Based on DevDigger knowledge:');
    expect(output).toContain('This is a test document about vitest.');
  });
});
