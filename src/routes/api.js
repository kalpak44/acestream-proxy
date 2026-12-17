const express = require('express');
const axios = require('axios');
const {requireAuth} = require('../services/auth');
const settings = require('../services/settings');

const router = express.Router();
router.use(requireAuth);

router.get('/api/engine/status', async (req, res) => {
    try {
        const s = settings.effective();
        const parsed = new URL(s.engineSearchUrl);
        const engineBase = `${parsed.protocol}//${parsed.host}`;

        // /healthz alone decides online; the version is decoration, so its failure is ignored.
        const [health, engine] = await Promise.allSettled([
            axios.get(`${engineBase}/healthz`, {timeout: 5000, responseType: 'text'}),
            axios.get(`${engineBase}/engine`, {timeout: 5000}),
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