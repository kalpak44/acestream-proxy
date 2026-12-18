const logger = require('../logger');
const playlists = require('./playlists');
const {refreshEpgIndex} = require('./acestream');
const {rebuild} = require('./playlistBuilder');

// Each round reads the whole engine catalogue, which holds up searches while it runs.
const REFRESH_EVERY_MS = 30 * 60 * 1000;
// Lets the startup rebuild and the first guide refresh go first.
const FIRST_RUN_DELAY_MS = 60 * 1000;

let refreshedAt = null;
let inFlight = null;

// One catalogue read serves every playlist, so the engine is paged once per round.
async function refreshAll() {
    const index = await refreshEpgIndex();
    const all = await playlists.list();
    for (const p of all) {
        if (p.channels.length === 0) continue;
        try {
            await playlists.refreshChannelStats(p.id, index);
            await rebuild(p.id);
        } catch (err) {
            // The playlist can be deleted or renamed between the list and its update.
            logger.warn(`Availability refresh skipped playlist ${p.id}: ${err.message}`);
        }
    }
    refreshedAt = new Date().toISOString();
}

function refresh() {
    if (!inFlight) {
        inFlight = refreshAll()
            .catch((err) => logger.warn(`Availability refresh failed: ${err.message}`))
            .finally(() => { inFlight = null; });
    }
    return inFlight;
}

function start() {
    setTimeout(refresh, FIRST_RUN_DELAY_MS).unref();
    setInterval(refresh, REFRESH_EVERY_MS).unref();
}

function status() {
    return {refreshedAt, refreshing: Boolean(inFlight), everyMinutes: REFRESH_EVERY_MS / 60000};
}

module.exports = {start, refresh, status};
