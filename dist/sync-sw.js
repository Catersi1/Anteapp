/* Ante ServicePro – Background Sync: tell app to run sync when back online */
self.addEventListener("sync", function (event) {
  if (event.tag === "ante-sync") {
    event.waitUntil(
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (clients) {
        return Promise.all(clients.map(function (client) { return client.postMessage({ type: "ANTE_SYNC" }); }));
      })
    );
  }
});
