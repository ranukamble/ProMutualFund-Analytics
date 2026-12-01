

















    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').then(reg => {
          console.log('PWA Service Worker registered!', reg);
        }).catch(err => console.log('Service Worker registration failed:', err));
      });
    }
  