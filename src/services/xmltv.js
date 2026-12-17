const zlib = require('node:zlib');
const {PassThrough} = require('node:stream');
const axios = require('axios');
const {SaxesParser} = require('saxes');
const logger = require('../logger');
const settings = require('./settings');
const playlists = require('./playlists');

const REFRESH_EVERY_MS = 6 * 60 * 60 * 1000;
// Guide files cover weeks; keeping every programme of every channel would hold the whole
// file in memory, so only matched channels inside this window are kept.
const KEEP_PAST_MS = 12 * 60 * 60 * 1000;
const KEEP_AHEAD_MS = 3 * 24 * 60 * 60 * 1000;
const DOWNLOAD_TIMEOUT_MS = 5 * 60 * 1000;

let guide = {byInfohash: new Map(), sources: [], refreshedAt: null};
let inFlight = null;
let timer = null;
let onRefreshed = async () => {};
let debounce = null;

// Quality and variant markers differ between catalogues and guides, so they are dropped
// before names are compared.
const NOISE = /\b(hd|fhd|uhd|sd|4k|8k|hevc|h265|h264|1080[pi]?|720p|50fps|60fps|backup|reserve|резерв)\b/g;

function normalizeName(name) {
    return String(name || '')
        .normalize('NFKD').replace(/\p{M}/gu, '')
        .toLowerCase()
        .replace(/[([{].*?[)\]}]/g, ' ')
        .replace(NOISE, ' ')
        .replace(/[^\p{L}\p{N}]+/gu, '');
}

// XMLTV times look like "20261217183000 +0100".
function parseXmltvTime(value) {
    const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?\s*([+-]\d{4})?/.exec(String(value || '').trim());
    if (!m) return NaN;
    const [, y, mo, d, h, mi, s = '00', tz = '+0000'] = m;
    const sign = tz[0] === '-' ? -1 : 1;
    const offsetMin = sign * (Number(tz.slice(1, 3)) * 60 + Number(tz.slice(3, 5)));
    return Date.UTC(+y, +mo - 1, +d, +h, +mi, +s) - offsetMin * 60 * 1000;
}

// Gzip is detected from the bytes, not the URL, because sources serve it both ways.
function maybeGunzip(input) {
    const out = new PassThrough();
    let decided = false;
    input.on('error', (err) => out.destroy(err));
    input.on('data', function first(chunk) {
        if (decided) return;
        decided = true;
        input.off('data', first);
        input.pause();
        let target = out;
        if (chunk[0] === 0x1f && chunk[1] === 0x8b) {
            const gunzip = zlib.createGunzip();
            gunzip.on('error', (err) => out.destroy(err));
            gunzip.pipe(out);
            target = gunzip;
        }
        target.write(chunk);
        input.pipe(target);
        input.resume();
    });
    input.on('end', () => { if (!decided) out.end(); });
    return out;
}

function buildLookups(allPlaylists) {
    const byEpgId = new Map();
    const byName = new Map();
    const add = (map, key, infohash) => {
        if (!key) return;
        if (!map.has(key)) map.set(key, new Set());
        map.get(key).add(infohash);
    };
    for (const p of allPlaylists) {
        for (const ch of p.channels) {
            if (ch.epgId) add(byEpgId, ch.epgId.toLowerCase(), ch.infohash);
            else add(byName, normalizeName(ch.name), ch.infohash);
        }
    }
    return {byEpgId, byName};
}

async function parseSource(url, lookups, claimed, from, to) {
    const response = await axios.get(url, {
        responseType: 'stream',
        timeout: DOWNLOAD_TIMEOUT_MS,
        maxRedirects: 5,
        // Without this axios inflates only a Content-Encoding gzip, and .gz files are not that.
        decompress: true,
    });
    const stream = maybeGunzip(response.data);
    const parser = new SaxesParser();

    // xmltv channel id -> infohashes it feeds, decided as each <channel> closes. The
    // format puts every <channel> before the first <programme>.
    const routes = new Map();
    const stats = {channels: 0, matched: 0, programmes: 0};
    let channel = null;
    let programme = null;
    let textTarget = null;
    let text = '';

    parser.on('opentag', (node) => {
        const a = node.attributes;
        if (node.name === 'channel') {
            channel = {id: String(a.id || ''), names: [], icon: ''};
        } else if (channel && node.name === 'display-name') {
            textTarget = 'name'; text = '';
        } else if (channel && node.name === 'icon') {
            channel.icon = channel.icon || String(a.src || '');
        } else if (node.name === 'programme') {
            const targets = routes.get(String(a.channel || ''));
            const start = parseXmltvTime(a.start);
            const stop = parseXmltvTime(a.stop);
            programme = targets && start < to && stop > from
                ? {targets, start: String(a.start), stop: String(a.stop), title: '', desc: '', category: ''}
                : null;
        } else if (programme && ['title', 'desc', 'category'].includes(node.name)) {
            textTarget = node.name; text = '';
        }
    });
    parser.on('text', (t) => { if (textTarget) text += t; });
    parser.on('cdata', (t) => { if (textTarget) text += t; });
    parser.on('closetag', (node) => {
        if (textTarget && node.name === (textTarget === 'name' ? 'display-name' : textTarget)) {
            const value = text.trim();
            if (textTarget === 'name') channel.names.push(value);
            else if (!programme[textTarget]) programme[textTarget] = value;
            textTarget = null;
        } else if (node.name === 'channel' && channel) {
            stats.channels += 1;
            const targets = new Set();
            for (const ih of lookups.byEpgId.get(channel.id.toLowerCase()) || []) targets.add(ih);
            for (const n of channel.names) {
                for (const ih of lookups.byName.get(normalizeName(n)) || []) targets.add(ih);
            }
            // The first source to match a channel owns it, so sources listed first win.
            for (const ih of targets) {
                if (claimed.has(ih)) targets.delete(ih);
            }
            if (targets.size > 0) {
                stats.matched += 1;
                for (const ih of targets) {
                    claimed.set(ih, {xmltvId: channel.id, displayName: channel.names[0] || channel.id, icon: channel.icon, programmes: []});
                }
                routes.set(channel.id, targets);
            }
            channel = null;
        } else if (node.name === 'programme' && programme) {
            if (programme.title) {
                stats.programmes += 1;
                const {targets, ...entry} = programme;
                for (const ih of targets) claimed.get(ih).programmes.push(entry);
            }
            programme = null;
        }
    });

    // A guide with one malformed entry, often an HTML entity XML does not define, is still
    // worth its other channels, so parse errors are counted rather than fatal.
    let firstError = null;
    parser.on('error', (err) => {
        stats.errors = (stats.errors || 0) + 1;
        if (!firstError) firstError = err;
    });

    await new Promise((resolve, reject) => {
        stream.on('error', reject);
        stream.on('data', (chunk) => {
            try { parser.write(chunk.toString('utf8')); } catch (err) { stream.destroy(err); }
        });
        stream.on('end', () => {
            try { parser.close(); resolve(); } catch (err) { reject(err); }
        });
    });
    if (firstError && stats.channels === 0) throw firstError;
    return stats;
}

async function doRefresh() {
    const urls = settings.effective().xmltvUrls;
    const allPlaylists = await playlists.list();
    const lookups = buildLookups(allPlaylists);
    const claimed = new Map();
    const now = Date.now();
    const sources = [];

    for (const url of urls) {
        const started = Date.now();
        try {
            const stats = await parseSource(url, lookups, claimed, now - KEEP_PAST_MS, now + KEEP_AHEAD_MS);
            sources.push({url, ok: true, ...stats, seconds: (Date.now() - started) / 1000});
            logger.info(`XMLTV ${url}: ${stats.matched}/${stats.channels} channels matched, ${stats.programmes} programmes kept.`);
        } catch (err) {
            sources.push({url, ok: false, error: err.message});
            logger.error(`XMLTV ${url} failed: ${err.message}`);
        }
    }

    for (const entry of claimed.values()) entry.programmes.sort((a, b) => parseXmltvTime(a.start) - parseXmltvTime(b.start));
    // A source that failed this time keeps nothing it served before, but every source
    // failing keeps the previous guide rather than wiping it.
    const allFailed = urls.length > 0 && sources.every((s) => !s.ok);
    guide = {
        byInfohash: allFailed ? guide.byInfohash : claimed,
        sources,
        refreshedAt: new Date().toISOString(),
    };
    await onRefreshed();
    return guide;
}

function refresh() {
    if (!inFlight) inFlight = doRefresh().finally(() => { inFlight = null; });
    return inFlight;
}

// Matching happens only while a guide is parsed, so a channel edit needs a refresh to
// show up; the delay keeps a burst of edits to one download.
function scheduleRefresh(delayMs = 60 * 1000) {
    if (settings.effective().xmltvUrls.length === 0) return;
    clearTimeout(debounce);
    debounce = setTimeout(() => { refresh().catch(() => {}); }, delayMs);
    debounce.unref();
}

function lookup(infohash) {
    return guide.byInfohash.get(infohash) || null;
}

function status() {
    return {
        configured: settings.effective().xmltvUrls.length > 0,
        sources: guide.sources,
        refreshedAt: guide.refreshedAt,
        refreshing: Boolean(inFlight),
    };
}

function start({rebuildAll}) {
    onRefreshed = rebuildAll;
    if (timer) clearInterval(timer);
    const tick = () => {
        if (settings.effective().xmltvUrls.length > 0) refresh().catch(() => {});
    };
    timer = setInterval(tick, REFRESH_EVERY_MS);
    timer.unref();
    tick();
}

module.exports = {start, refresh, scheduleRefresh, lookup, status, normalizeName, parseXmltvTime};
