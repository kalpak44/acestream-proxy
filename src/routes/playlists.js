const fs = require('fs-extra');
const express = require('express');
const logger = require('../logger');
const {requireAuth} = require('../services/auth');
const playlistsSvc = require('../services/playlists');
const {playlistFilePath, removePlaylistFile, rebuild} = require('../services/playlistBuilder');
const xmltv = require('../services/xmltv');
const availability = require('../services/availability');
const {renderPlaylists, renderPlaylistDetail} = require('../views');

const router = express.Router();
router.use(requireAuth);

function baseUrl(req) {
    return `${req.protocol}://${req.get('host')}`;
}

function redirectWithError(res, message) {
    res.redirect('/playlists?error=' + encodeURIComponent(message));
}

function redirectDetailWithError(res, id, message) {
    res.redirect(`/playlists/${encodeURIComponent(id)}?error=` + encodeURIComponent(message));
}

function redirectDetailWithFlash(res, id, key) {
    res.redirect(`/playlists/${encodeURIComponent(id)}?flash=` + encodeURIComponent(key));
}

async function fireRebuild(id, actor) {
    try {
        await rebuild(id);
        xmltv.scheduleRefresh();
    } catch (err) {
        logger.error(`Rebuild after change by "${actor}" for ${id} failed: ${err.message}`);
    }
}

router.get('/playlists', async (req, res) => {
    const playlists = await playlistsSvc.list();
    res.type('html').send(renderPlaylists({
        user: req.session.user,
        playlists,
        baseUrl: baseUrl(req),
        newId: playlistsSvc.generateId(),
        flash: req.query.flash,
        error: req.query.error,
    }));
});

router.post('/playlists', async (req, res) => {
    try {
        const wanted = typeof req.body?.id === 'string' ? req.body.id.trim().toLowerCase() : '';
        const p = await playlistsSvc.create({name: req.body && req.body.name, id: wanted});
        logger.info(`Playlist created id="${p.id}" name="${p.name}" by "${req.session.user}".`);
        await fireRebuild(p.id, req.session.user);
        res.redirect(`/playlists?flash=created:${encodeURIComponent(p.id)}`);
    } catch (err) {
        if (err.code === 'BAD_ID' || err.code === 'DUP_ID') return redirectWithError(res, err.message);
        logger.error(`Playlist create failed: ${err.message}`);
        redirectWithError(res, 'Failed to create playlist.');
    }
});

router.post('/playlists/:id/delete', async (req, res) => {
    const {id} = req.params;
    const removed = await playlistsSvc.remove(id);
    if (removed) {
        await removePlaylistFile(id).catch((e) => logger.warn(`Cleanup of ${id}.m3u8 failed: ${e.message}`));
        logger.info(`Playlist deleted id="${id}" by "${req.session.user}".`);
    }
    res.redirect('/playlists');
});

function parseChanges(raw) {
    try {
        const c = JSON.parse(String(raw || ''));
        return c && typeof c === 'object' && !Array.isArray(c) ? c : null;
    } catch (_) { return null; }
}

router.post('/playlists/:id/save', async (req, res) => {
    const oldId = req.params.id;
    const changes = parseChanges(req.body && req.body.changes);
    if (!changes) return redirectDetailWithError(res, oldId, 'Nothing to save.');
    try {
        const p = await playlistsSvc.applyChanges(oldId, changes);
        logger.info(`Playlist ${oldId} saved as id="${p.id}" by "${req.session.user}": ${Object.keys(changes).join(', ')}.`);
        if (p.id !== oldId) {
            await removePlaylistFile(oldId).catch((err) => logger.warn(`Cleanup after playlist ID change failed for ${oldId}: ${err.message}`));
        }
        await fireRebuild(p.id, req.session.user);
        redirectDetailWithFlash(res, p.id, 'saved');
    } catch (err) {
        if (err.code === 'NOT_FOUND' && !(await playlistsSvc.get(oldId))) return redirectWithError(res, 'Playlist not found.');
        if (['BAD_ID', 'DUP_ID', 'BAD_NAME', 'DUP_NAME', 'BAD_STREAM_KIND', 'NOT_FOUND'].includes(err.code)) {
            return redirectDetailWithError(res, oldId, err.message);
        }
        logger.error(`Playlist save failed: ${err.message}`);
        redirectDetailWithError(res, oldId, 'Failed to save the playlist.');
    }
});

router.get('/playlists/:id', async (req, res) => {
    const {id} = req.params;
    const playlist = await playlistsSvc.get(id);
    if (!playlist) return res.status(404).redirect('/playlists');
    const file = playlistFilePath(id);
    let lastBuiltAt = null;
    let fileBytes = null;
    try {
        const stat = await fs.stat(file);
        lastBuiltAt = stat.mtime.toISOString();
        fileBytes = stat.size;
    } catch (_) { /* not built yet */ }
    res.type('html').send(renderPlaylistDetail({
        user: req.session.user,
        playlist,
        baseUrl: baseUrl(req),
        lastBuiltAt,
        fileBytes,
        guideFor: xmltv.lookup,
        guideConfigured: xmltv.status().configured,
        availability: availability.status(),
        flash: req.query.flash,
        error: req.query.error,
    }));
});

router.post('/playlists/:id/categories', async (req, res) => {
    const {id} = req.params;
    try {
        const cat = await playlistsSvc.addCategory(id, {name: req.body && req.body.name});
        logger.info(`Playlist ${id} category "${cat.name}" added by "${req.session.user}".`);
        await fireRebuild(id, req.session.user);
        redirectDetailWithFlash(res, id, `category-added:${cat.id}`);
    } catch (err) {
        if (['BAD_NAME', 'DUP_NAME'].includes(err.code)) return redirectDetailWithError(res, id, err.message);
        if (err.code === 'NOT_FOUND') return redirectWithError(res, 'Playlist not found.');
        logger.error(`Add category failed: ${err.message}`);
        redirectDetailWithError(res, id, 'Failed to add category.');
    }
});

router.post('/playlists/:id/channels', async (req, res) => {
    const {id} = req.params;
    const {name, infohash, categoryId} = req.body || {};
    try {
        await playlistsSvc.addChannel(id, {name, infohash, categoryId});
        await fireRebuild(id, req.session.user);
        redirectDetailWithFlash(res, id, 'channel-added');
    } catch (err) {
        if (['BAD_NAME', 'BAD_INFOHASH', 'BAD_CATEGORY', 'DUP_CHANNEL'].includes(err.code)) {
            return redirectDetailWithError(res, id, err.message);
        }
        if (err.code === 'NOT_FOUND') return redirectDetailWithError(res, id, err.message);
        logger.error(`Add channel failed: ${err.message}`);
        redirectDetailWithError(res, id, 'Failed to add channel.');
    }
});

module.exports = router;
