const { chromium } = require('playwright');
const config = require('./config');
const parser = require('./parser');

/**
 * Scraper module - Playwright automation for mcp.so
 */
class Scraper {
    constructor() {
        this.browser = null;
        this.context = null;
    }

    /**
     * Initialize browser and context
     */
    async init() {
        this.browser = await chromium.launch({
            headless: config.scraping.headless
        });

        this.context = await this.browser.newContext({
            userAgent: config.scraping.userAgent,
            viewport: { width: 1920, height: 1080 }
        });

        console.log('✓ Browser initialized');
    }

    /**
     * Get all server URLs from the listing page
     */
    async getServerUrls() {
        const page = await this.context.newPage();
        const url = `${config.scraping.baseUrl}/servers?tag=latest`;

        try {
            console.log(`Navigating to: ${url}`);
            await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });

            // Wait for server cards to load
            await page.waitForSelector('a[href^="/server/"]', { timeout: 10000 });

            // Extract all server links
            const links = await page.locator('a[href^="/server/"]').evaluateAll(elements => {
                return elements.map(el => el.href);
            });

            // Deduplicate
            const uniqueLinks = [...new Set(links)];

            console.log(`✓ Found ${uniqueLinks.length} servers (Limiting to 5 for test)`);
            await page.close();

            return uniqueLinks.slice(0, 5);
        } catch (error) {
            console.error('Failed to fetch server URLs:', error.message);
            await page.close();
            throw error;
        }
    }

    /**
     * Scrape a single server detail page
     */
    async scrapeServer(url) {
        const page = await this.context.newPage();

        try {
            await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });

            // Extract basic info
            const name = await this._extractText(page, 'h1');
            const { slug, author } = parser.parseServerUrl(url);

            // Extract created date
            const createdRaw = await this._extractText(page, 'text=/Created.*ago/i');
            const createdMonthYear = parser.parseRelativeDate(createdRaw);

            // Extract category and tags from the same section
            const categoryAndTags = await this._extractCategoryAndTags(page);

            // Extract overview sections
            const sections = await this._extractSections(page);
            const content = parser.categorizeContent(sections);

            // Extract server config
            const serverConfig = await this._extractServerConfig(page);

            // Extract tools from Tools tab
            const tools = await this._extractTools(page);

            const serverData = {
                name: parser.cleanText(name),
                slug,
                author,
                createdMonthYear,
                createdRaw: parser.cleanText(createdRaw),
                categories: categoryAndTags.categories,
                tags: categoryAndTags.tags,
                overview: parser.cleanText(content.overview),
                usage: parser.cleanText(content.usage),
                features: parser.cleanText(content.features),
                useCases: parser.cleanText(content.useCases),
                faq: parser.cleanText(content.faq),
                serverConfig,
                tools,
                url
            };

            await page.close();
            return serverData;
        } catch (error) {
            console.error(`Failed to scrape ${url}:`, error.message);
            await page.close();
            throw error;
        }
    }

    /**
     * Extract category and tags (they're usually together)
     */
    async _extractCategoryAndTags(page) {
        try {
            // Look for the section with category and tags
            const categoryTagText = await page.locator('text=/Category|Tags|#/i').first().textContent();

            // Split by common delimiters to find category vs tags
            const parts = categoryTagText.split(/[•|·]/);

            let categories = [];
            let tags = [];

            for (const part of parts) {
                const trimmed = part.trim();
                if (trimmed.includes('#')) {
                    // This part contains tags
                    tags = parser.extractTags(trimmed);
                } else if (trimmed && !trimmed.toLowerCase().includes('category')) {
                    // This is likely a category
                    categories.push(trimmed);
                }
            }

            return { categories, tags };
        } catch (error) {
            // Fallback: try to extract tags from any text
            try {
                const bodyText = await page.locator('body').textContent();
                const tags = parser.extractTags(bodyText);
                return { categories: [], tags };
            } catch {
                return { categories: [], tags: [] };
            }
        }
    }

    /**
     * Extract content sections by headings
     */
    async _extractSections(page) {
        try {
            const sections = await page.locator('h2, h3').evaluateAll(elements => {
                return elements.map(heading => {
                    const headingText = heading.textContent;

                    // Get content after this heading until next heading
                    let content = '';
                    let sibling = heading.nextElementSibling;

                    while (sibling && !['H1', 'H2', 'H3'].includes(sibling.tagName)) {
                        content += sibling.textContent + ' ';
                        sibling = sibling.nextElementSibling;
                    }

                    return {
                        heading: headingText,
                        content: content.trim()
                    };
                });
            });

            return sections;
        } catch (error) {
            console.warn('Failed to extract sections:', error.message);
            return [];
        }
    }

    /**
     * Extract server configuration from code block
     */
    async _extractServerConfig(page) {
        try {
            // Look for code blocks that might contain configuration
            const codeBlocks = await page.locator('pre code, code').all();

            for (const block of codeBlocks) {
                const text = await block.textContent();
                if (text.includes('"command"') && (text.includes('"args"') || text.includes('"npx"'))) {
                    return parser.parseServerConfig(text);
                }
            }

            return null;
        } catch (error) {
            console.warn('Failed to extract server config:', error.message);
            return null;
        }
    }

    /**
     * Extract tools from Tools tab
     */
    async _extractTools(page) {
        try {
            // Look for and click Tools tab
            const toolsTab = page.locator('button:has-text("Tools"), a:has-text("Tools")').first();

            if (await toolsTab.count() > 0) {
                await toolsTab.click();
                await page.waitForTimeout(1000); // Wait for tab content to load

                // Extract tool items
                const tools = await page.locator('[class*="tool"], [data-tool]').evaluateAll(elements => {
                    return elements.map(el => {
                        const name = el.querySelector('[class*="name"], h4, h5, strong')?.textContent || '';
                        const description = el.querySelector('[class*="description"], p')?.textContent || '';
                        return { name: name.trim(), description: description.trim() };
                    }).filter(tool => tool.name); // Filter out empty
                });

                return tools.length > 0 ? tools : [];
            }

            return [];
        } catch (error) {
            console.warn('Failed to extract tools:', error.message);
            return [];
        }
    }

    /**
     * Helper to extract text from selector
     */
    async _extractText(page, selector) {
        try {
            const element = page.locator(selector).first();
            if (await element.count() > 0) {
                return await element.textContent();
            }
            return null;
        } catch {
            return null;
        }
    }

    /**
     * Delay helper
     */
    async delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Close browser
     */
    async close() {
        if (this.context) await this.context.close();
        if (this.browser) await this.browser.close();
        console.log('✓ Browser closed');
    }
}

module.exports = Scraper;
