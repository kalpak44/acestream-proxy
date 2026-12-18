const express = require('express');
const axios = require('axios');
const browserPlayer = require('../services/browserPlayer');
const {requireAuth} = require('../services/auth');
const settings = require('../services/settings');

const router = express.Router();
router.use(requireAuth);

// The engine's own address as this app reaches it, which is not the one players use.
function engineBase() {
    const parsed = new URL(settings.effective().engineSearchUrl);
    return `${parsed.protocol}//${parsed.host}`;
}

const INFOHASH = /^[0-9a-f]{40}$/i;

router.get('/api/play/stats', async (req, res) => {
    try {
        res.json(await browserPlayer.stats(String(req.query.infohash || '').toLowerCase()));
    } catch (err) {
        res.json({playing: true, error: err.message});
    }
});

router.get('/api/play/:infohash', (req, res) => {
    if (!INFOHASH.test(req.params.infohash)) return res.status(400).send('Invalid infohash');
    browserPlayer.play(req.params.infohash.toLowerCase(), res);
});

router.get('/api/engine/status', async (req, res) => {
    try {
        const base = engineBase();

        // /healthz alone decides online; the version is decoration, so its failure is ignored.
        const [health, engine] = await Promise.allSettled([
            axios.get(`${base}/healthz`, {timeout: 5000, responseType: 'text'}),
            axios.get(`${base}/engine`, {timeout: 5000}),
        ]);
        if (health.status === 'rejected') throw health.reason;

        const version = engine.status === 'fulfilled' && engine.value.data
            ? String(engine.value.data.version || '')
            : '';
        return res.json({ok: true, version});
    } catch (err) {
        return res.json({ok: false, error: err.message});
    }
});

module.exports = router;