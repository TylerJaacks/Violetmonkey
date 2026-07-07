// ==UserScript==
// @name         YouTube No Autoplay
// @namespace    https://github.com/tylerjaacks
// @version      1.2
// @description  Prevent YouTube videos from autoplaying, mimicking browser autoplay-block behavior
// @match        https://www.youtube.com/*
// @match        https://m.youtube.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    let userInitiated = false;

    const markUserIntent = () => { userInitiated = true; };
    ['pointerdown', 'keydown'].forEach(ev =>
        window.addEventListener(ev, markUserIntent, { capture: true, passive: true })
    );

    const resetIntent = () => { userInitiated = false; };
    window.addEventListener('yt-navigate-start', resetIntent, true);
    window.addEventListener('yt-navigate-finish', resetIntent, true);

    // Patch play() to reject like a browser autoplay block would.
    // This is the signal YouTube's player expects — it will show the
    // big play button overlay and load the poster frame instead of spinning.
    const origPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
        if (!userInitiated && this.tagName === 'VIDEO') {
            return Promise.reject(
                new DOMException(
                    'play() failed because the user didn\'t interact with the document first.',
                    'NotAllowedError'
                )
            );
        }
        return origPlay.apply(this, args);
    };

    // Also strip autoplay attributes as they appear
    const configure = (video) => {
        if (video.__noAutoplayHooked) return;
        video.__noAutoplayHooked = true;
        video.autoplay = false;
        video.removeAttribute('autoplay');
        if (!video.preload || video.preload === 'auto') {
            video.preload = 'metadata';
        }
    };

    const scan = (root) => {
        const vids = root.querySelectorAll ? root.querySelectorAll('video') : [];
        vids.forEach(configure);
    };

    const mo = new MutationObserver((mutations) => {
        for (const m of mutations) {
            m.addedNodes.forEach(node => {
                if (node.nodeType !== 1) return;
                if (node.tagName === 'VIDEO') configure(node);
                else scan(node);
            });
        }
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });

    if (document.body) scan(document);
    document.addEventListener('DOMContentLoaded', () => scan(document), true);
})();
