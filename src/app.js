const express = require('express');
const {TRUST_PROXY} = require('./config');
const {sessionMiddleware} = require('./services/auth');
const authRoutes = require('./routes/auth');
const uiRoutes = require('./routes/ui');
const publicPlaylistRoutes = require('./routes/publicPlaylist');
const playlistsRoutes = require('./routes/playlists');
const searchRoutes = require('./routes/search');
const settingsRoutes = require('./routes/settings');
const apiRoutes = require('./routes/api');

const app = express();
if (TRUST_PROXY) app.set('trust proxy', 1);

// The largest bodies are a page of bulk channel selections and a detail-page save that
// renames every channel of a large playlist.
app.use(express.urlencoded({extended: false, limit: '256kb'}));
app.use(sessionMiddleware());

app.use('/', publicPlaylistRoutes);
app.use('/', authRoutes);
app.use('/', uiRoutes);
app.use('/', playlistsRoutes);
app.use('/', searchRoutes);
app.use('/', settingsRoutes);
app.use('/', apiRoutes);

module.exports = app;
