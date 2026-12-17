const axios = require('axios');
const settings = require('./settings');

const SEARCH_CATEGORIES = [
    {key: 'informational', label: 'Informational'},
    {key: 'entertaining', label: 'Entertaining'},
    {key: 'educational', label: 'Educational'},
    {key: 'movies', label: 'Movies'},
    {key: 'documentaries', label: 'Documentaries'},
    {key: 'sport', label: 'Sport'},
    {key: 'fashion', label: 'Fashion'},
    {key: 'music', label: 'Music'},
    {key: 'regional', label: 'Regional'},
    {key: 'ethnic', label: 'Ethnic'},
    {key: 'religion', label: 'Religion'},
    {key: 'teleshop', label: 'Teleshop'},
    {key: 'erotic_18_plus', label: 'Erotic (18+)'},
    {key: 'other_18_plus', label: 'Other (18+)'},
    {key: 'cyber_games', label: 'Cyber Games'},
    {key: 'amateur', label: 'Amateur'},
    {key: 'webcam', label: 'Webcam'},
];

const STREAM_KINDS = new Set(['ts', 'hls']);

function normalizeKind(kind) {
    return STREAM_KINDS.has(kind) ? kind : 'ts';
}

function baseForKind(kind) {
    const s = settings.effective();
    const k = normalizeKind(kind);
    if (k === 'hls') return s.streamBaseHls || s.streamBaseTs;
    return s.streamBaseTs;
}

function buildStreamUrl(infohash, {kind = 'ts'} = {}) {
    const base = baseForKind(kind);
    if (!base) return '';
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}infohash=${infohash}`;
}

async function searchChannels({query = '', category = '', page = 0, pageSize} = {}) {
    const s = settings.effective();
    const ps = Number.isInteger(pageSize) ? pageSize : s.pageSize;
    const params = {page, page_size: ps};
    if (query) params.query = query;
    if (category) params.category = category;
    const response = await axios.get(s.engineSearchUrl, {params, timeout: 15000});
    const result = (response.data && response.data.result) || {};
    return {
        total: Number.isFinite(result.total) ? result.total : (result.results || []).length,
        time: Number(result.time) || 0,
        results: result.results || [],
    };
}

// The engine caps page_size at 200 and rejects a page holding more than 200 streams, so
// the catalogue is read in pages, halving the size when a page is refused as too large.
const EPG_MAX_GROUPS = 1500;
const EPG_FIRST_PAGE_SIZE = 200;
const EPG_MIN_PAGE_SIZE = 25;
// The engine refuses searches started less than a second apart.
const EPG_REQUEST_GAP_MS = 1100;
// Every rebuild and EPG request reads this index, and a burst of identical searches trips
// the engine's 30-second failure cooldown.
const EPG_CACHE_MS = 5 * 60 * 1000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchCatalogue() {
    const s = settings.effective();
    const groups = [];
    let pageSize = EPG_FIRST_PAGE_SIZE;
    let total = Infinity;
    let first = true;

    while (groups.length < Math.min(total, EPG_MAX_GROUPS)) {
        if (!first) await sleep(EPG_REQUEST_GAP_MS);
        first = false;
        // Pages are addressed by index, so a smaller size only ever halves a larger one.
        const page = groups.length / pageSize;
        let response;
        try {
            response = await axios.get(s.engineSearchUrl, {
                params: {page, page_size: pageSize},
                timeout: 15000,
            });
        } catch (err) {
            const status = err.response && err.response.status;
            if ((status === 400 || status === 502) && pageSize / 2 >= EPG_MIN_PAGE_SIZE) {
                pageSize /= 2;
                continue;
            }
            // Rate limiting or an outage midway still leaves a usable partial index.
            if (groups.length > 0) break;
            throw err;
        }
        const result = (response.data && response.data.result) || {};
        const results = result.results || [];
        if (Number.isFinite(result.total)) total = result.total;
        groups.push(...results);
        if (results.length < pageSize) break;
    }
    return groups.slice(0, EPG_MAX_GROUPS);
}

let epgCache = null;
let epgInFlight = null;

async function fetchEpgIndex({fresh = false} = {}) {
    if (!fresh && epgCache && Date.now() - epgCache.at < EPG_CACHE_MS) return epgCache.index;
    // Concurrent callers share one fetch rather than each paging the catalogue.
    if (!epgInFlight) {
        epgInFlight = fetchCatalogue()
            .then((results) => {
                const index = buildEpgIndex(results);
                epgCache = {at: Date.now(), index};
                return index;
            })
            .finally(() => { epgInFlight = null; });
    }
    try {
        return await epgInFlight;
    } catch (err) {
        // A stale index beats an empty EPG while the engine is briefly unreachable.
        if (epgCache && !fresh) return epgCache.index;
        throw err;
    }
}

function buildEpgIndex(results) {
    const index = new Map();
    for (const r of results) {
        for (const item of (r.items || [])) {
            if (item.infohash) {
                index.set(item.infohash.toLowerCase(), {
                    epg: r.epg || [],
                    icons: r.icons || [],
                    availability: typeof item.availability === 'number' ? item.availability : null,
                    status: typeof item.status === 'number' ? item.status : null,
                    bitrate: item.bitrate || 0,
                    disabled: item.disabled || false,
                });
            }
        }
    }
    return index;
}

module.exports = {
    searchChannels,
    fetchEpgIndex,
    buildStreamUrl,
    SEARCH_CATEGORIES,
    STREAM_KINDS,
};