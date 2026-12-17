const express = require('express');
const logger = require('../logger');
const {requireAuth} = require('../services/auth');
const settings = require('../services/settings');
const playlistsSvc = require('../services/playlists');
const {rebuild} = require('../services/playlistBuilder');
const xmltv = require('../services/xmltv');
const {renderSettings} = require('../views');

const router = express.Router();
router.use(requireAuth);

router.get('/settings', (req, res) => {
    res.type('html').send(renderSettings({
        user: req.session.user,
        raw: settings.raw(),
        effective: settings.effective(),
        defaults: settings.envDefaults(),
        guide: xmltv.status(),
        flash: req.query.flash,
        error: req.query.error,
    }));
});

router.post('/settings', async (req, res) => {
    const {engineSearchUrl, streamBaseTs, streamBaseHls, publicBaseUrl, pageSize, xmltvUrls} = req.body || {};
    try {
        const before = settings.effective().xmltvUrls.join('\n');
        await settings.update({engineSearchUrl, streamBaseTs, streamBaseHls, publicBaseUrl, pageSize, xmltvUrls});
        // Downloading a guide can take minutes, so it runs after the redirect.
        if (settings.effective().xmltvUrls.join('\n') !== before) xmltv.refresh().catch(() => {});
        logger.info(`Settings updated by "${req.session.user}".`);
        const all = await playlistsSvc.list();
        let rebuilt = 0;
        for (const p of all) {
            try {
                await rebuild(p.id);
                rebuilt += 1;
            } catch (e) {
                logger.error(`Rebuild after settings change failed for ${p.id}: ${e.message}`);
            }
        }
        logger.info(`Rebuilt ${rebuilt}/${all.length} playlists after settings change.`);
        res.redirect('/settings?flash=saved');
    } catch (err) {
        if (['BAD_URL', 'BAD_PAGE_SIZE'].includes(err.code)) {
            return res.redirect('/settings?error=' + encodeURIComponent(err.message));
        }
        logger.error(`Settings update failed: ${err.message}`);
        res.redirect('/settings?error=' + encodeURIComponent('Failed to save settings.'));
    }
});

router.post('/settings/epg-refresh', (req, res) => {
    xmltv.refresh().catch(() => {});
    logger.info(`XMLTV refresh requested by "${req.session.user}".`);
    res.redirect('/settings?flash=epg-refreshing');
});

module.exports = router;