    (function () {
      'use strict';

      function singleKeyShortcutsEnabled() {
        try {
          return localStorage.getItem('heynuo_shortcuts_enabled') !== 'false';
        } catch (error) {
          return true;
        }
      }

      // 1. Audio Engine State
      let audio = null;
      let isPlaying = false;
      let currentPlayingCardId = null;
      let currentPlayingSurah = 1;
      let currentPlayingAyahList = [1];
      let currentPlayingAyahIndex = 0;
      let currentPlaybackTitle = '';
      let currentPlaybackRange = '';
      let currentSpeed = 1.0;
      const speeds = [1.0, 1.25, 1.5, 0.75];
      let isLooping = false;
      let autoAdvance = true;
      let currentView = 'cards';
      let selectedSurah = 'all';

      // Audio Elements
      const playerMainPlayBtn = document.getElementById('playerMainPlayBtn');
      const playerMainIcon = document.getElementById('playerMainIcon');
      const playerTrackTitle = document.getElementById('playerTrackTitle');
      const playerTrackSub = document.getElementById('playerTrackSub');
      const playerCurrentTime = document.getElementById('playerCurrentTime');
      const playerTotalTime = document.getElementById('playerTotalTime');
      const playerProgressFill = document.getElementById('playerProgressFill');
      const playerBufferedFill = document.getElementById('playerBufferedFill');
      const playerScrubBar = document.getElementById('playerScrubBar');
      const speedCycleBtn = document.getElementById('speedCycleBtn');
      const speedValLabel = document.getElementById('speedValLabel');
      const repeatToggleBtn = document.getElementById('repeatToggleBtn');
      const volumeToggleBtn = document.getElementById('volumeToggleBtn');
      const volumeIcon = document.getElementById('volumeIcon');
      const prevAyahBtn = document.getElementById('prevAyahBtn');
      const nextAyahBtn = document.getElementById('nextAyahBtn');
      const playerStatus = document.getElementById('playerStatus');
      let audioFallbackAttempted = false;

      function setPlayerStatus(message, isError = false, isBusy = false) {
        if (playerStatus) {
          playerStatus.textContent = message;
          playerStatus.classList.toggle('hidden', !message);
          playerStatus.classList.toggle('text-danger', isError);
          playerStatus.classList.toggle('text-secondary', !isError);
        }
        playerMainPlayBtn?.setAttribute('aria-busy', String(isBusy));
        document.getElementById('audioPlayerBar')?.setAttribute('aria-busy', String(isBusy));
      }

      function formatTime(s) {
        if (!s || isNaN(s) || s < 0) return '00:00';
        const mins = String(Math.floor(s / 60)).padStart(2, '0');
        const secs = String(Math.floor(s % 60)).padStart(2, '0');
        return `${mins}:${secs}`;
      }

      // Keep the seek bar's ARIA state in sync with the audio element so
      // screen-reader and keyboard users can perceive playback position.
      function updateScrubberAria(currentTime, duration) {
        if (!playerScrubBar) return;
        const pct = duration && isFinite(duration)
          ? Math.round((currentTime / duration) * 100)
          : 0;
        playerScrubBar.setAttribute('aria-valuenow', String(Math.max(0, Math.min(100, pct))));
        playerScrubBar.setAttribute('aria-valuetext', `${formatTime(currentTime)} of ${formatTime(duration)}`);
      }

      function getEveryAyahUrl(surah, ayah) {
        const sPad = String(surah).padStart(3, '0');
        const aPad = String(ayah).padStart(3, '0');
        return `https://everyayah.com/data/Alafasy_128kbps/${sPad}${aPad}.mp3`;
      }

      function initAudio() {
        if (audio) return audio;
        audio = new Audio();

        audio.addEventListener('timeupdate', () => {
          if (audio.duration) {
            const pct = (audio.currentTime / audio.duration) * 100;
            if (playerProgressFill) playerProgressFill.style.width = pct + '%';
            if (playerCurrentTime) playerCurrentTime.textContent = formatTime(audio.currentTime);
            updateScrubberAria(audio.currentTime, audio.duration);
          }
        });

        audio.addEventListener('loadedmetadata', () => {
          if (playerTotalTime && audio.duration) {
            playerTotalTime.textContent = formatTime(audio.duration);
          }
          updateScrubberAria(audio.currentTime || 0, audio.duration || 0);
        });

        // Show how much of the current recitation has been downloaded.
        audio.addEventListener('progress', () => {
          if (!playerBufferedFill || !audio.buffered || !audio.buffered.length || !audio.duration) return;
          const bufferedEnd = audio.buffered.end(audio.buffered.length - 1);
          const pct = Math.min(100, (bufferedEnd / audio.duration) * 100);
          playerBufferedFill.style.width = pct + '%';
        });

        audio.addEventListener('play', () => {
          isPlaying = true;
          setPlayerStatus('');
          updatePlayIcons();
        });
        audio.addEventListener('pause', () => {
          isPlaying = false;
          updatePlayIcons();
        });
        audio.addEventListener('waiting', () => setPlayerStatus('Buffering audio...', false, true));
        audio.addEventListener('playing', () => setPlayerStatus(''));

        audio.addEventListener('ended', () => {
          // If multi-verse, advance to next verse in the range
          if (currentPlayingAyahIndex < currentPlayingAyahList.length - 1) {
            currentPlayingAyahIndex++;
            playCurrentAyahStep();
            return;
          }

          // Passage complete
          if (isLooping) {
            currentPlayingAyahIndex = 0;
            playCurrentAyahStep();
          } else if (autoAdvance) {
            advanceToNextCard();
          } else {
            isPlaying = false;
            updatePlayIcons();
          }
        });

        audio.addEventListener('error', () => {
          if (audioFallbackAttempted) {
            isPlaying = false;
            updatePlayIcons();
            setPlayerStatus('Audio is unavailable. Try another verse or check your connection.', true);
            return;
          }

          // Try the mirror once; repeated media errors must not reload it forever.
          audioFallbackAttempted = true;
          setPlayerStatus('Trying alternate audio source...', false, true);
          const sPad = String(currentPlayingSurah).padStart(3, '0');
          const aPad = String(currentPlayingAyahList[currentPlayingAyahIndex]).padStart(3, '0');
          audio.src = `https://files.alislam.cloud/audio/tilawat/ashiq/${sPad}-${aPad}-AR.mp3`;
          audio.play().catch(() => {
            isPlaying = false;
            updatePlayIcons();
            setPlayerStatus('Audio is unavailable. Try another verse or check your connection.', true);
          });
        });

        return audio;
      }

      function playCurrentAyahStep() {
        if (!audio) initAudio();
        const currentAyah = currentPlayingAyahList[currentPlayingAyahIndex];
        audioFallbackAttempted = false;
        audio.src = getEveryAyahUrl(currentPlayingSurah, currentAyah);
        audio.playbackRate = currentSpeed;

        // Reset the timeline for the new recitation.
        if (playerProgressFill) playerProgressFill.style.width = '0%';
        if (playerBufferedFill) playerBufferedFill.style.width = '0%';
        if (playerCurrentTime) playerCurrentTime.textContent = '00:00';
        if (playerTotalTime) playerTotalTime.textContent = '00:00';
        updateScrubberAria(0, 0);

        if (playerTrackTitle) {
          playerTrackTitle.textContent = `${currentPlaybackTitle} (Ayah ${currentAyah})`;
        }
        if (playerTrackSub) {
          playerTrackSub.textContent = `Alafasy (128kbps EveryAyah) • Passage ${currentPlaybackRange}`;
        }

        highlightActiveCard(currentPlayingCardId);
        isPlaying = false;
        setPlayerStatus('Loading audio...', false, true);
        updatePlayIcons();

        audio.play().catch(error => {
          if (error?.name === 'NotAllowedError') {
            isPlaying = false;
            updatePlayIcons();
            setPlayerStatus('Tap play to start recitation.');
          }
        });
      }

      function startCardRecitation(cardId, surah, ayahList, rangeStr, titleStr) {
        initAudio();
        currentPlayingCardId = cardId;
        currentPlayingSurah = surah;
        currentPlayingAyahList = (ayahList && ayahList.length) ? ayahList : [1];
        currentPlayingAyahIndex = 0;
        currentPlaybackTitle = titleStr || `Surah ${surah}:${rangeStr}`;
        currentPlaybackRange = rangeStr;

        playCurrentAyahStep();
      }

      function togglePlayPause() {
        if (!audio || !currentPlayingCardId) {
          if (currentView === 'table') {
            const firstRow = document.querySelector('.canonical-table-row:not([style*="display: none"])');
            if (firstRow) {
              const btn = firstRow.querySelector('.table-recite-btn');
              if (btn) btn.click();
            }
          } else {
            const firstCard = document.querySelector('.verse-article:not([style*="display: none"])');
            if (firstCard) {
              const btn = firstCard.querySelector('.play-card-btn');
              if (btn) btn.click();
            }
          }
          return;
        }

        if (isPlaying) {
          audio.pause();
          isPlaying = false;
        } else {
          audio.play().then(() => {
            isPlaying = true;
          }).catch(() => {});
        }
        updatePlayIcons();
      }

      function updatePlayIcons() {
        if (playerMainIcon) {
          playerMainIcon.textContent = isPlaying ? 'pause' : 'play_arrow';
        }
        if (playerMainPlayBtn) {
          playerMainPlayBtn.setAttribute('aria-pressed', String(isPlaying));
          playerMainPlayBtn.setAttribute('aria-label', isPlaying ? 'Pause recitation (Space)' : 'Play or pause recitation (Space)');
        }
        document.querySelectorAll('.play-card-btn').forEach(btn => {
          const card = btn.closest('.verse-article');
          const cardId = card ? card.getAttribute('data-id') : null;
          const isThis = (cardId === String(currentPlayingCardId) && isPlaying);
          const iconSpan = btn.querySelector('.material-symbols-outlined');
          if (iconSpan) iconSpan.textContent = isThis ? 'pause' : 'play_arrow';
          btn.setAttribute('aria-pressed', String(isThis));
          btn.classList.toggle('bg-primary-container', isThis);
        });
        document.querySelectorAll('.table-recite-btn, .drawer-recite-btn').forEach(btn => {
          const btnId = btn.getAttribute('data-id');
          const isThis = (btnId === String(currentPlayingCardId) && isPlaying);
          const iconSpan = btn.querySelector('.material-symbols-outlined');
          if (iconSpan) iconSpan.textContent = isThis ? 'pause' : 'play_arrow';
          btn.setAttribute('aria-pressed', String(isThis));
          btn.classList.toggle('bg-primary-container', isThis);
        });
      }

      function highlightActiveCard(cardId) {
        document.querySelectorAll('.verse-article').forEach(c => c.classList.remove('is-playing-card'));
        document.querySelectorAll('.canonical-table-row').forEach(r => r.classList.remove('is-playing-row'));

        const activeCard = document.querySelector(`.verse-article[data-id="${cardId}"]`);
        if (activeCard) {
          activeCard.classList.add('is-playing-card');
        }
        const activeRow = document.querySelector(`.canonical-table-row[data-id="${cardId}"]`);
        if (activeRow) {
          activeRow.classList.add('is-playing-row');
        }
      }

      function advanceToNextCard() {
        if (currentView === 'table') {
          const visibleRows = Array.from(document.querySelectorAll('.canonical-table-row')).filter(r => r.style.display !== 'none');
          if (!visibleRows.length) return;
          const currentIdx = visibleRows.findIndex(r => r.getAttribute('data-id') === String(currentPlayingCardId));
          const nextIdx = (currentIdx + 1) < visibleRows.length ? (currentIdx + 1) : 0;
          const nextRow = visibleRows[nextIdx];
          if (nextRow) {
            const btn = nextRow.querySelector('.table-recite-btn');
            if (btn) btn.click();
            nextRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        } else {
          const visibleCards = Array.from(document.querySelectorAll('.verse-article')).filter(c => c.style.display !== 'none');
          if (!visibleCards.length) return;
          const currentIdx = visibleCards.findIndex(c => c.getAttribute('data-id') === String(currentPlayingCardId));
          const nextIdx = (currentIdx + 1) < visibleCards.length ? (currentIdx + 1) : 0;
          const nextCard = visibleCards[nextIdx];
          if (nextCard) {
            const btn = nextCard.querySelector('.play-card-btn');
            if (btn) btn.click();
            nextCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }
      }

      function advanceToPrevCard() {
        if (currentView === 'table') {
          const visibleRows = Array.from(document.querySelectorAll('.canonical-table-row')).filter(r => r.style.display !== 'none');
          if (!visibleRows.length) return;
          const currentIdx = visibleRows.findIndex(r => r.getAttribute('data-id') === String(currentPlayingCardId));
          const prevIdx = (currentIdx - 1) >= 0 ? (currentIdx - 1) : (visibleRows.length - 1);
          const prevRow = visibleRows[prevIdx];
          if (prevRow) {
            const btn = prevRow.querySelector('.table-recite-btn');
            if (btn) btn.click();
            prevRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        } else {
          const visibleCards = Array.from(document.querySelectorAll('.verse-article')).filter(c => c.style.display !== 'none');
          if (!visibleCards.length) return;
          const currentIdx = visibleCards.findIndex(c => c.getAttribute('data-id') === String(currentPlayingCardId));
          const prevIdx = (currentIdx - 1) >= 0 ? (currentIdx - 1) : (visibleCards.length - 1);
          const prevCard = visibleCards[prevIdx];
          if (prevCard) {
            const btn = prevCard.querySelector('.play-card-btn');
            if (btn) btn.click();
            prevCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }
      }

      playerMainPlayBtn?.addEventListener('click', togglePlayPause);
      prevAyahBtn?.addEventListener('click', advanceToPrevCard);
      nextAyahBtn?.addEventListener('click', advanceToNextCard);

      // Seek bar: pointer drag (with capture) plus full keyboard support.
      let isScrubbing = false;
      function seekFromPointer(e) {
        if (!audio || !audio.duration || !playerScrubBar) return;
        const rect = playerScrubBar.getBoundingClientRect();
        if (!rect.width) return;
        const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const targetTime = audio.duration * pos;
        audio.currentTime = targetTime;
        if (playerProgressFill) playerProgressFill.style.width = (pos * 100) + '%';
        if (playerCurrentTime) playerCurrentTime.textContent = formatTime(targetTime);
        updateScrubberAria(targetTime, audio.duration);
      }

      playerScrubBar?.addEventListener('pointerdown', (e) => {
        if (!audio || !audio.duration) return;
        isScrubbing = true;
        try { playerScrubBar.setPointerCapture(e.pointerId); } catch (_) { }
        seekFromPointer(e);
        e.preventDefault();
      });
      playerScrubBar?.addEventListener('pointermove', (e) => {
        if (isScrubbing) seekFromPointer(e);
      });
      const finishScrub = (e) => {
        if (!isScrubbing) return;
        isScrubbing = false;
        try { playerScrubBar?.releasePointerCapture(e.pointerId); } catch (_) { }
      };
      playerScrubBar?.addEventListener('pointerup', finishScrub);
      playerScrubBar?.addEventListener('pointercancel', finishScrub);

      playerScrubBar?.addEventListener('keydown', (e) => {
        if (!audio || !audio.duration) return;
        const step = e.shiftKey ? 15 : 5;
        let next = null;
        switch (e.key) {
          case 'ArrowLeft':
          case 'ArrowDown':
            next = audio.currentTime - step;
            break;
          case 'ArrowRight':
          case 'ArrowUp':
            next = audio.currentTime + step;
            break;
          case 'Home':
            next = 0;
            break;
          case 'End':
            next = audio.duration;
            break;
          default:
            return;
        }
        e.preventDefault();
        next = Math.max(0, Math.min(audio.duration, next));
        audio.currentTime = next;
        if (playerProgressFill) playerProgressFill.style.width = (next / audio.duration) * 100 + '%';
        if (playerCurrentTime) playerCurrentTime.textContent = formatTime(next);
        updateScrubberAria(next, audio.duration);
      });

      speedCycleBtn?.addEventListener('click', () => {
        const nextIdx = (speeds.indexOf(currentSpeed) + 1) % speeds.length;
        currentSpeed = speeds[nextIdx];
        if (speedValLabel) speedValLabel.textContent = currentSpeed + 'x';
        speedCycleBtn?.setAttribute('aria-label', `Playback speed: ${currentSpeed}x`);
        if (audio) audio.playbackRate = currentSpeed;
      });

      repeatToggleBtn?.addEventListener('click', () => {
        isLooping = !isLooping;
        repeatToggleBtn.classList.toggle('text-primary', isLooping);
        repeatToggleBtn.classList.toggle('bg-surface-container-low', isLooping);
        repeatToggleBtn.setAttribute('aria-pressed', String(isLooping));
      });

      let lastVolume = 1.0;
      volumeToggleBtn?.addEventListener('click', () => {
        if (!audio) return;
        const isMuted = audio.muted || audio.volume === 0;
        if (isMuted) {
          audio.muted = false;
          audio.volume = lastVolume || 1.0;
          if (volumeIcon) volumeIcon.textContent = 'volume_up';
        } else {
          lastVolume = audio.volume;
          audio.muted = true;
          if (volumeIcon) volumeIcon.textContent = 'volume_off';
        }
        // Stable toggle label: "pressed" means audio is muted. isMuted is the
        // state before the click, so the resulting state is its inverse.
        volumeToggleBtn?.setAttribute('aria-pressed', String(!isMuted));
      });

      // 2. Render ALL 108 Master Verses & Top 10 Bonus items
      const dynamicVersesFeed = document.getElementById('dynamicVersesFeed');
      let cardsRendered = false;
      let cardsRendering = false;
      let tableRendered = false;

      function buildVerseCardHtml(v, isBonus) {
        const idLabel = isBonus ? v.id : ('#' + String(v.id).padStart(3, '0') + ' / 108');
        const surahDisplay = 'Surah ' + v.surahName + ' (' + v.verseRange + ') • ' + (v.surahTranslation || '');
        const crossRefBadge = v.crossReferenced ? (
          '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/10 text-amber-800 dark:text-amber-300 font-mono text-[11px] font-bold">' +
            '<span class="material-symbols-outlined text-[14px]">star</span>' +
            '<span>' + v.crossReferenced + ' Cross-Referenced</span>' +
          '</span>'
        ) : '';

        const audioVersesJson = JSON.stringify(v.audioVerses || [v.startAyah || 1]);
        const dataCategories = [
          v.category || '',
          v.isTopCrossReferenced ? 'top10' : '',
          isBonus ? 'bonus' : '',
          v.topic || ''
        ].join(' ').toLowerCase();

        const alislamUrl = v.alislamAppUrl || ('https://www.alislam.org/quran/app/' + v.surah + ':' + (v.startAyah || 1));

        return (
          '<article class="verse-article bg-surface rounded-xl border border-outline-variant/60 shadow-sm overflow-hidden transition-all" id="verse-' + v.id + '" data-id="' + v.id + '" data-surah="' + v.surah + '" data-ayah="' + v.verseRange + '" data-category="' + dataCategories + '">' +
            '<!-- Card Header -->' +
            '<div class="px-5 sm:px-6 py-3.5 bg-surface-container-low/50 border-b border-outline-variant/40 flex flex-wrap items-center justify-between gap-3">' +
              '<div class="flex items-center gap-2 flex-wrap">' +
                '<span class="inline-flex items-center px-2.5 py-0.5 rounded bg-primary text-on-primary font-mono text-xs font-bold shadow-2xs">' +
                  idLabel +
                '</span>' +
                '<h3 class="text-sm font-bold text-on-surface">' +
                  surahDisplay +
                '</h3>' +
                '<span class="px-2 py-0.5 rounded bg-secondary-container text-on-surface font-arabic-sacred text-xs font-normal" dir="rtl">' +
                  (v.surahNameAr || '') +
                '</span>' +
                '<span class="px-2 py-0.5 rounded bg-surface-container text-secondary text-[11px] font-semibold uppercase tracking-wider">' +
                  (v.category || 'Canonical') +
                '</span>' +
                crossRefBadge +
              '</div>' +
              '<div class="flex items-center gap-1.5">' +
                '<button class="play-card-btn flex items-center gap-1 px-3 py-1 rounded bg-primary hover:bg-primary-container text-on-primary hover:text-on-primary-container text-xs font-semibold transition-all shadow-xs active:scale-95 cursor-pointer" data-id="' + v.id + '" data-surah="' + v.surah + '" data-verses=\'' + audioVersesJson + '\' data-range="' + v.verseRange + '" data-title="Surah ' + v.surahName + ' (' + v.verseRange + ')" type="button">' +
                  '<span class="material-symbols-outlined text-[16px]">play_arrow</span>' +
                  '<span>Recite</span>' +
                '</button>' +
                '<button class="copy-card-btn p-1.5 rounded bg-surface text-on-surface-variant hover:text-on-surface hover:bg-surface-container border border-outline-variant/40 transition-colors cursor-pointer" data-id="' + v.id + '" title="Copy complete citation with Arabic, Transliteration & Translation" type="button">' +
                  '<span class="material-symbols-outlined text-[16px]">content_copy</span>' +
                '</button>' +
                '<button class="bookmark-card-btn p-1.5 rounded bg-surface text-on-surface-variant hover:text-amber-500 hover:bg-surface-container border border-outline-variant/40 transition-colors cursor-pointer" data-id="' + v.id + '" title="Bookmark this verse" type="button">' +
                  '<span class="material-symbols-outlined text-[16px]">bookmark_border</span>' +
                '</button>' +
                '<a href="quran.html?surah=' + v.surah + '" class="p-1.5 rounded bg-surface text-on-surface-variant hover:text-primary hover:bg-surface-container border border-outline-variant/40 transition-colors" title="View Surah ' + v.surah + ' in Quran Library">' +
                  '<span class="material-symbols-outlined text-[16px]">auto_stories</span>' +
                '</a>' +
              '</div>' +
            '</div>' +
            '<!-- Card Body -->' +
            '<div class="p-5 sm:p-7 lg:p-8 space-y-6">' +
              '<!-- Topic & Context Badge -->' +
              '<div class="flex items-start gap-2.5 p-3 rounded-lg bg-surface-container-low/60 border border-outline-variant/30 text-xs">' +
                '<span class="material-symbols-outlined text-primary text-[18px] shrink-0 mt-0.5">menu_book</span>' +
                '<div>' +
                  '<span class="font-bold text-on-surface">Thematic Context:</span>' +
                  '<span class="text-on-surface-variant ml-1">' + v.topic + '</span>' +
                  '<span class="text-outline-variant mx-1.5">•</span>' +
                  '<span class="font-bold text-on-surface">Source Book:</span>' +
                  '<span class="text-primary italic ml-1">' + v.sourceBook + '</span>' +
                  (v.pdfRef ? ('<span class="text-outline-variant mx-1.5">•</span><span class="font-mono text-[11px] text-secondary">PDF Citation: ' + v.pdfRef + '</span>') : '') +
                '</div>' +
              '</div>' +
              '<!-- Sacred Arabic Text -->' +
              '<div class="text-right dir-rtl" dir="rtl" lang="ar">' +
                '<p class="font-arabic-sacred text-on-surface text-2xl sm:text-3xl tracking-wide select-all arabic-display-text" style="font-size: 1.85rem;">' +
                  v.arabic +
                '</p>' +
              '</div>' +
              '<!-- Academic Transliteration -->' +
              '<div class="translit-block bg-surface rounded-lg p-4 border border-outline-variant/40 space-y-1.5">' +
                '<div class="flex items-center justify-between text-outline font-mono text-[11px] uppercase tracking-wider pb-1 border-b border-outline-variant/20">' +
                  '<span class="flex items-center gap-1">' +
                    '<span class="material-symbols-outlined text-[14px] text-primary">spellcheck</span>' +
                    '<span>Academic Transliteration (DIN 31635 Standard)</span>' +
                  '</span>' +
                  '<span>Phonetics</span>' +
                '</div>' +
                '<p class="font-mono text-xs text-on-surface-variant leading-relaxed">' +
                  v.transliteration +
                '</p>' +
              '</div>' +
              '<!-- Translation -->' +
              '<div class="translation-block space-y-1.5">' +
                '<div class="flex items-center justify-between text-outline text-xs uppercase tracking-wider font-semibold pb-1 border-b border-outline-variant/20">' +
                  '<span class="flex items-center gap-1">' +
                    '<span class="material-symbols-outlined text-[14px] text-primary">translate</span>' +
                    '<span>Theological Translation (Saheeh International)</span>' +
                  '</span>' +
                  '<span>English Recension</span>' +
                '</div>' +
                '<p class="text-sm text-on-surface leading-relaxed">' +
                  v.translation +
                '</p>' +
              '</div>' +
            '</div>' +
            '<!-- Card Footer -->' +
            '<div class="px-5 sm:px-6 py-2.5 bg-surface-container-low/30 border-t border-outline-variant/40 flex flex-wrap items-center justify-between text-xs text-secondary gap-2 font-mono">' +
              '<div class="flex items-center gap-4 flex-wrap">' +
                '<span>Surah ' + v.surah + ':' + v.verseRange + '</span>' +
                '<span>Source: ' + v.sourceBook + '</span>' +
                '<span class="text-success font-semibold">Verified Canonical</span>' +
              '</div>' +
              '<div>' +
                '<button class="ext-app-link hover:text-primary transition-colors inline-flex items-center gap-1 cursor-pointer" data-url="' + alislamUrl + '" type="button">' +
                  '<span>Al-Islam Reference</span>' +
                  '<span class="material-symbols-outlined text-[13px]">open_in_new</span>' +
                '</button>' +
              '</div>' +
            '</div>' +
          '</article>'
        );
      }

      function buildVerseTableRowHtml(v, isBonus) {
        const audioVersesJson = JSON.stringify(v.audioVerses || [1]);
        const alislamUrl = v.alislamAppUrl || ('https://www.alislam.org/quran/app/' + v.surah + ':' + (v.startAyah || 1));
        const bonusTag = isBonus ? '<span class="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400">Bonus</span>' : '';
        const indexLabel = isBonus ? ('★' + (v.bonusNumber || '')) : v.id;

        return (
          '<tr class="canonical-table-row hover:bg-surface-container-low/60 transition-colors border-b border-outline-variant/30 cursor-pointer" data-id="' + v.id + '" data-surah="' + v.surah + '" data-ayah="' + v.verseRange + '" data-category="' + (v.category || '') + '">' +
            '<td class="py-3 px-3 text-center font-mono font-bold text-on-surface">' + indexLabel + '</td>' +
            '<td class="py-3 px-2 text-center font-mono text-secondary">' + v.surah + '</td>' +
            '<td class="py-3 px-4">' +
              '<div class="font-semibold text-on-surface flex items-center">' + v.surahName + bonusTag + '</div>' +
              (v.surahNameAr ? ('<div class="font-arabic-sacred text-xs text-primary/80 mt-0.5">' + v.surahNameAr + '</div>') : '') +
            '</td>' +
            '<td class="py-3 px-3 font-mono font-semibold text-primary">' + v.verseRange + '</td>' +
            '<td class="py-3 px-4 max-w-xs">' +
              '<div class="font-medium text-on-surface line-clamp-1" title="' + v.topic + '">' + v.topic + '</div>' +
              '<div class="text-[11px] text-secondary mt-0.5 line-clamp-1">' + (v.category || 'Canonical') + '</div>' +
            '</td>' +
            '<td class="py-3 px-4 text-xs italic text-on-surface-variant max-w-[180px] truncate" title="' + v.sourceBook + '">' + v.sourceBook + '</td>' +
            '<td class="py-3 px-4 text-right whitespace-nowrap">' +
              '<div class="inline-flex items-center gap-1 justify-end">' +
                '<button type="button" class="table-recite-btn px-2.5 py-1 rounded bg-primary hover:bg-primary-container text-on-primary hover:text-on-primary-container text-xs font-semibold inline-flex items-center gap-1 transition-all shadow-2xs active:scale-95 cursor-pointer" data-id="' + v.id + '" data-surah="' + v.surah + '" data-verses=\'' + audioVersesJson + '\' data-range="' + v.verseRange + '" data-title="Surah ' + v.surahName + ' (' + v.verseRange + ')" title="Recite ' + v.surahName + ' ' + v.verseRange + '">' +
                  '<span class="material-symbols-outlined text-[15px]">play_arrow</span>' +
                  '<span>Recite</span>' +
                '</button>' +
                '<button type="button" class="table-expand-btn p-1.5 rounded bg-surface hover:bg-surface-container text-on-surface-variant border border-outline-variant/40 transition-colors cursor-pointer" data-id="' + v.id + '" title="Toggle full Arabic, transliteration & translation">' +
                  '<span class="material-symbols-outlined text-[16px] transition-transform">expand_more</span>' +
                '</button>' +
              '</div>' +
            '</td>' +
          '</tr>' +
          '<!-- Expandable Drawer Row -->' +
          '<tr class="canonical-drawer-row hidden bg-surface-container-low/40 border-b border-outline-variant/40" id="drawer-' + v.id + '">' +
            '<td colspan="7" class="p-4 sm:p-6 lg:p-7 space-y-5">' +
              '<div class="flex items-center justify-between flex-wrap gap-3 pb-3 border-b border-outline-variant/30">' +
                '<div class="flex items-center gap-2.5 flex-wrap">' +
                  '<span class="px-2 py-0.5 rounded font-mono text-xs font-bold bg-primary text-on-primary">Ayah ' + v.verseRange + '</span>' +
                  '<h4 class="font-bold text-on-surface text-base sm:text-lg">' + v.surahName + ' (' + (v.surahTranslation || '') + ')</h4>' +
                  (v.surahNameAr ? ('<span class="font-arabic-sacred text-base text-primary/90">' + v.surahNameAr + '</span>') : '') +
                '</div>' +
                '<div class="flex items-center gap-1.5">' +
                  '<button type="button" class="drawer-recite-btn flex items-center gap-1 px-3 py-1 rounded bg-primary hover:bg-primary-container text-on-primary hover:text-on-primary-container text-xs font-semibold transition-all shadow-xs active:scale-95 cursor-pointer" data-id="' + v.id + '" data-surah="' + v.surah + '" data-verses=\'' + audioVersesJson + '\' data-range="' + v.verseRange + '" data-title="Surah ' + v.surahName + ' (' + v.verseRange + ')">' +
                    '<span class="material-symbols-outlined text-[15px]">play_arrow</span>' +
                    '<span>Recite</span>' +
                  '</button>' +
                  '<button type="button" class="drawer-copy-btn p-1.5 rounded bg-surface text-on-surface-variant hover:text-on-surface hover:bg-surface-container border border-outline-variant/40 transition-colors cursor-pointer" data-id="' + v.id + '" title="Copy complete text">' +
                    '<span class="material-symbols-outlined text-[15px]">content_copy</span>' +
                  '</button>' +
                  '<button type="button" class="drawer-bookmark-btn p-1.5 rounded bg-surface text-on-surface-variant hover:text-amber-500 hover:bg-surface-container border border-outline-variant/40 transition-colors cursor-pointer" data-id="' + v.id + '" title="Bookmark verse">' +
                    '<span class="material-symbols-outlined text-[15px]">bookmark_border</span>' +
                  '</button>' +
                  '<a href="quran.html?surah=' + v.surah + '" class="p-1.5 rounded bg-surface text-on-surface-variant hover:text-primary hover:bg-surface-container border border-outline-variant/40 transition-colors" title="View Surah ' + v.surah + ' in Library">' +
                    '<span class="material-symbols-outlined text-[15px]">auto_stories</span>' +
                  '</a>' +
                  '<button type="button" class="ext-app-link p-1.5 rounded bg-surface text-on-surface-variant hover:text-primary hover:bg-surface-container border border-outline-variant/40 transition-colors cursor-pointer" data-url="' + alislamUrl + '" title="Open in Al-Islam App">' +
                    '<span class="material-symbols-outlined text-[15px]">open_in_new</span>' +
                  '</button>' +
                '</div>' +
              '</div>' +
              '<div class="flex items-start gap-2.5 p-3 rounded-lg bg-surface-container-low/80 border border-outline-variant/30 text-xs">' +
                '<span class="material-symbols-outlined text-primary text-[18px] shrink-0 mt-0.5">menu_book</span>' +
                '<div>' +
                  '<span class="font-bold text-on-surface">Thematic Context:</span>' +
                  '<span class="text-on-surface-variant ml-1">' + v.topic + '</span>' +
                  '<span class="text-outline-variant mx-1.5">•</span>' +
                  '<span class="font-bold text-on-surface">Source Book:</span>' +
                  '<span class="text-primary italic ml-1">' + v.sourceBook + '</span>' +
                '</div>' +
              '</div>' +
              '<div class="text-right dir-rtl" dir="rtl" lang="ar">' +
                '<p class="font-arabic-sacred text-on-surface text-2xl sm:text-3xl tracking-wide select-all arabic-display-text" style="font-size: 1.85rem;">' + v.arabic + '</p>' +
              '</div>' +
              '<div class="translit-block bg-surface rounded-lg p-3.5 border border-outline-variant/40 space-y-1">' +
                '<div class="text-outline font-mono text-[10px] uppercase tracking-wider pb-1 border-b border-outline-variant/20">DIN 31635 Academic Transliteration</div>' +
                '<p class="font-mono text-xs text-on-surface-variant leading-relaxed">' + v.transliteration + '</p>' +
              '</div>' +
              '<div class="translation-block space-y-1">' +
                '<div class="text-outline text-xs uppercase tracking-wider font-semibold pb-1 border-b border-outline-variant/20">Saheeh International Translation</div>' +
                '<p class="text-sm text-on-surface leading-relaxed">' + v.translation + '</p>' +
              '</div>' +
            '</td>' +
          '</tr>'
        );
      }

      function renderAllVerses() {
        if (typeof MASTER_VERSES_DATA === 'undefined' || !dynamicVersesFeed || cardsRendered || cardsRendering) return;
        cardsRendering = true;

        const verses = MASTER_VERSES_DATA.map(verse => ({ verse, isBonus: false }));
        if (typeof TOP_CROSS_REFERENCED_ADDITIONAL !== 'undefined') {
          TOP_CROSS_REFERENCED_ADDITIONAL.forEach(verse => verses.push({ verse, isBonus: true }));
        }

        const chunkSize = 8;
        const scheduleFrame = typeof window.requestAnimationFrame === 'function'
          ? callback => window.requestAnimationFrame(callback)
          : callback => window.setTimeout(callback, 16);

        function appendVerseChunk(startIndex) {
          const endIndex = Math.min(startIndex + chunkSize, verses.length);
          const cardsHtml = verses.slice(startIndex, endIndex)
            .map(item => buildVerseCardHtml(item.verse, item.isBonus))
            .join('');

          if (startIndex === 0) dynamicVersesFeed.innerHTML = '';
          dynamicVersesFeed.insertAdjacentHTML('beforeend', cardsHtml);

          if (endIndex < verses.length) {
            scheduleFrame(() => appendVerseChunk(endIndex));
            return;
          }

          cardsRendered = true;
          cardsRendering = false;
          dynamicVersesFeed.setAttribute('aria-busy', 'false');
          attachCardHandlers();
          refreshBookmarkStates();
          applyFilter();
        }

        // Give the shared header and page controls a chance to paint before
        // adding the large verse feed to the document.
        scheduleFrame(() => scheduleFrame(() => appendVerseChunk(0)));
      }

      function renderCanonicalTable() {
        if (typeof MASTER_VERSES_DATA === 'undefined' || tableRendered) return;
        const tableBody = document.getElementById('canonicalVersesTableBody');
        if (!tableBody) return;

        let tableHtml = MASTER_VERSES_DATA.map(v => buildVerseTableRowHtml(v, false)).join('');
        if (typeof TOP_CROSS_REFERENCED_ADDITIONAL !== 'undefined') {
          tableHtml += TOP_CROSS_REFERENCED_ADDITIONAL.map(v => buildVerseTableRowHtml(v, true)).join('');
        }
        tableBody.innerHTML = tableHtml;
        attachTableHandlers();
        refreshBookmarkStates();
        // The table is rendered lazily, so apply the reader's current font
        // size to its freshly created Arabic text as well.
        updateFontSize(currentFontSize);
        tableRendered = true;
      }

      // 2b. Bookmark State (shared heynuo-bookmarks string IDs)
      function getBookmarkIds() {
        try {
          const saved = JSON.parse(localStorage.getItem('heynuo-bookmarks') || '[]');
          return Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : [];
        } catch (error) {
          return [];
        }
      }

      function applyBookmarkState(button, isSaved) {
        const icon = button.querySelector('.material-symbols-outlined');
        if (icon) icon.textContent = isSaved ? 'bookmark' : 'bookmark_border';
        button.classList.toggle('text-amber-700', isSaved);
        button.setAttribute('aria-pressed', String(isSaved));
        button.setAttribute('aria-label', isSaved ? 'Remove bookmark for this verse' : 'Bookmark this verse');
      }

      function refreshBookmarkStates() {
        const saved = new Set(getBookmarkIds());
        document.querySelectorAll('.bookmark-card-btn, .drawer-bookmark-btn').forEach(button => {
          applyBookmarkState(button, saved.has(String(button.getAttribute('data-id'))));
        });
      }

      function toggleBookmarkState(id) {
        try {
          const saved = getBookmarkIds();
          const isSaved = saved.includes(id);
          const next = isSaved ? saved.filter(item => item !== id) : [...saved, id];
          localStorage.setItem('heynuo-bookmarks', JSON.stringify(next));
          document.querySelectorAll('.bookmark-card-btn, .drawer-bookmark-btn').forEach(button => {
            if (String(button.getAttribute('data-id')) === id) {
              applyBookmarkState(button, !isSaved);
            }
          });
        } catch (error) { }
      }

      // 3. Attach Card Interactive Handlers (Audio, Copy, Bookmark, External Link)
      function attachCardHandlers() {
        document.querySelectorAll('.play-card-btn').forEach(btn => {
          btn.onclick = () => {
            const card = btn.closest('.verse-article');
            const cardId = card ? card.getAttribute('data-id') : btn.getAttribute('data-id');
            const surah = parseInt(btn.getAttribute('data-surah'), 10) || 1;
            let verses = [];
            try {
              verses = JSON.parse(btn.getAttribute('data-verses') || '[]');
            } catch (e) {
              verses = [1];
            }
            const range = btn.getAttribute('data-range') || (surah + ':1');
            const title = btn.getAttribute('data-title') || ('Surah ' + surah + ' (' + range + ')');

            if (currentPlayingCardId === cardId && isPlaying) {
              togglePlayPause();
            } else {
              startCardRecitation(cardId, surah, verses, range, title);
            }
          };
        });

        document.querySelectorAll('.copy-card-btn').forEach(btn => {
          btn.onclick = () => {
            const card = btn.closest('.verse-article');
            if (!card) return;
            const title = card.querySelector('h3')?.innerText || '';
            const topic = card.querySelector('.text-on-surface-variant')?.innerText || '';
            const arabic = card.querySelector('.arabic-display-text, [lang="ar"]')?.innerText || '';
            const translit = card.querySelector('.translit-block p')?.innerText || '';
            const translation = card.querySelector('.translation-block p')?.innerText || '';
            const textToCopy = '【 ' + title.trim() + ' 】\n[Topic]: ' + topic.trim() + '\n\n' + arabic.trim() + '\n\n[Transliteration (DIN 31635)]:\n' + translit.trim() + '\n\n[Translation (Saheeh International)]:\n' + translation.trim() + '\n\n— Extracted from Master Compilation of Quranic Verses (62 Books) • Ruqyah (https://heynuo.github.io/Ruqyah.io/quran-verses.html)';

            if (navigator.clipboard) {
              navigator.clipboard.writeText(textToCopy).then(() => {
                const icon = btn.querySelector('.material-symbols-outlined');
                if (icon) icon.textContent = 'check';
                setTimeout(() => { if (icon) icon.textContent = 'content_copy'; }, 1800);
              });
            }
          };
        });

        document.querySelectorAll('.bookmark-card-btn').forEach(btn => {
          btn.onclick = () => {
            const card = btn.closest('.verse-article');
            const id = String(card ? card.getAttribute('data-id') : btn.getAttribute('data-id') || '');
            if (id) toggleBookmarkState(id);
          };
        });

        document.querySelectorAll('.ext-app-link').forEach(btn => {
          btn.onclick = () => {
            const url = btn.getAttribute('data-url');
            if (url) window.open(url, '_blank', 'noopener,noreferrer');
          };
        });
      }

      // Attach Table Interactive Handlers (Row expand, recite, copy, bookmark)
      function attachTableHandlers() {
        document.querySelectorAll('.canonical-table-row').forEach(row => {
          row.addEventListener('click', (e) => {
            if (e.target.closest('button') || e.target.closest('a')) return;
            const id = row.getAttribute('data-id');
            toggleTableRowDrawer(id);
          });
        });

        document.querySelectorAll('.table-expand-btn').forEach(btn => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const id = btn.getAttribute('data-id');
            toggleTableRowDrawer(id);
          });
        });

        function toggleTableRowDrawer(id) {
          const drawer = document.getElementById('drawer-' + id);
          const row = document.querySelector('.canonical-table-row[data-id="' + id + '"]');
          const expandIcon = row?.querySelector('.table-expand-btn .material-symbols-outlined');
          if (!drawer) return;
          const isHidden = drawer.classList.contains('hidden');
          drawer.classList.toggle('hidden', !isHidden);
          if (expandIcon) {
            expandIcon.textContent = isHidden ? 'expand_less' : 'expand_more';
          }
        }

        document.querySelectorAll('.table-recite-btn, .drawer-recite-btn').forEach(btn => {
          btn.onclick = (e) => {
            e.stopPropagation();
            const cardId = btn.getAttribute('data-id');
            const surah = parseInt(btn.getAttribute('data-surah'), 10) || 1;
            let verses = [];
            try {
              verses = JSON.parse(btn.getAttribute('data-verses') || '[]');
            } catch (e) {
              verses = [1];
            }
            const range = btn.getAttribute('data-range') || (surah + ':1');
            const title = btn.getAttribute('data-title') || ('Surah ' + surah + ' (' + range + ')');

            if (currentPlayingCardId === cardId && isPlaying) {
              togglePlayPause();
            } else {
              startCardRecitation(cardId, surah, verses, range, title);
            }
          };
        });

        document.querySelectorAll('.drawer-copy-btn').forEach(btn => {
          btn.onclick = (e) => {
            e.stopPropagation();
            const drawer = btn.closest('.canonical-drawer-row');
            if (!drawer) return;
            const title = drawer.querySelector('h4')?.innerText || '';
            const topic = drawer.querySelector('.text-on-surface-variant')?.innerText || '';
            const arabic = drawer.querySelector('.arabic-display-text')?.innerText || '';
            const translit = drawer.querySelector('.translit-block p')?.innerText || '';
            const translation = drawer.querySelector('.translation-block p')?.innerText || '';
            const textToCopy = '【 ' + title.trim() + ' 】\n[Topic]: ' + topic.trim() + '\n\n' + arabic.trim() + '\n\n[Transliteration (DIN 31635)]:\n' + translit.trim() + '\n\n[Translation (Saheeh International)]:\n' + translation.trim() + '\n\n— Extracted from Master Compilation of Quranic Verses (62 Books) • Ruqyah (https://heynuo.github.io/Ruqyah.io/quran-verses.html)';

            if (navigator.clipboard) {
              navigator.clipboard.writeText(textToCopy).then(() => {
                const icon = btn.querySelector('.material-symbols-outlined');
                if (icon) icon.textContent = 'check';
                setTimeout(() => { if (icon) icon.textContent = 'content_copy'; }, 1800);
              });
            }
          };
        });

        document.querySelectorAll('.drawer-bookmark-btn').forEach(btn => {
          btn.onclick = (e) => {
            e.stopPropagation();
            const id = String(btn.getAttribute('data-id') || '');
            if (id) toggleBookmarkState(id);
          };
        });
      }

      // 4. Checkbox Toggles: Transliteration & Translation
      const toggleTranslit = document.getElementById('toggleTranslit');
      const toggleTranslation = document.getElementById('toggleTranslation');

      toggleTranslit?.addEventListener('change', () => {
        const show = toggleTranslit.checked;
        document.querySelectorAll('.translit-block').forEach(b => b.style.display = show ? 'block' : 'none');
      });

      toggleTranslation?.addEventListener('change', () => {
        const show = toggleTranslation.checked;
        document.querySelectorAll('.translation-block').forEach(b => b.style.display = show ? 'block' : 'none');
      });

      // 5. Font Size Adjuster
      let currentFontSize = 100;
      const fontDecBtn = document.getElementById('fontDecBtn');
      const fontIncBtn = document.getElementById('fontIncBtn');
      const fontValEl = document.getElementById('fontValEl');

      function updateFontSize(val) {
        currentFontSize = Math.max(75, Math.min(160, val));
        if (fontValEl) fontValEl.textContent = currentFontSize + '%';
        const remVal = (1.85 * (currentFontSize / 100)).toFixed(2) + 'rem';
        document.querySelectorAll('.arabic-display-text').forEach(t => {
          t.style.fontSize = remVal;
        });
      }

      fontDecBtn?.addEventListener('click', () => updateFontSize(currentFontSize - 10));
      fontIncBtn?.addEventListener('click', () => updateFontSize(currentFontSize + 10));

      // 6. Auto-Advance Audio Toggle
      const autoAdvanceToggleBtn = document.getElementById('autoAdvanceToggleBtn');
      const autoAdvanceStatusLabel = document.getElementById('autoAdvanceStatusLabel');
      if (autoAdvanceToggleBtn) {
        autoAdvanceToggleBtn.setAttribute('aria-pressed', String(autoAdvance));
        autoAdvanceToggleBtn.addEventListener('click', () => {
          autoAdvance = !autoAdvance;
          if (autoAdvanceStatusLabel) autoAdvanceStatusLabel.textContent = autoAdvance ? 'Auto-Advance: On' : 'Auto-Advance: Off';
          autoAdvanceToggleBtn.classList.toggle('bg-secondary-container', autoAdvance);
          autoAdvanceToggleBtn.setAttribute('aria-pressed', String(autoAdvance));
        });
      }

      // 7. Dual View Switcher (Cards Grid vs Canonical Master Table)
      const viewCardsBtn = document.getElementById('viewCardsBtn');
      const viewTableBtn = document.getElementById('viewTableBtn');
      const jumpToTableBtn = document.getElementById('jumpToTableBtn');
      const viewAll108TableBtn = document.getElementById('viewAll108TableBtn');
      const dynamicVersesFeedEl = document.getElementById('dynamicVersesFeed');
      const canonicalVersesTableWrapEl = document.getElementById('canonicalVersesTableWrap');

      function setView(view) {
        currentView = view;
        const isTable = view === 'table';
        if (viewCardsBtn) viewCardsBtn.setAttribute('aria-pressed', String(!isTable));
        if (viewTableBtn) viewTableBtn.setAttribute('aria-pressed', String(isTable));
        if (isTable) {
          renderCanonicalTable();
          if (dynamicVersesFeedEl) dynamicVersesFeedEl.classList.add('hidden');
          if (canonicalVersesTableWrapEl) canonicalVersesTableWrapEl.classList.remove('hidden');
          if (viewCardsBtn) {
            viewCardsBtn.classList.remove('bg-surface', 'text-primary', 'shadow-xs');
            viewCardsBtn.classList.add('text-on-surface-variant');
          }
          if (viewTableBtn) {
            viewTableBtn.classList.add('bg-surface', 'text-primary', 'shadow-xs');
            viewTableBtn.classList.remove('text-on-surface-variant');
          }
        } else {
          if (dynamicVersesFeedEl) dynamicVersesFeedEl.classList.remove('hidden');
          if (canonicalVersesTableWrapEl) canonicalVersesTableWrapEl.classList.add('hidden');
          if (viewCardsBtn) {
            viewCardsBtn.classList.add('bg-surface', 'text-primary', 'shadow-xs');
            viewCardsBtn.classList.remove('text-on-surface-variant');
          }
          if (viewTableBtn) {
            viewTableBtn.classList.remove('bg-surface', 'text-primary', 'shadow-xs');
            viewTableBtn.classList.add('text-on-surface-variant');
          }
        }
      }

      viewCardsBtn?.addEventListener('click', () => {
        setView('cards');
        applyFilter();
      });
      viewTableBtn?.addEventListener('click', () => {
        setView('table');
        applyFilter();
      });
      // Reflect the default cards view in the toggle buttons' ARIA state.
      setView('cards');

      function jumpToCanonicalTable() {
        setView('table');
        if (corpusSearchInput) corpusSearchInput.value = '';
        selectedSurah = 'all';
        if (surahSelect) surahSelect.value = 'all';
        activeCategory = 'all';
        categoryTabBtns.forEach((b, idx) => {
          b.classList.toggle('active', idx === 0);
          b.classList.toggle('bg-primary', idx === 0);
          b.classList.toggle('text-on-primary', idx === 0);
          b.classList.toggle('bg-surface', idx !== 0);
          b.classList.toggle('text-on-surface-variant', idx !== 0);
        });
        applyFilter();

        if (canonicalVersesTableWrapEl) {
          canonicalVersesTableWrapEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }

      jumpToTableBtn?.addEventListener('click', jumpToCanonicalTable);
      viewAll108TableBtn?.addEventListener('click', jumpToCanonicalTable);

      // 8. Surah Dropdown Filter Setup (All 44 Represented Surahs)
      const surahSelect = document.getElementById('surahSelect');
      function populateSurahSelect() {
        if (!surahSelect || typeof MASTER_VERSES_DATA === 'undefined') return;
        const surahMap = new Map();
        MASTER_VERSES_DATA.forEach(v => {
          if (!surahMap.has(v.surah)) {
            surahMap.set(v.surah, { id: v.surah, name: v.surahName, ar: v.surahNameAr || '' });
          }
        });
        const sorted = Array.from(surahMap.values()).sort((a, b) => a.id - b.id);
        let opts = '<option value="all">✨ All 44 Surahs</option>';
        sorted.forEach(s => {
          opts += '<option value="' + s.id + '">' + s.id + '. ' + s.name + (s.ar ? (' (' + s.ar + ')') : '') + '</option>';
        });
        surahSelect.innerHTML = opts;
        surahSelect.addEventListener('change', () => {
          selectedSurah = surahSelect.value;
          applyFilter();
        });
      }

      // 9. Random Ayah Discovery
      const randomAyahBtn = document.getElementById('randomAyahBtn');
      function discoverRandomAyah() {
        if (typeof MASTER_VERSES_DATA === 'undefined' || !MASTER_VERSES_DATA.length) return;
        const randIdx = Math.floor(Math.random() * MASTER_VERSES_DATA.length);
        const item = MASTER_VERSES_DATA[randIdx];

        if (corpusSearchInput) corpusSearchInput.value = '';
        selectedSurah = 'all';
        if (surahSelect) surahSelect.value = 'all';
        activeCategory = 'all';
        categoryTabBtns.forEach((b, idx) => {
          b.classList.toggle('active', idx === 0);
          b.classList.toggle('bg-primary', idx === 0);
          b.classList.toggle('text-on-primary', idx === 0);
          b.classList.toggle('bg-surface', idx !== 0);
          b.classList.toggle('text-on-surface-variant', idx !== 0);
        });
        applyFilter();

        if (currentView === 'table') {
          const targetRow = document.querySelector('.canonical-table-row[data-id="' + item.id + '"]');
          if (targetRow) {
            targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
            targetRow.classList.add('pulse-gold-highlight');
            setTimeout(() => targetRow.classList.remove('pulse-gold-highlight'), 2200);
            const drawer = document.getElementById('drawer-' + item.id);
            if (drawer) drawer.classList.remove('hidden');
            const reciteBtn = targetRow.querySelector('.table-recite-btn');
            if (reciteBtn) reciteBtn.click();
          }
        } else {
          const targetCard = document.querySelector('.verse-article[data-id="' + item.id + '"]');
          if (targetCard) {
            targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
            targetCard.classList.add('pulse-gold-highlight');
            setTimeout(() => targetCard.classList.remove('pulse-gold-highlight'), 2200);
            const reciteBtn = targetCard.querySelector('.play-card-btn');
            if (reciteBtn) reciteBtn.click();
          }
        }
      }
      randomAyahBtn?.addEventListener('click', discoverRandomAyah);

      // 10. Search & Thematic Category Filtering
      const corpusSearchInput = document.getElementById('corpusSearchInput');
      const verseCountBadge = document.getElementById('verseCountBadge');
      const emptyFilterState = document.getElementById('emptyFilterState');
      const resetSearchBtn = document.getElementById('resetSearchBtn');
      const categoryTabBtns = document.querySelectorAll('.category-tab-btn');
      let activeCategory = 'all';

      // innerText forces a layout for every card on every keystroke. The verse
      // text is static, so cache a lowercase textContent snapshot instead.
      const filterTextCache = new WeakMap();
      const getFilterText = (element) => {
        let text = filterTextCache.get(element);
        if (text === undefined) {
          text = (element.textContent || '').toLowerCase();
          filterTextCache.set(element, text);
        }
        return text;
      };

      function applyFilter() {
        if ((currentView === 'cards' && !cardsRendered) || (currentView === 'table' && !tableRendered)) return;

        const query = (corpusSearchInput?.value || '').trim().toLowerCase();
        let visibleCount = 0;

        const articles = currentView === 'cards'
          ? dynamicVersesFeedEl.querySelectorAll('.verse-article')
          : [];
        const rows = currentView === 'table'
          ? canonicalVersesTableWrapEl.querySelectorAll('.canonical-table-row')
          : [];
        const top10Refs = ['2:255', '112:1-4', '1:1-7', '2:285-286', '2:102', '24:35', '36:82', '113:1-5', '114:1-6', '7:117-122'];

        function itemMatches(text, cat, surahStr, refStr) {
          const isBonus = cat.includes('bonus');

          if (selectedSurah !== 'all' && String(surahStr) !== String(selectedSurah)) {
            return false;
          }

          let matchesCat = false;
          if (activeCategory === 'all') {
            matchesCat = !isBonus || Boolean(query);
          } else if (activeCategory === 'top10') {
            if (top10Refs.includes(refStr) || (surahStr === '112') || (surahStr === '113') || (surahStr === '114') || (surahStr === '2' && refStr === '2:255')) {
              matchesCat = true;
            }
          } else if (activeCategory === 'ruqyah') {
            matchesCat = cat.includes('ruqyah') || cat.includes('healing') || cat.includes('protection');
          } else if (activeCategory === 'anti-sorcery') {
            matchesCat = cat.includes('anti-sorcery') || cat.includes('magic') || cat.includes('sorcery');
          } else if (activeCategory === 'tawheed') {
            matchesCat = cat.includes('tawheed') || cat.includes('oneness');
          } else if (activeCategory === 'ism-e-azam') {
            matchesCat = cat.includes('ism-e-azam') || cat.includes('prophetic');
          } else if (activeCategory === 'evil-eye') {
            matchesCat = cat.includes('evil eye') || cat.includes('envy');
          } else if (activeCategory === 'jinn') {
            matchesCat = cat.includes('jinn') || cat.includes('unseen');
          } else if (activeCategory === 'signs') {
            matchesCat = cat.includes('signs') || cat.includes('creation') || cat.includes('teleology');
          } else if (activeCategory === 'exegesis') {
            matchesCat = cat.includes('exegesis') || cat.includes('general');
          }

          const matchesQuery = !query || text.includes(query);
          return matchesCat && matchesQuery;
        }

        articles.forEach(card => {
          const cardText = getFilterText(card);
          const cardCat = (card.getAttribute('data-category') || '').toLowerCase();
          const surah = card.getAttribute('data-surah');
          const ref = (card.getAttribute('data-ayah') || '').trim();

          const matches = itemMatches(cardText, cardCat, surah, ref);
          card.style.display = matches ? 'block' : 'none';
          if (matches) visibleCount++;
        });

        rows.forEach(row => {
          const rowText = getFilterText(row);
          const rowCat = (row.getAttribute('data-category') || '').toLowerCase();
          const surah = row.getAttribute('data-surah');
          const ref = (row.getAttribute('data-ayah') || '').trim();
          const rowId = row.getAttribute('data-id');
          const drawer = document.getElementById('drawer-' + rowId);

          const matches = itemMatches(rowText, rowCat, surah, ref);
          row.style.display = matches ? '' : 'none';
          if (matches) visibleCount++;
          if (!matches && drawer) {
            drawer.classList.add('hidden');
          }
        });

        if (verseCountBadge) verseCountBadge.textContent = visibleCount + ' shown';
        if (emptyFilterState) emptyFilterState.classList.toggle('hidden', visibleCount > 0);
      }

      let filterInputTimer = null;
      corpusSearchInput?.addEventListener('input', () => {
        clearTimeout(filterInputTimer);
        filterInputTimer = setTimeout(applyFilter, 120);
      });

      categoryTabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
          categoryTabBtns.forEach(b => {
            b.classList.remove('active', 'bg-primary', 'text-on-primary', 'shadow-xs');
            b.classList.add('bg-surface', 'text-on-surface-variant', 'border', 'border-outline-variant/40');
          });
          btn.classList.add('active', 'bg-primary', 'text-on-primary', 'shadow-xs');
          btn.classList.remove('bg-surface', 'text-on-surface-variant', 'border', 'border-outline-variant/40');
          activeCategory = btn.getAttribute('data-category') || 'all';
          applyFilter();
        });
      });

      resetSearchBtn?.addEventListener('click', () => {
        if (corpusSearchInput) corpusSearchInput.value = '';
        selectedSurah = 'all';
        if (surahSelect) surahSelect.value = 'all';
        activeCategory = 'all';
        categoryTabBtns.forEach((b, idx) => {
          if (idx === 0) {
            b.classList.add('active', 'bg-primary', 'text-on-primary', 'shadow-xs');
            b.classList.remove('bg-surface', 'text-on-surface-variant');
          } else {
            b.classList.remove('active', 'bg-primary', 'text-on-primary', 'shadow-xs');
            b.classList.add('bg-surface', 'text-on-surface-variant');
          }
        });
        applyFilter();
      });

      // 11. Top 10 Table Jump Handlers
      document.querySelectorAll('.top10-jump-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const surah = btn.getAttribute('data-surah');
          const ayah = btn.getAttribute('data-ayah');
          const ref = btn.getAttribute('data-ref');

          activeCategory = 'all';
          selectedSurah = 'all';
          if (surahSelect) surahSelect.value = 'all';
          if (corpusSearchInput) corpusSearchInput.value = '';
          categoryTabBtns.forEach((b, idx) => {
            b.classList.toggle('active', idx === 0);
            b.classList.toggle('bg-primary', idx === 0);
            b.classList.toggle('text-on-primary', idx === 0);
            b.classList.toggle('bg-surface', idx !== 0);
            b.classList.toggle('text-on-surface-variant', idx !== 0);
          });
          applyFilter();

          if (currentView === 'table') {
            const targetRow = document.querySelector('.canonical-table-row[data-ayah="' + ref + '"]') || document.querySelector('.canonical-table-row[data-surah="' + surah + '"]');
            if (targetRow) {
              targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
              targetRow.classList.add('is-playing-row');
              const drawer = document.getElementById('drawer-' + targetRow.getAttribute('data-id'));
              if (drawer) drawer.classList.remove('hidden');
              const reciteBtn = targetRow.querySelector('.table-recite-btn');
              if (reciteBtn) reciteBtn.click();
            }
          } else {
            const targetCard = document.querySelector('.verse-article[data-ayah="' + ref + '"]') || document.querySelector('.verse-article[data-surah="' + surah + '"]');
            if (targetCard) {
              targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
              targetCard.classList.add('is-playing-card');
              const playBtn = targetCard.querySelector('.play-card-btn');
              if (playBtn) playBtn.click();
            }
          }
        });
      });

      // Button: Jump to Top 10 Section
      const jumpToTop10Btn = document.getElementById('jumpToTop10Btn');
      jumpToTop10Btn?.addEventListener('click', () => {
        const sec = document.getElementById('top10Section');
        if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });

      // 12. PDF Viewer Modal Logic
      const pdfViewerModal = document.getElementById('pdfViewerModal');
      const openPdfViewerBtn = document.getElementById('openPdfViewerBtn');
      const closePdfModalBtn = document.getElementById('closePdfModalBtn');
      let pdfModalOpen = false;
      let pdfPreviousBodyOverflow = '';

      function togglePdfModal(open) {
        if (!pdfViewerModal) return;
        if (open && !pdfModalOpen) {
          pdfPreviousBodyOverflow = document.body.style.overflow;
        }
        pdfViewerModal.classList.toggle('hidden', !open);
        pdfViewerModal.hidden = !open;
        pdfViewerModal.setAttribute('aria-hidden', String(!open));
        if (open) {
          pdfModalOpen = true;
          document.body.style.overflow = 'hidden';
        } else if (pdfModalOpen) {
          // Only release the lock this modal took, so closing it cannot
          // unlock the page while the Command Palette is still open.
          pdfModalOpen = false;
          document.body.style.overflow = pdfPreviousBodyOverflow || '';
        }
      }

      openPdfViewerBtn?.addEventListener('click', () => {
        togglePdfModal(true);
        const pdfIframe = document.getElementById('pdfIframe');
        if (pdfIframe) window.loadRuqyahMedia(pdfIframe);
      });
      closePdfModalBtn?.addEventListener('click', () => togglePdfModal(false));
      pdfViewerModal?.addEventListener('click', (e) => {
        if (e.target === pdfViewerModal) togglePdfModal(false);
      });

      // 13. Export JSON Action
      const exportJsonBtn = document.getElementById('exportJsonBtn');
      exportJsonBtn?.addEventListener('click', () => {
        if (typeof MASTER_VERSES_DATA !== 'undefined') {
          const exportPayload = {
            metadata: typeof MASTER_COMPILATION_META !== 'undefined' ? MASTER_COMPILATION_META : {
              title: "Master Compilation of Quranic Verses",
              extractedFrom: "62 Books",
              verseCount: 108,
              surahsRepresented: 44
            },
            verses: MASTER_VERSES_DATA,
            topCrossReferencedAdditional: typeof TOP_CROSS_REFERENCED_ADDITIONAL !== 'undefined' ? TOP_CROSS_REFERENCED_ADDITIONAL : []
          };
          const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(exportPayload, null, 2));
          const dlAnchor = document.createElement('a');
          dlAnchor.setAttribute('href', dataStr);
          dlAnchor.setAttribute('download', 'ruqyah-108-master-verses-compilation.json');
          dlAnchor.click();
        } else {
          alert('Downloading 108 Master Verses official JSON package.');
        }
      });

      // 14. Modal & Keyboard Shortcuts Handlers
      const closeShortcutsBtn = document.getElementById('closeShortcutsBtn');
      const shortcutsModal = document.getElementById('shortcutsModal');
      const searchModal = document.getElementById('searchModal');

      // Keep the three modal-visibility mechanisms in sync with the shared
      // conventions in js/script.js: the .hidden class/attribute, the .active
      // class, and aria-hidden/inert. The shared handler owns open/close via
      // the '?' and Escape hotkeys; these helpers must not desync it.
      function setShortcutsModalVisible(show) {
        if (!shortcutsModal) return;
        shortcutsModal.classList.toggle('hidden', !show);
        shortcutsModal.classList.toggle('active', show);
        shortcutsModal.hidden = !show;
        shortcutsModal.setAttribute('aria-hidden', String(!show));
        if (show) shortcutsModal.removeAttribute('inert');
        else shortcutsModal.setAttribute('inert', '');
      }

      function hideAllModals() {
        togglePdfModal(false);
        if (searchModal) {
          searchModal.classList.add('hidden');
          searchModal.classList.remove('active');
          searchModal.hidden = true;
          searchModal.setAttribute('aria-hidden', 'true');
          searchModal.setAttribute('inert', '');
        }
        setShortcutsModalVisible(false);
      }

      closeShortcutsBtn?.addEventListener('click', () => {
        setShortcutsModalVisible(false);
      });

      window.addEventListener('keydown', (e) => {
        const target = e.target;
        const isInteractive = target instanceof Element && target.closest('input, textarea, select, button, a, [role="slider"], [contenteditable="true"]');
        if (isInteractive) {
          if (e.key === 'Escape') {
            hideAllModals();
          }
          return;
        }
        if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;

        if (e.key === 'Escape') {
          hideAllModals();
          return;
        }

        // The shared controller in js/script.js owns the "?" shortcut so it
        // is not toggled twice (opened then immediately closed) on this page.

        if (e.code === 'Space') {
          if (!singleKeyShortcutsEnabled()) return;
          e.preventDefault();
          togglePlayPause();
          return;
        }
      });

      document.getElementById('printMonographBtn')?.addEventListener('click', function () {
        window.print();
      });

      // Initial Render
      populateSurahSelect();
      renderAllVerses();

    })();
