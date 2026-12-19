// Present only so Chromium treats /open-file.html as installable — the page
// talks to the local friend-in-md server for its scripts, so there is
// nothing to cache or serve offline.
self.addEventListener("fetch", () => {});
