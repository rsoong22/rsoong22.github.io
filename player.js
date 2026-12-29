// Spotify's own player, so that this page can play music without the Spotify app.
// PagePlayer.kt describes it. https://developer.spotify.com/documentation/web-playback-sdk
(() => {
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const here = window.homedashPlayer = {
    name: iphone ? 'Dashboard on iPhone' : 'Dashboard in browser', hasVolume: !iphone, id: '', problem: '', needsTap: false,
  };
  let player = null, started = false, playing = false, waiting = [], leftAt = 0;

  here.start = askForToken => {
    if (started) return;
    started = true;
    window.onSpotifyWebPlaybackSDKReady = () => {
      player = new Spotify.Player({
        name: here.name,
        volume: 0.6,
        enableMediaSession: true,
        getOAuthToken: give => { waiting.push(give); askForToken(); },
      });
      player.addListener('ready', e => { here.id = e.device_id; here.problem = ''; });
      player.addListener('not_ready', () => { here.id = ''; });
      player.addListener('autoplay_failed', () => { here.needsTap = true; });
      player.addListener('player_state_changed', s => { playing = Boolean(s && !s.paused); if (playing) here.needsTap = false; });
      player.addListener('initialization_error', () => { here.problem = "This browser can't play Spotify. Choose another speaker"; });
      player.addListener('authentication_error', () => { here.problem = 'Spotify needs your approval again, in this tile\'s options'; });
      player.addListener('account_error', () => { here.problem = 'Spotify Premium is needed to play music here'; });
      player.connect();
    };
    const script = document.createElement('script');
    script.src = 'https://sdk.scdn.co/spotify-player.js';
    script.onerror = () => { here.problem = "Couldn't load Spotify's player. Reload the page to try again"; };
    document.head.append(script);
  };

  here.giveToken = token => {
    const all = waiting;
    waiting = [];
    if (token) all.forEach(give => give(token));
  };

  // Spotify gives the page a new id each time it connects.
  here.reconnect = () => {
    if (!player) return;
    here.id = '';
    here.problem = '';
    playing = false;
    player.disconnect();
    player.connect();
  };

  // A phone only lets a page make a sound that began with a tap, so each tap gets the player ready for one.
  const tapped = () => {
    if (!player || playing) return;
    player.activateElement();
    if (here.needsTap) { here.needsTap = false; player.resume(); }
  };
  for (const kind of ['touchend', 'click', 'keydown']) window.addEventListener(kind, tapped, true);

  // A phone cuts the connection while the page is away, and doesn't always say so. Music would then start nowhere.
  const back = async () => {
    const away = leftAt ? Date.now() - leftAt : 0;
    leftAt = 0;
    if (!player || (here.id && away < 10000)) return;
    const state = await Promise.race([player.getCurrentState(), new Promise(done => setTimeout(done, 1000))]).catch(() => null);
    if (state && !state.paused) return;
    here.reconnect();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') back(); else leftAt = leftAt || Date.now();
  });
  window.addEventListener('pageshow', e => { if (e.persisted) here.reconnect(); });
})();
