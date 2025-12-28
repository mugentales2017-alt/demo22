document.addEventListener('DOMContentLoaded', () => {
    loadScheduleData();
});

async function loadScheduleData() {
    try {
        const response = await fetch('schedule.json');
        if (!response.ok) throw new Error('Failed to load schedule data');
        const data = await response.json();

        // Process each category
        data.forEach(categoryData => {
            if (categoryData.category === 'upcoming') {
                renderScheduleGrid('upcomingGrid', categoryData.items, 'upcoming');
            } else if (categoryData.category === 'weekly') {
                renderScheduleGrid('weeklyGrid', categoryData.items, 'weekly');
            } else if (categoryData.category === 'tv_shows') {
                renderScheduleGrid('tvShowsGrid', categoryData.items, 'tv');
            }
        });

    } catch (error) {
        console.error('Error loading schedule:', error);
        // Show error states in grids
        ['upcomingGrid', 'weeklyGrid', 'tvShowsGrid'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.innerHTML = '<p class="error-msg">Failed to load schedule.</p>';
        });
    }
}

function renderScheduleGrid(gridId, items, type) {
    const grid = document.getElementById(gridId);
    if (!grid) return;

    if (!items || items.length === 0) {
        grid.innerHTML = '<p class="empty-msg">No scheduled items found.</p>';
        return;
    }

    grid.innerHTML = items.map(item => createScheduleCard(item, type)).join('');

    // Start countdowns
    items.forEach(item => {
        if (item.releaseDate) {
            startCountdown(item.id, item.releaseDate);
        }
    });
}

function createScheduleCard(item, type) {
    // Determine tags
    let tagsHTML = '';
    if (type === 'upcoming') tagsHTML += `<span class="tag upcoming">UPCOMING</span>`;
    if (type === 'weekly' || type === 'tv') tagsHTML += `<span class="tag live">WEEKLY</span>`;
    tagsHTML += `<span class="tag platform">${item.platform}</span>`;

    // Date formatting
    const dateObj = new Date(item.releaseDate);
    const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'short' });
    const monthDay = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const timeStr = dateObj.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    // Buttons for episodes (for Weekly/TV)
    let buttonsHTML = '';
    if ((type === 'weekly' || type === 'tv') && item.totalEpisodes) {
        const startingEp = item.startingEpisode || 1;
        const currentEp = item.currentEpisode || startingEp;
        const totalEps = item.totalEpisodes;
        const releaseDate = new Date(item.releaseDate);
        const now = new Date();
        const episodesPerWeek = item.episodesPerWeek || 1;
        
        // Check if today is release day
        const isToday = releaseDate.toDateString() === now.toDateString();
        
        // Calculate next episode number
        const nextEpisode = currentEp + 1;
        
        // Calculate episode range to display (24 boxes max)
        const maxBoxes = 24;
        const totalEpisodeCount = totalEps - startingEp + 1;
        
        let episodesToShow = [];
        
        if (totalEpisodeCount <= maxBoxes) {
            // Show all episodes
            for (let i = startingEp; i <= totalEps; i++) {
                episodesToShow.push(i);
            }
        } else {
            // Smart display: Show recent episodes around current episode
            // Show dots at start and end if needed
            const currentIndex = currentEp - startingEp;
            const remainingBoxes = maxBoxes - 2; // Reserve 2 for dots
            
            // Calculate range around current episode
            let rangeStart = Math.max(startingEp, currentEp - Math.floor(remainingBoxes / 2));
            let rangeEnd = Math.min(totalEps, rangeStart + remainingBoxes - 1);
            
            // Adjust if we're near the end
            if (rangeEnd === totalEps) {
                rangeStart = Math.max(startingEp, totalEps - remainingBoxes + 1);
            }
            
            // Add starting dot if needed
            if (rangeStart > startingEp) {
                episodesToShow.push('start-dots');
            }
            
            // Add episode range
            for (let i = rangeStart; i <= rangeEnd; i++) {
                episodesToShow.push(i);
            }
            
            // Add ending dot if needed
            if (rangeEnd < totalEps) {
                episodesToShow.push('end-dots');
            }
        }
        
        buttonsHTML = `<div class="episode-buttons">`;
        
        episodesToShow.forEach(ep => {
            if (ep === 'start-dots' || ep === 'end-dots') {
                buttonsHTML += `<button class="ep-btn dots">...</button>`;
            } else {
                let episodeClass = '';
                
                if (ep < currentEp) {
                    episodeClass = 'watched';
                } else if (ep === currentEp && isToday) {
                    episodeClass = 'airing-now';
                } else if (ep === nextEpisode) {
                    episodeClass = 'next-episode';
                } else if (ep > nextEpisode) {
                    episodeClass = 'future';
                }
                
                buttonsHTML += `<button class="ep-btn ${episodeClass}">${ep}</button>`;
            }
        });
        
        buttonsHTML += `</div>`;
        
        // Add episode count info
        buttonsHTML += `<div class="episode-info">Episodes: ${startingEp} - ${totalEps} (Total: ${totalEpisodeCount})</div>`;
    }

    return `
        <article class="schedule-card" id="card-${item.id}" onclick="window.location.href='${item.link || '#'}'" style="cursor: pointer;">
            <div class="schedule-poster">
                <img src="${item.image}" alt="${item.title}" loading="lazy">
            </div>
            <div class="schedule-content">
                <div class="schedule-header-group">
                    <div class="schedule-tags">${tagsHTML}</div>
                    <h3 class="schedule-title">${item.title}</h3>
                    <div class="schedule-meta">
                        <span class="meta-item"><i class="fas fa-language"></i> ${item.language}</span>
                        <span class="meta-item"><i class="fas fa-film"></i> ${item.format}</span>
                        <span class="meta-item"><i class="far fa-calendar"></i> ${dayName}, ${monthDay}</span>
                        <span class="meta-item"><i class="far fa-clock"></i> ${timeStr}</span>
                    </div>
                </div>
                
                <div class="schedule-footer-group">
                    <div class="countdown-timer" id="timer-${item.id}">
                        Loading...
                    </div>
                    ${buttonsHTML}
                </div>
            </div>
        </article>
    `;
}

function startCountdown(id, targetDateStr) {
    const timerEl = document.getElementById(`timer-${id}`);
    if (!timerEl) return;

    const targetDate = new Date(targetDateStr).getTime();

    const updateTimer = () => {
        const now = new Date().getTime();
        const distance = targetDate - now;

        if (distance < 0) {
            timerEl.innerHTML = "Released / Aired";
            timerEl.style.background = "var(--success-color)";
            timerEl.style.color = "#fff";
            // clearInterval(interval); // Optional: stop if you want static text 
            // Or keep it 'Aired'
            return;
        }

        const days = Math.floor(distance / (1000 * 60 * 60 * 24));
        const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((distance % (1000 * 60)) / 1000);

        timerEl.innerHTML = `${days}d ${hours}h ${minutes}m ${seconds}s`;
    };

    updateTimer(); // Run once immediately
    setInterval(updateTimer, 1000);
}
