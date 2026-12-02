
      (function () {
        const movieCatalog = {
          'hera_pheri': { title: '🤣 Hera Pheri (Full HD Movie)', src: 'https://www.youtube.com/embed/TIQ5hrfermg?autoplay=1&mute=0&playsinline=1&rel=0', url: 'https://www.youtube.com/watch?v=TIQ5hrfermg' },
          'hungama': { title: '🎭 Hungama (Full HD Movie)', src: 'https://www.youtube.com/embed/oqeUuaK1bPU?autoplay=1&mute=0&playsinline=1&rel=0', url: 'https://www.youtube.com/watch?v=oqeUuaK1bPU' },
          'sooryavansham': { title: '👑 Sooryavansham (Full HD Movie)', src: 'https://www.youtube.com/embed/vB2m1uRF30c?autoplay=1&mute=0&playsinline=1&rel=0', url: 'https://www.youtube.com/watch?v=vB2m1uRF30c' },
          'shemaroo_premiere': { title: '🌟 Shemaroo Bollywood Cinema Premiere', src: 'https://www.youtube.com/embed/videoseries?list=UUBOmfqgTZi7yDp4-3Lr_3lA&autoplay=1&mute=0&playsinline=1&rel=0', url: 'https://www.youtube.com/@shemaroomovies' }
        };

        const songCatalog = {
          'tseries_2026': { title: '🔥 T-Series Trending Hits 2026', src: 'https://www.youtube.com/embed/videoseries?list=UUq-FJ5jknLsUf-MWSy4_brA&autoplay=1&mute=0&playsinline=1&rel=0', url: 'https://www.youtube.com/@tseries' },
          'arijit_singh': { title: '💖 Arijit Singh Romantic Jukebox', src: 'https://www.youtube.com/embed/AURtJ1hvRjw?autoplay=1&mute=0&playsinline=1&rel=0', url: 'https://www.youtube.com/watch?v=AURtJ1hvRjw' },
          'party_mashup': { title: '⚡ Bollywood Dance Mashup 2026', src: 'https://www.youtube.com/embed/EFUkIyQ8p_Y?autoplay=1&mute=0&playsinline=1&rel=0', url: 'https://www.youtube.com/watch?v=EFUkIyQ8p_Y' },
          'lofi_chill': { title: '🎧 Midnight Lo-Fi Bollywood Chillout', src: 'https://www.youtube.com/embed/VaX6J6SIb3s?autoplay=1&mute=0&playsinline=1&rel=0', url: 'https://www.youtube.com/watch?v=VaX6J6SIb3s' }
        };

        const liveCatalog = {
          'aajtak': { title: '🔴 Aaj Tak Live 24x7', src: 'https://www.youtube.com/embed/videoseries?list=UUt4t-jeY85JegMlZ-E5UWtA&autoplay=1&mute=1&playsinline=1&rel=0', url: 'https://www.youtube.com/@aajtak/live', channelKey: 'aajtak', color: '#F87171', bg: 'rgba(239,68,68,0.22)', border: 'rgba(239,68,68,0.5)' },
          'lokmat': { title: '📰 Lokmat Live (Chandrapur & Vidarbha)', src: 'https://www.youtube.com/embed/videoseries?list=UU5MHSwQ2menwYF2DqKoJsZg&autoplay=1&mute=1&playsinline=1&rel=0', url: 'https://www.youtube.com/@LokmatNews/live', channelKey: 'lokmat', color: '#F87171', bg: 'rgba(239,68,68,0.22)', border: 'rgba(239,68,68,0.5)' },
          'abp': { title: '📺 ABP Majha Live 24x7', src: 'https://www.youtube.com/embed/videoseries?list=UUH7nv1A9xIrAifZJNvt7cgA&autoplay=1&mute=1&playsinline=1&rel=0', url: 'https://www.youtube.com/@ABPMajhaTV/live', channelKey: 'abp', color: '#F87171', bg: 'rgba(239,68,68,0.22)', border: 'rgba(239,68,68,0.5)' },
          'tv9': { title: '📡 TV9 Marathi Live 24x7', src: 'https://www.youtube.com/embed/videoseries?list=UUdOSeEq9Cs2Pco7OCn2_i5w&autoplay=1&mute=1&playsinline=1&rel=0', url: 'https://www.youtube.com/@tv9marathilive/live', channelKey: 'tv9', color: '#F87171', bg: 'rgba(239,68,68,0.22)', border: 'rgba(239,68,68,0.5)' },
          'cnbc': { title: '📈 CNBC Awaaz Markets Live', src: 'https://www.youtube.com/embed/videoseries?list=UUQIycDaLs3oA_h949g8vP9A&autoplay=1&mute=1&playsinline=1&rel=0', url: 'https://www.youtube.com/@CNBCAwaaz/live', channelKey: 'cnbc', color: '#38BDF8', bg: 'rgba(56,189,248,0.2)', border: 'rgba(56,189,248,0.5)' },
          'tadoba': { title: '� Tadoba-Andhari Safari (4K)', src: 'https://www.youtube.com/embed/videoseries?list=PL_b3K_uSg9-V-hM6X7j_R_f1Vj9i8cE2U&autoplay=1&mute=1&playsinline=1&rel=0', url: 'https://www.youtube.com/playlist?list=PL_b3K_uSg9-V-hM6X7j_R_f1Vj9i8cE2U', color: '#34D399', bg: 'rgba(16,185,129,0.2)', border: 'rgba(16,185,129,0.5)' }
        };

        let isOpen = false;
        let isMinimized = false;
        let currentChan = 'aajtak';
        let isDragging = false;
        let dragStartX = 0, dragStartY = 0;
        let initLeft = 0, initTop = 0;
        let isDraggableInitialized = false;

        window.FloatingLiveDesk = {
          toggle: function (e) {
            if (e) { e.stopPropagation(); e.preventDefault(); }
            isOpen ? window.FloatingLiveDesk.close() : window.FloatingLiveDesk.open();
          },

          open: function () {
            const container = document.getElementById('floatingLiveDeskContainer');
            if (!container) return;

            // Position & Size from saved dimensions if available
            try {
              const saved = localStorage.getItem('floating_live_desk_pos');
              if (saved) {
                const pos = JSON.parse(saved);
                if (pos && typeof pos.left === 'number' && typeof pos.top === 'number') {
                  const curW = pos.width || (isMinimized ? 290 : 420);
                  const maxL = Math.max(10, window.innerWidth - curW);
                  const maxT = Math.max(10, window.innerHeight - (isMinimized ? 220 : 330));
                  container.style.left = Math.max(10, Math.min(pos.left, maxL)) + 'px';
                  container.style.top = Math.max(10, Math.min(pos.top, maxT)) + 'px';
                  container.style.right = 'auto';
                }
                if (pos && pos.width && !isMinimized) {
                  container.style.width = pos.width + 'px';
                  const vWrap = document.getElementById('flLiveVideoWrap');
                  if (vWrap && pos.videoHeight) vWrap.style.height = pos.videoHeight + 'px';
                }
              }
            } catch (err) { }

            container.style.display = 'block';
            isOpen = true;

            this.initDraggable();
            this.initResizable();

            const iframe = document.getElementById('flLiveIframe');
            if (iframe && (!iframe.src || iframe.src === 'about:blank')) {
              this.playVideo('5n-1o0_K_98', 'NIFTY & BANK NIFTY LIVE ANALYSIS', 'Market Desk');
              this.searchKeyword('share market live hindi');
            }
          },

          close: function (e) {
            if (e) { e.stopPropagation(); e.preventDefault(); }
            const container = document.getElementById('floatingLiveDeskContainer');
            if (container) container.style.display = 'none';
            isOpen = false;
          },

          resetPosition: function (e) {
            if (e) { e.stopPropagation(); e.preventDefault(); }
            try { localStorage.removeItem('floating_live_desk_pos'); } catch (err) { }
            const container = document.getElementById('floatingLiveDeskContainer');
            const vWrap = document.getElementById('flLiveVideoWrap');
            if (!container) return;
            container.style.transition = 'all 240ms cubic-bezier(0.16, 1, 0.3, 1)';
            container.style.top = '65px';
            container.style.right = '24px';
            container.style.left = 'auto';
            container.style.width = '420px';
            if (vWrap) vWrap.style.height = '195px';
            setTimeout(() => { if (container) container.style.transition = ''; }, 260);
            const tag = document.getElementById('floatingLiveFloatTag');
            if (tag) tag.textContent = '✦ ANCHORED';
          },

          isControlsHidden: false,

          toggleControlsOnly: function (e) {
            if (e) { e.stopPropagation(); e.preventDefault(); }
            const controls = document.getElementById('floatingLiveDeskControls');
            const foldBtn = document.getElementById('floatingLiveDeskFoldBtn');
            if (!controls) return;

            this.isControlsHidden = !this.isControlsHidden;
            controls.style.display = this.isControlsHidden ? 'none' : 'block';

            if (foldBtn) {
              if (this.isControlsHidden) {
                foldBtn.innerHTML = '▼ Show Search';
                foldBtn.style.background = 'rgba(56,189,248,0.15)';
                foldBtn.style.borderColor = 'rgba(56,189,248,0.45)';
                foldBtn.style.color = '#38BDF8';
                foldBtn.title = 'Open Search & Video Grid';
              } else {
                foldBtn.innerHTML = '▲ Hide Search';
                foldBtn.style.background = 'rgba(239,68,68,0.14)';
                foldBtn.style.borderColor = 'rgba(239,68,68,0.4)';
                foldBtn.style.color = '#FCA5A5';
                foldBtn.title = 'Minimize / Hide Search & Feed Panel Only';
              }
            }
          },

          toggleMinimize: function (e) {
            if (e) { e.stopPropagation(); e.preventDefault(); }
            const container = document.getElementById('floatingLiveDeskContainer');
            const controls = document.getElementById('floatingLiveDeskControls');
            const minBtn = document.getElementById('floatingLiveDeskMinBtn');
            const foldBtn = document.getElementById('floatingLiveDeskFoldBtn');
            const videoWrap = document.getElementById('flLiveVideoWrap');
            if (!container) return;

            isMinimized = !isMinimized;
            if (isMinimized) {
              if (controls) controls.style.display = 'none';
              if (foldBtn) foldBtn.style.display = 'none';
              container.style.width = '290px';
              if (videoWrap) videoWrap.style.height = '155px';
              if (minBtn) { minBtn.innerHTML = '🗖 Expand'; minBtn.title = 'Expand to Full Suite'; }
            } else {
              if (controls) controls.style.display = this.isControlsHidden ? 'none' : 'block';
              if (foldBtn) foldBtn.style.display = 'inline-flex';
              container.style.width = '420px';
              if (videoWrap) videoWrap.style.height = '195px';
              if (minBtn) { minBtn.innerHTML = '🗕 Mini'; minBtn.title = 'Compact / Mini View'; }
            }
          },

          currentVideoId: '5n-1o0_K_98',
          isFeedOpen: false,

          handleSearch: function (e) {
            if (e) { e.preventDefault(); e.stopPropagation(); }
            const inp = document.getElementById('flYtSearchInput');
            if (!inp) return;
            const val = inp.value.trim();
            if (!val) return;

            // Check if it's a direct URL or video ID
            const vid = this.extractVideoId(val);
            if (vid) {
              this.playVideo(vid, 'Playing: ' + val.substring(0, 32));
              inp.value = '';
              return;
            }

            // Otherwise perform real YouTube search
            this.searchKeyword(val);
          },

          searchKeyword: function (query) {
            const inp = document.getElementById('flYtSearchInput');
            if (inp && query) inp.value = query;

            const feedContainer = document.getElementById('flYtFeedContainer');
            const feedGrid = document.getElementById('flYtFeedGrid');
            const toggleBtn = document.getElementById('flToggleFeedBtn');

            if (feedContainer) feedContainer.style.display = 'block';
            this.isFeedOpen = true;
            if (toggleBtn) toggleBtn.textContent = '✕ Close Feed';

            if (feedGrid) {
              feedGrid.innerHTML = `
            <div style="text-align:center; padding:15px; color:#94A3B8; font-size:11px;">
              <span style="display:inline-block; animation:spin 1s linear infinite;">�</span> Searching YouTube for "<b>${query}</b>"...
            </div>
          `;
            }

            fetch(`/api/youtube/search?q=${encodeURIComponent(query)}`)
              .then(res => res.json())
              .then(data => {
                if (!feedGrid) return;
                const items = (data && data.results) || [];
                if (!items.length) {
                  feedGrid.innerHTML = `
                <div style="text-align:center; padding:12px; color:#EF4444; font-size:10px;">
                  No YouTube results found for "${query}". Try another search term!
                </div>
              `;
                  return;
                }

                feedGrid.innerHTML = items.map(v => `
              <div onclick="FloatingLiveDesk.playVideo('${v.id}', '${v.title.replace(/'/g, "\'")}', '${v.channel.replace(/'/g, "\'")}')" style="
                display:flex; gap:8px; align-items:center; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08);
                border-radius:6px; padding:5px 7px; cursor:pointer; transition:all 150ms ease;
              " onmouseover="this.style.background='rgba(239,68,68,0.12)'; this.style.borderColor='rgba(239,68,68,0.35)';"
                 onmouseout="this.style.background='rgba(255,255,255,0.04)'; this.style.borderColor='rgba(255,255,255,0.08)';">
                <div style="position:relative; width:80px; height:45px; flex-shrink:0; border-radius:4px; overflow:hidden; background:#000;">
                  <img src="${v.thumb}" alt="" style="width:100%; height:100%; object-fit:cover;" loading="lazy">
                  ${v.is_live ? '<span style="position:absolute; bottom:2px; right:2px; background:#EF4444; color:#fff; font-size:7.5px; font-weight:800; padding:1px 3px; border-radius:2px;">LIVE</span>' : (v.length ? `<span style="position:absolute; bottom:2px; right:2px; background:rgba(0,0,0,0.8); color:#fff; font-size:7.5px; font-weight:700; padding:1px 3px; border-radius:2px;">${v.length}</span>` : '')}
                </div>
                <div style="flex:1; min-width:0;">
                  <div style="font-size:10px; font-weight:700; color:#F1F5F9; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1.2;">
                    ${v.title}
                  </div>
                  <div style="font-size:8.5px; color:#94A3B8; margin-top:2px; display:flex; align-items:center; gap:4px;">
                    <span>📺 ${v.channel}</span>
                  </div>
                </div>
              </div>
            `).join('');
              })
              .catch(err => {
                if (feedGrid) {
                  feedGrid.innerHTML = `
                <div style="text-align:center; padding:10px; color:#EF4444; font-size:10px;">
                  Error fetching YouTube feed: ${err.message || 'Network error'}
                </div>
              `;
                }
              });
          },

          toggleFeed: function () {
            const feedContainer = document.getElementById('flYtFeedContainer');
            const toggleBtn = document.getElementById('flToggleFeedBtn');
            if (!feedContainer) return;

            this.isFeedOpen = !this.isFeedOpen;
            feedContainer.style.display = this.isFeedOpen ? 'block' : 'none';
            if (toggleBtn) {
              toggleBtn.textContent = this.isFeedOpen ? '✕ Close Feed' : '☰ Browse Feed';
            }
            if (this.isFeedOpen) {
              const feedGrid = document.getElementById('flYtFeedGrid');
              if (feedGrid && !feedGrid.children.length) {
                this.searchKeyword('share market live hindi');
              }
            }
          },

          playVideo: function (videoId, title, channel) {
            if (!videoId) return;
            this.currentVideoId = videoId;
            const iframe = document.getElementById('flLiveIframe');
            const descEl = document.getElementById('flLiveChannelName');
            const popLink = document.getElementById('flLivePopoutLink');

            const embedUrl = `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=0&playsinline=1&rel=0`;
            const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;

            if (iframe) iframe.src = embedUrl;
            if (descEl) descEl.textContent = title ? (channel ? `${title} • ${channel}` : title) : `YouTube Video (${videoId})`;
            if (popLink) popLink.href = watchUrl;
          },

          extractVideoId: function (raw) {
            if (!raw) return null;
            raw = raw.trim();
            if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;
            try {
              const urlObj = new URL(raw.startsWith('http') ? raw : 'https://' + raw);
              if (urlObj.hostname.includes('youtube.com') || urlObj.hostname.includes('youtu.be')) {
                if (urlObj.searchParams.has('v')) return urlObj.searchParams.get('v');
                if (urlObj.hostname.includes('youtu.be')) return urlObj.pathname.replace(/^\//, '').split('?')[0];
                if (urlObj.pathname.includes('/live/')) return urlObj.pathname.split('/live/')[1].split('/')[0].split('?')[0];
                if (urlObj.pathname.includes('/shorts/')) return urlObj.pathname.split('/shorts/')[1].split('/')[0].split('?')[0];
              }
            } catch (e) { }
            return null;
          },

          refresh: function () {
            if (this.currentVideoId) {
              this.playVideo(this.currentVideoId);
            } else {
              this.searchKeyword('share market live hindi');
            }
          },


          initResizable: function () {
            const resizeHandle = document.getElementById('floatingLiveDeskResizeHandle');
            const container = document.getElementById('floatingLiveDeskContainer');
            const shield = document.getElementById('floatingLiveDragShield');
            const videoWrap = document.getElementById('flLiveVideoWrap');
            if (!resizeHandle || !container || resizeHandle.getAttribute('data-init')) return;
            resizeHandle.setAttribute('data-init', 'true');

            let isResizing = false;
            let startX = 0, startY = 0;
            let startW = 0, startH = 0;
            let startVideoH = 0;

            const onResizeStart = (clientX, clientY, e) => {
              if (e) { e.stopPropagation(); e.preventDefault(); }
              if (isMinimized) return; // don't resize when minimized
              isResizing = true;
              startX = clientX;
              startY = clientY;
              startW = container.offsetWidth;
              startH = container.offsetHeight;
              startVideoH = videoWrap ? videoWrap.offsetHeight : 195;

              if (shield) shield.style.display = 'block';
              container.style.borderColor = 'rgba(56,189,248,0.85)';
              const tag = document.getElementById('floatingLiveFloatTag');
              if (tag) tag.textContent = '✦ RESIZING...';
            };

            const onResizeMove = (clientX, clientY) => {
              if (!isResizing) return;
              const dx = clientX - startX;
              const dy = clientY - startY;

              // Compute new dimensions with constraints (Min: 320x220, Max: 800px or viewport width)
              const minW = 320;
              const maxW = Math.min(820, window.innerWidth - 30);
              const newW = Math.max(minW, Math.min(startW + dx, maxW));
              container.style.width = newW + 'px';

              // Proportional or delta height adjustment on the video wrap
              if (videoWrap) {
                const minVH = 160;
                const maxVH = Math.min(480, window.innerHeight - 180);
                const newVH = Math.max(minVH, Math.min(startVideoH + dy, maxVH));
                videoWrap.style.height = newVH + 'px';
              }
            };

            const onResizeEnd = () => {
              if (!isResizing) return;
              isResizing = false;
              if (shield) shield.style.display = 'none';
              container.style.borderColor = 'rgba(239,68,68,0.45)';
              const tag = document.getElementById('floatingLiveFloatTag');
              if (tag) tag.textContent = '✦ RESIZED';

              // Persist width and video height
              try {
                const currLeft = parseInt(container.style.left, 10);
                const currTop = parseInt(container.style.top, 10);
                const w = container.offsetWidth;
                const vH = videoWrap ? videoWrap.offsetHeight : 195;
                localStorage.setItem('floating_live_desk_pos', JSON.stringify({
                  left: isNaN(currLeft) ? 24 : currLeft,
                  top: isNaN(currTop) ? 65 : currTop,
                  width: w,
                  videoHeight: vH
                }));
              } catch (err) { }
            };

            resizeHandle.addEventListener('mousedown', (e) => onResizeStart(e.clientX, e.clientY, e));
            window.addEventListener('mousemove', (e) => {
              if (isResizing) { e.preventDefault(); onResizeMove(e.clientX, e.clientY); }
            });
            window.addEventListener('mouseup', onResizeEnd);

            resizeHandle.addEventListener('touchstart', (e) => {
              if (e.touches && e.touches.length === 1) onResizeStart(e.touches[0].clientX, e.touches[0].clientY, e);
            }, { passive: false });

            window.addEventListener('touchmove', (e) => {
              if (isResizing && e.touches && e.touches.length === 1) {
                e.preventDefault();
                onResizeMove(e.touches[0].clientX, e.touches[0].clientY);
              }
            }, { passive: false });

            window.addEventListener('touchend', onResizeEnd);
          },

          initDraggable: function () {
            if (isDraggableInitialized) return;
            isDraggableInitialized = true;

            const header = document.getElementById('floatingLiveDeskHeader');
            const container = document.getElementById('floatingLiveDeskContainer');
            const shield = document.getElementById('floatingLiveDragShield');
            if (!header || !container) return;

            const onStart = (clientX, clientY, target) => {
              if (target && (target.tagName === 'BUTTON' || target.tagName === 'A' || target.closest('button') || target.closest('a'))) {
                return;
              }
              isDragging = true;
              dragStartX = clientX;
              dragStartY = clientY;

              const rect = container.getBoundingClientRect();
              initLeft = rect.left;
              initTop = rect.top;

              container.style.right = 'auto';
              container.style.left = initLeft + 'px';
              container.style.top = initTop + 'px';

              if (shield) shield.style.display = 'block';
              header.style.cursor = 'grabbing';
              container.style.borderColor = 'rgba(56,189,248,0.85)';
              container.style.boxShadow = '0 30px 80px rgba(0,0,0,0.95), 0 0 35px rgba(56,189,248,0.35)';

              const tag = document.getElementById('floatingLiveFloatTag');
              if (tag) tag.textContent = '✦ DRAGGING...';
            };

            const onMove = (clientX, clientY) => {
              if (!isDragging) return;
              const dx = clientX - dragStartX;
              const dy = clientY - dragStartY;

              let newLeft = initLeft + dx;
              let newTop = initTop + dy;

              const maxL = Math.max(8, window.innerWidth - container.offsetWidth - 8);
              const maxT = Math.max(8, window.innerHeight - container.offsetHeight - 8);

              newLeft = Math.max(8, Math.min(newLeft, maxL));
              newTop = Math.max(8, Math.min(newTop, maxT));

              container.style.left = newLeft + 'px';
              container.style.top = newTop + 'px';
            };

            const onEnd = () => {
              if (!isDragging) return;
              isDragging = false;

              if (shield) shield.style.display = 'none';
              header.style.cursor = 'grab';
              container.style.borderColor = 'rgba(239,68,68,0.45)';
              container.style.boxShadow = '0 24px 60px rgba(0,0,0,0.95), 0 0 35px rgba(239,68,68,0.22)';

              const tag = document.getElementById('floatingLiveFloatTag');
              if (tag) tag.textContent = '✦ FLOATING';

              const currLeft = parseInt(container.style.left, 10);
              const currTop = parseInt(container.style.top, 10);
              if (!isNaN(currLeft) && !isNaN(currTop)) {
                try {
                  localStorage.setItem('floating_live_desk_pos', JSON.stringify({ left: currLeft, top: currTop }));
                } catch (err) { }
              }
            };

            header.addEventListener('mousedown', (e) => onStart(e.clientX, e.clientY, e.target));
            window.addEventListener('mousemove', (e) => {
              if (isDragging) { e.preventDefault(); onMove(e.clientX, e.clientY); }
            });
            window.addEventListener('mouseup', onEnd);

            header.addEventListener('touchstart', (e) => {
              if (e.touches && e.touches.length === 1) onStart(e.touches[0].clientX, e.touches[0].clientY, e.target);
            }, { passive: true });

            window.addEventListener('touchmove', (e) => {
              if (isDragging && e.touches && e.touches.length === 1) {
                e.preventDefault();
                onMove(e.touches[0].clientX, e.touches[0].clientY);
              }
            }, { passive: false });

            window.addEventListener('touchend', onEnd);

            header.addEventListener('dblclick', (e) => {
              if (e.target && (e.target.tagName === 'BUTTON' || e.target.tagName === 'A')) return;
              window.FloatingLiveDesk.toggleMinimize(e);
            });
          }
        };

        window.toggleFloatingLiveDesk = function (e) {
          window.FloatingLiveDesk.toggle(e);
        };
      })();

      /* PORTFOLIO PERFORMANCE TRACKING - JAVASCRIPT */
      let perfChartInstance = null;
      let currentPerfPortfolioId = null;
      let currentPerfPortfolioItems = [];

      window.initPortfolioPerformance = function (portfolioId, portfolioItems) {
        currentPerfPortfolioId = portfolioId;
        currentPerfPortfolioItems = portfolioItems || [];
        const section = document.getElementById('portfolioPerformanceSection');
        if (section) section.style.display = 'block';
        loadBenchmarks();
        loadPerformanceData();
        updateLastSnapshotDisplay();
      };

      async function loadBenchmarks() {
        try {
          const resp = await fetch('/api/benchmarks');
          const data = await resp.json();
          if (data.success && data.benchmarks) {
            const select = document.getElementById('perfBenchmarkSelect');
            if (select) {
              select.innerHTML = data.benchmarks.map(b =>
                `<option value="${b.key}">${b.name} (${b.scheme_name})</option>`
              ).join('');
            }
          }
        } catch (e) {
          console.error('[Perf] Failed to load benchmarks:', e);
        }
      }

      async function loadPerformanceData() {
        if (!currentPerfPortfolioId) return;
        try {
          const benchmark = document.getElementById('perfBenchmarkSelect')?.value || 'nifty_50';
          const resp = await fetch(`/api/portfolio/${currentPerfPortfolioId}/performance?benchmark=${benchmark}&days=365`);
          const data = await resp.json();
          if (data.success) {
            renderPerfMetrics(data);
            renderPerfChart(data);
            renderPerfComparison(data);
          }
        } catch (e) {
          console.error('[Perf] Failed to load performance data:', e);
        }
      }

      function renderPerfMetrics(data) {
        const grid = document.getElementById('perfMetricsGrid');
        const empty = document.getElementById('perfEmptyState');
        if (!data.snapshots || data.snapshots.length === 0) {
          if (grid) grid.innerHTML = '';
          if (empty) empty.style.display = 'block';
          return;
        }
        if (empty) empty.style.display = 'none';

        const pm = data.portfolio_metrics || {};
        const bm = data.benchmark_metrics || {};
        const latest = data.snapshots[data.snapshots.length - 1] || {};
        const totalValue = latest.total_value || 0;
        const totalInvested = latest.total_invested || 0;
        const gain = totalValue - totalInvested;
        const gainPct = totalInvested > 0 ? (gain / totalInvested * 100) : 0;

        const metrics = [
          { label: 'Current Value', value: `₹${totalValue.toLocaleString()}`, sub: `Invested: ₹${totalInvested.toLocaleString()}`, color: 'neutral' },
          { label: 'Total Gain / Loss', value: `${gain >= 0 ? '+' : ''}₹${Math.round(gain).toLocaleString()}`, sub: `${gainPct >= 0 ? '+' : ''}${gainPct.toFixed(2)}%`, color: gain >= 0 ? 'positive' : 'negative' },
          { label: 'Portfolio Return', value: `${pm.absolute_return !== null ? pm.absolute_return.toFixed(2) : 'N/A'}%`, sub: 'Absolute return since inception', color: (pm.absolute_return || 0) >= 0 ? 'positive' : 'negative' },
          { label: `Benchmark (${data.benchmark?.name || 'Nifty 50'})`, value: `${bm.absolute_return !== null ? bm.absolute_return.toFixed(2) : 'N/A'}%`, sub: 'Benchmark absolute return', color: (bm.absolute_return || 0) >= 0 ? 'positive' : 'negative' },
          { label: 'Alpha vs Benchmark', value: `${(pm.absolute_return || 0) - (bm.absolute_return || 0) >= 0 ? '+' : ''}${(pm.absolute_return || 0) - (bm.absolute_return || 0).toFixed(2)}%`, sub: 'Excess return over benchmark', color: 'neutral' },
          { label: 'Volatility', value: `${bm.volatility !== null ? bm.volatility.toFixed(2) : 'N/A'}%`, sub: 'Annualized volatility', color: 'neutral' },
        ];

        if (grid) {
          grid.innerHTML = metrics.map(m => `
        <div class="perf-metric-card">
          <span class="perf-metric-label">${m.label}</span>
          <div class="perf-metric-value ${m.color}">${m.value}</div>
          <span class="perf-metric-sub">${m.sub}</span>
        </div>
      `).join('');
        }
      }

      function renderPerfChart(data) {
        const ctx = document.getElementById('perfChart');
        if (!ctx) return;
        if (perfChartInstance) perfChartInstance.destroy();

        const chartData = data.chart_data || [];
        const benchHistory = data.benchmark_history || [];
        const labels = chartData.map(d => d.date);

        const portfolioValues = chartData.map((d, i) => {
          if (chartData.length === 0) return 100;
          const firstVal = chartData[0].portfolio_value || 1;
          const val = d.portfolio_value || firstVal;
          return ((val / firstVal) * 100).toFixed(2);
        });

        const benchmarkValues = benchHistory.map((d, i) => {
          if (benchHistory.length === 0) return 100;
          const firstVal = benchHistory[0].nav || 1;
          const val = d.nav || firstVal;
          return ((val / firstVal) * 100).toFixed(2);
        });

        perfChartInstance = new Chart(ctx, {
          type: 'line',
          data: {
            labels: labels,
            datasets: [
              {
                label: 'Your Portfolio',
                data: portfolioValues,
                borderColor: '#10B981',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.4,
                pointRadius: 0,
              },
              {
                label: data.benchmark?.name || 'Benchmark',
                data: benchmarkValues,
                borderColor: '#00D2FF',
                backgroundColor: 'rgba(0, 210, 255, 0.05)',
                borderWidth: 2,
                borderDash: [6, 4],
                fill: false,
                tension: 0.4,
                pointRadius: 0,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { position: 'top', labels: { color: '#F8FAFC', font: { weight: '700' } } },
              tooltip: { mode: 'index', intersect: false },
            },
            scales: {
              x: { ticks: { color: '#94A3B8', font: { size: 11 } }, grid: { color: 'rgba(255,255,255,0.03)' } },
              y: { ticks: { color: '#94A3B8', font: { size: 11 } }, grid: { color: 'rgba(255,255,255,0.03)' }, min: 0 },
            },
          },
        });
      }

      function renderPerfComparison(data) {
        const tbody = document.getElementById('perfComparisonBody');
        if (!tbody) return;
        const pm = data.portfolio_metrics || {};
        const bm = data.benchmark_metrics || {};
        const periods = [
          { label: 'Total Return', p: pm.absolute_return, b: bm.absolute_return },
          { label: 'CAGR', p: null, b: bm.cagr },
          { label: 'Volatility', p: null, b: bm.volatility },
          { label: 'Sharpe Ratio', p: null, b: bm.sharpe_ratio },
          { label: 'Max Drawdown', p: null, b: bm.max_drawdown },
        ];
        tbody.innerHTML = periods.map(period => {
          const pVal = period.p !== null ? period.p.toFixed(2) : 'N/A';
          const bVal = period.b !== null ? period.b.toFixed(2) : 'N/A';
          const alpha = period.p !== null && period.b !== null
            ? ((period.p - period.b) >= 0 ? '+' : '') + (period.p - period.b).toFixed(2)
            : 'N/A';
          return `<tr><td>${period.label}</td><td class="portfolio-col">${pVal}</td><td class="benchmark-col">${bVal}</td><td>${alpha}</td></tr>`;
        }).join('');
      }

      async function recordPortfolioSnapshot() {
        if (!currentPerfPortfolioId || !currentPerfPortfolioItems.length) {
          alert('No portfolio data available. Please save a portfolio first.');
          return;
        }
        const btn = document.querySelector('.perf-snapshot-btn');
        const originalText = btn.innerHTML;
        btn.innerHTML = '� Recording...';
        btn.disabled = true;
        try {
          const benchmark = document.getElementById('perfBenchmarkSelect')?.value || 'nifty_50';
          const resp = await fetch(`/api/portfolio/${currentPerfPortfolioId}/snapshot`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ portfolio: currentPerfPortfolioItems, benchmark: benchmark }),
          });
          const data = await resp.json();
          if (data.success) {
            updateLastSnapshotDisplay();
            loadPerformanceData();
            btn.innerHTML = '✅ Recorded';
            setTimeout(() => { btn.innerHTML = originalText; btn.disabled = false; }, 2000);
          } else {
            alert('Failed to record snapshot: ' + (data.error || 'Unknown error'));
            btn.innerHTML = originalText;
            btn.disabled = false;
          }
        } catch (e) {
          console.error('[Perf] Snapshot error:', e);
          alert('Error recording snapshot');
          btn.innerHTML = originalText;
          btn.disabled = false;
        }
      }

      function updateLastSnapshotDisplay() {
        const el = document.getElementById('perfLastSnapshot');
        if (!el) return;
        const now = new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
        el.textContent = `Last recorded: ${now}`;
      }

      document.addEventListener('DOMContentLoaded', () => {
        const select = document.getElementById('perfBenchmarkSelect');
        if (select) {
          select.addEventListener('change', () => { loadPerformanceData(); });
        }
      });

    