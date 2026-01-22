/**
 * Parser module - Extracts and transforms scraped data
 */
class Parser {
    /**
     * Parse relative date like "Created 2 months ago" into "Month Year" format
     */
    parseRelativeDate(text) {
        if (!text) return null;

        const match = text.match(/(\d+)\s+(hour|day|week|month|year)s?\s+ago/i);
        if (!match) return null;

        const [, amount, unit] = match;
        const date = new Date();

        switch (unit.toLowerCase()) {
            case 'hour':
                date.setHours(date.getHours() - parseInt(amount));
                break;
            case 'day':
                date.setDate(date.getDate() - parseInt(amount));
                break;
            case 'week':
                date.setDate(date.getDate() - (parseInt(amount) * 7));
                break;
            case 'month':
                date.setMonth(date.getMonth() - parseInt(amount));
                break;
            case 'year':
                date.setFullYear(date.getFullYear() - parseInt(amount));
                break;
        }

        return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }

    /**
     * Extract slug and author from URL
     * Example: https://mcp.so/server/playwright-mcp/microsoft
     */
    parseServerUrl(url) {
        const match = url.match(/\/server\/([^\/]+)\/([^\/]+)/);
        if (!match) {
            console.warn('Could not parse URL:', url);
            return { slug: null, author: null };
        }
        return {
            slug: match[1],
            author: match[2]
        };
    }

    /**
     * Extract hashtags from text
     * Returns array of tag names without the # symbol
     */
    extractTags(text) {
        if (!text) return [];

        const tagMatches = text.match(/#[\w-]+/g);
        if (!tagMatches) return [];

        return tagMatches.map(tag => tag.substring(1)); // Remove # symbol
    }

    /**
     * Clean and parse server configuration JSON
     * Extracts just the server-specific config object
     */
    parseServerConfig(configText) {
        if (!configText) return null;

        try {
            // Try to parse as JSON
            const parsed = JSON.parse(configText);

            // If it's the full config with multiple servers, extract the first one
            if (typeof parsed === 'object' && !Array.isArray(parsed)) {
                // Get the first key (server name)
                const serverKey = Object.keys(parsed)[0];
                if (serverKey) {
                    return { [serverKey]: parsed[serverKey] };
                }
            }

            return parsed;
        } catch (error) {
            console.warn('Failed to parse server config:', error.message);
            return null;
        }
    }

    /**
     * Extract section content by heading keywords
     * Returns object with overview, usage, features, useCases, faq fields
     */
    categorizeContent(sections) {
        const categorized = {
            overview: null,
            usage: null,
            features: null,
            useCases: null,
            faq: null
        };

        for (const section of sections) {
            const heading = section.heading.toLowerCase();

            if (heading.includes('what is') || heading.includes('overview') || heading.includes('about')) {
                categorized.overview = section.content;
            } else if (heading.includes('how to use') || heading.includes('usage') || heading.includes('getting started')) {
                categorized.usage = section.content;
            } else if (heading.includes('key feature') || heading.includes('features')) {
                categorized.features = section.content;
            } else if (heading.includes('use case') || heading.includes('examples')) {
                categorized.useCases = section.content;
            } else if (heading.includes('faq') || heading.includes('question')) {
                categorized.faq = section.content;
            }
        }

        return categorized;
    }

    /**
     * Clean text content (trim, remove extra whitespace)
     */
    cleanText(text) {
        if (!text) return null;
        return text.trim().replace(/\s+/g, ' ');
    }
}

module.exports = new Parser();
