(() => {
  const status = document.getElementById('offst');
  const version = document.currentScript.dataset.version;
  const release = '?v=' + version;
  if (location.protocol === 'file:') { status.textContent = 'Предпросмотр'; return; }
  if (!('serviceWorker' in navigator) || !('caches' in window)) {
    status.textContent = 'Офлайн недоступен';
    return;
  }

  let preparing = false;
  async function prepareMedia() {
    try {
      const response = await fetch('./media.json');
      if (!response.ok) throw Error('Media list unavailable');
      const list = await response.json();
      const cache = await caches.open('ermak-media');
      const have = new Set((await cache.keys()).map(request => request.url));
      const remaining = list.filter(path => !have.has(new URL(path,location.href).href));
      let complete = list.length - remaining.length;
      let next = 0;
      const show = () => {
        status.textContent = complete === list.length ? 'офлайн ✓' :
          'загрузка для офлайна ' + Math.floor(complete * 100 / list.length) + '%';
      };
      show();
      async function download() {
        while (next < remaining.length) {
          const path = remaining[next++];
          try {
            const file = await fetch(path);
            if (!file.ok) continue;
            await cache.put(path,file);
            complete++;
            show();
          } catch {}
        }
      }
      await Promise.all(Array.from({length:4},download));
      if (complete !== list.length) status.textContent = 'Офлайн загружен частично';
    } catch { status.textContent = 'Офлайн недоступен'; }
  }

  navigator.serviceWorker.register('./sw.js'+release,{updateViaCache:'none'})
    .then(registration => {
      const update = () => {
        const active = registration.active;
        if (!preparing && active?.scriptURL.endsWith(release) && active.state === 'activated') {
          preparing = true;
          prepareMedia();
        }
      };
      const track = () => {
        (registration.installing || registration.waiting || registration.active)
          ?.addEventListener('statechange',update);
        update();
      };
      registration.addEventListener('updatefound',track);
      navigator.serviceWorker.addEventListener('controllerchange',update);
      track();
    })
    .catch(() => { status.textContent = 'Офлайн недоступен'; });
})();
