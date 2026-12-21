const path = require('node:path');
const axios = require('axios');
const fs = require('fs-extra');
const config = require('../config');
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

// The engine's native route. `ih:` selects a swarm by infohash; a bare hex id would be
// read as a content id.
function buildStreamUrl(infohash, {kind = 'ts'} = {}) {
    const base = settings.effective().engineUrl;
    if (!base) return '';
    return `${base}/streams/ace/ih:${infohash}${kind === 'hls' ? '.m3u8' : ''}`;
}

// The engine refuses a search started within a second of the last one, and any failed
// search shuts every search out for 30 seconds. Every call goes through this gate, which
// spaces the starts and lets a person's search go ahead of background catalogue paging.
const SEARCH_GAP_MS = 1100;
const COOLDOWN_MS = 31 * 1000;
let lastStart = 0;
let coolUntil = 0;
const waiting = [];
let pumping = false;

function engineSearch(params, {background = false} = {}) {
    return new Promise((resolve, reject) => {
        const job = {params, resolve, reject, background};
        const firstBackground = waiting.findIndex((j) => j.background);
        if (background || firstBackground === -1) waiting.push(job);
        else waiting.splice(firstBackground, 0, job);
        pump();
    });
}

async function pump() {
    if (pumping) return;
    pumping = true;
    try {
        while (waiting.length) {
            const wait = Math.max(lastStart + SEARCH_GAP_MS, coolUntil) - Date.now();
            if (wait > 0) await sleep(wait);
            const job = waiting.shift();
            lastStart = Date.now();
            axios.get(settings.effective().engineSearchUrl, {params: job.params, timeout: 15000})
                .then(job.resolve, (err) => {
                    const status = err.response && err.response.status;
                    // The engine answers 429 both for a start that came too soon and for its
                    // 30-second cooldown. One quick retry tells the two apart.
                    if (status === 429 && !job.retried) {
                        job.retried = true;
                        coolUntil = Math.max(coolUntil, Date.now() + SEARCH_GAP_MS);
                        waiting.unshift(job);
                        pump();
                        return;
                    }
                    // A failed search starts the cooldown; waiting it out here keeps the next
                    // request from being refused too.
                    if (status === 429 || status >= 500 || status === 400) coolUntil = Date.now() + COOLDOWN_MS;
                    job.reject(err);
                });
        }
    } finally {
        pumping = false;
    }
}

function cooldownSeconds() {
    return Math.max(0, Math.ceil((coolUntil - Date.now()) / 1000));
}

async function searchChannels({query = '', category = '', page = 0, pageSize} = {}) {
    const s = settings.effective();
    const ps = Number.isInteger(pageSize) ? pageSize : s.pageSize;
    const params = {page, page_size: ps};
    if (query) params.query = query;
    if (category) params.category = category;
    let response;
    try {
        response = await engineSearch(params);
    } catch (err) {
        const status = err.response && err.response.status;
        if (status === 429) {
            const e = new Error(`The engine is pausing searches after a failed one. Try again in ${cooldownSeconds() || 30} seconds.`);
            e.code = 'RATE_LIMITED';
            throw e;
        }
        if (status >= 500) {
            // The engine passes on its upstream search service failing; nothing here can fix it.
            const reason = (err.response.data && err.response.data.error) || `status ${status}`;
            throw new Error(`The engine's search service failed (${reason}). Try again in about 30 seconds.`);
        }
        throw err;
    }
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
// 200 groups can exceed the engine's 200-item page cap, and that failure costs a cooldown.
const EPG_FIRST_PAGE_SIZE = 100;
const EPG_MIN_PAGE_SIZE = 25;
const EPG_PAGE_RETRIES = 2;
// Wider than the engine's one-second start gap, so a person's search fits between pages.
const EPG_REQUEST_GAP_MS = 2500;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchCatalogue() {
    const groups = [];
    let pageSize = EPG_FIRST_PAGE_SIZE;
    let total = Infinity;
    let first = true;
    let retries = 0;

    while (groups.length < Math.min(total, EPG_MAX_GROUPS)) {
        if (!first) await sleep(EPG_REQUEST_GAP_MS);
        first = false;
        // Pages are addressed by index, so a smaller size only ever halves a larger one.
        const page = groups.length / pageSize;
        let response;
        try {
            response = await engineSearch({page, page_size: pageSize}, {background: true});
            retries = 0;
        } catch (err) {
            const status = err.response && err.response.status;
            if ((status === 400 || status === 502) && pageSize / 2 >= EPG_MIN_PAGE_SIZE) {
                pageSize /= 2;
                continue;
            }
            // The gate holds the retry until the engine's cooldown has passed.
            if ((status === 429 || status === 502 || status === 503) && retries < EPG_PAGE_RETRIES) {
                retries += 1;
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

// The catalogue is read only by the background availability job. Reading it costs the
// engine a minute of search starts and, when a page fails upstream, a 30-second search
// cooldown for everyone, so requests and rebuilds use the last snapshot instead.
let epgIndex = null;
let epgInFlight = null;

function snapshotPath() {
    return path.join(config.DATA_DIR, 'catalogue-index.json');
}

function cachedEpgIndex() {
    if (!epgIndex) {
        try {
            epgIndex = new Map(fs.readJsonSync(snapshotPath()));
        } catch (_) {
            epgIndex = new Map();
        }
    }
    return epgIndex;
}

function refreshEpgIndex() {
    // Concurrent callers share one read rather than each paging the catalogue.
    if (!epgInFlight) {
        epgInFlight = fetchCatalogue()
            .then(async (results) => {
                epgIndex = buildEpgIndex(results);
                await fs.outputJson(snapshotPath(), [...epgIndex]);
                return epgIndex;
            })
            .finally(() => { epgInFlight = null; });
    }
    return epgInFlight;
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
    cachedEpgIndex,
    refreshEpgIndex,
    buildStreamUrl,
    SEARCH_CATEGORIES,
    STREAM_KINDS,
};