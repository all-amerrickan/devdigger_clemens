import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { WebScraperService } from '../src/main/services/webScraper';
import axios from 'axios';

vi.mock('axios');

describe('WebScraperService', () => {
  let scraper: WebScraperService;

  beforeEach(() => {
    scraper = new WebScraperService();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should scrape a simple HTML page using scrapeUrlWithAxios', async () => {
    const html = '<html><head><title>Test Page</title></head><body><p>Hello world</p><a href="/page2">Page 2</a></body></html>';
    vi.mocked(axios.get).mockResolvedValue({ data: html });

    const content = await scraper.scrapeUrlWithAxios('https://example.com');

    expect(axios.get).toHaveBeenCalledWith('https://example.com', expect.any(Object));
    expect(content.title).toBe('Test Page');
    expect(content.text).toContain('Hello world');
    expect(content.links).toEqual(expect.arrayContaining([
      expect.objectContaining({ href: 'https://example.com/page2', text: 'Page 2' })
    ]));
  });
});
