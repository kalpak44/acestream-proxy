const {spawn} = require('node:child_process');
const axios = require('axios');
const logger = require('../logger');
const settings = require('./settings');

const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
// The engine answers only once it has buffered from the swarm, which can take a while.
const START_TIMEOUT_MS = 60_000;

// Broadcast channels are mostly interlaced H.264, which browsers refuse to decode even
// remuxed, so the video is deinterlaced and re-encoded; fragmented MP4 lets a plain
// <video> play it while it is still being written.
const FFMPEG_ARGS = (input) => [
    '-hide_banner', '-loglevel', 'error',
    '-fflags', '+genpts+discardcorrupt',
    // Gives up on a channel whose swarm stops sending, rather than holding a transcode open.
    // It must outlast the engine's startup reserve, which sends nothing while it fills.
    '-rw_timeout', '75000000',
    '-i', input,
    '-map', '0:v:0', '-map', '0:a:0?',
    '-vf', 'yadif=0,scale=-2:min(720\\,ih)',
    '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'zerolatency', '-crf', '23', '-g', '50',
    '-c:a', 'aac', '-b:a', '128k', '-ac', '2',
    '-f', 'mp4', '-movflags', 'frag_keyframe+empty_moov+default_base_moof',
    'pipe:1',
];

// One transcode at a time: each costs about half a core, and starting a channel stops
// whatever was playing before.
let current = null;

function engineBase() {
    const parsed = new URL(settings.effective().engineSearchUrl);
    return `${parsed.protocol}//${parsed.host}`;
}

// The engine builds its session URLs from the Host it was asked on, which need not be
// the address this app reaches it by.
function onEngine(url) {
    const u = new URL(url);
    return engineBase() + u.pathname + u.search;
}

function stop(session) {
    if (!session || session.stopped) return;
    session.stopped = true;
    if (current === session) current = null;
    session.abort.abort();
    if (session.ffmpeg) session.ffmpeg.kill('SIGKILL');
    if (!session.res.headersSent && !session.res.destroyed) session.res.status(502).end();
    else if (!session.res.destroyed) session.res.destroy();
    if (session.commandUrl) {
        axios.get(session.commandUrl, {params: {method: 'stop'}, timeout: 5000})
            .catch((err) => logger.warn(`Stopping engine session for ${session.infohash} failed: ${err.message}`));
    }
    logger.info(`Browser playback of ${session.infohash} stopped.`);
}

async function play(infohash, res) {
    stop(current);
    const session = {infohash, res, abort: new AbortController(), stopped: false};
    current = session;
    res.on('close', () => stop(session));

    const timer = setTimeout(() => session.abort.abort(), START_TIMEOUT_MS);
    let started;
    try {
        const {data} = await axios.get(`${engineBase()}/ace/getstream`, {
            params: {format: 'json', infohash},
            signal: session.abort.signal,
        });
        if (data.error || !data.response) throw new Error(data.error || 'empty engine response');
        started = data.response;
    } catch (err) {
        clearTimeout(timer);
        if (session.stopped) return;
        stop(session);
        logger.warn(`Browser playback of ${infohash} failed to start: ${err.message}`);
        return;
    }
    clearTimeout(timer);
    if (session.stopped) {
        axios.get(onEngine(started.command_url), {params: {method: 'stop'}, timeout: 5000}).catch(() => {});
        return;
    }
    session.statUrl = onEngine(started.stat_url);
    session.commandUrl = onEngine(started.command_url);
    session.title = started.metadata && started.metadata.title;

    const ffmpeg = spawn(FFMPEG, FFMPEG_ARGS(onEngine(started.playback_url)), {stdio: ['ignore', 'pipe', 'pipe']});
    session.ffmpeg = ffmpeg;
    let stderr = '';
    ffmpeg.stderr.on('data', (d) => { stderr = (stderr + d).slice(-500); });
    ffmpeg.on('error', (err) => {
        logger.error(`ffmpeg could not start: ${err.message}`);
        stop(session);
    });
    ffmpeg.on('close', (code) => {
        if (!session.stopped && code) logger.warn(`ffmpeg exited ${code} for ${infohash}: ${stderr.trim()}`);
        stop(session);
    });
    res.set({'Content-Type': 'video/mp4', 'Cache-Control': 'no-store'});
    ffmpeg.stdout.pipe(res);
    logger.info(`Browser playback of ${infohash} started.`);
}

async function stats(infohash) {
    const session = current;
    if (!session) return {playing: false};
    // Right after a switch the previous channel can still be current for a moment.
    if (!session.statUrl || (infohash && infohash !== session.infohash)) return {playing: true, status: 'starting'};
    const {data} = await axios.get(session.statUrl, {timeout: 5000});
    // A channel that is a plain HTTP source is redirected away from the swarm, and the
    // engine then drops the session it would report on.
    if (data && data.error && session.ffmpeg) return {playing: true, infohash: session.infohash, status: 'direct'};
    const r = (data && data.response) || {};
    return {
        playing: true,
        infohash: session.infohash,
        status: r.status || '',
        peers: Number(r.peers) || 0,
        // The engine reports speeds in KiB/s.
        speedDown: Number(r.speed_down) || 0,
        speedUp: Number(r.speed_up) || 0,
        downloaded: Number(r.downloaded) || 0,
        uploaded: Number(r.uploaded) || 0,
        bitrate: Number(r.metadata && r.metadata.bitrate) || 0,
    };
}

module.exports = {play, stats};
