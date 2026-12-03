document.addEventListener('DOMContentLoaded', function () {

    // Dropdown Navigation Logic
    const cvMenu = document.getElementById('cvMenu');
    if (cvMenu) {
        cvMenu.addEventListener('change', function () {
            const targetId = this.value;
            if (targetId) {
                if (targetId.startsWith('#')) {
                    // Internal Anchor
                    const targetElement = document.querySelector(targetId);
                    if (targetElement) {
                        targetElement.scrollIntoView({
                            behavior: 'smooth'
                        });
                    }
                } else {
                    // External Page
                    window.location.href = targetId;
                }
            }
        });
    }

    // INTERSECTION OBSERVER FOR ANIMATIONS & NAV
    const sections = document.querySelectorAll('.page-section');
    const navLinks = document.querySelectorAll('.nav-link');
    const animatedElements = document.querySelectorAll('.section-title, .bubble-card, .hero-content');

    const observerOption = {
        threshold: 0.15,
        rootMargin: "0px 0px -50px 0px"
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            // Animation Trigger
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');

                // If it's a section, update Nav
                if (entry.target.classList.contains('page-section')) {
                    const id = entry.target.getAttribute('id');
                    navLinks.forEach(link => {
                        link.classList.remove('active');
                        if (link.getAttribute('href') === '#' + id) {
                            link.classList.add('active');
                        }
                    });
                    if (cvMenu && document.activeElement !== cvMenu) {
                        // Only update dropdown if user isn't currently interacting with it
                        cvMenu.value = '#' + id;
                    }
                }
            }
        });
    }, observerOption);

    // Observe Sections
    sections.forEach(section => {
        observer.observe(section);
    });

    // Observe Animated Elements (Cards, Titles)
    animatedElements.forEach(el => {
        observer.observe(el);
    });
});


// FLUX D'ACTUALITÉS DE LA VEILLE
// Les articles sont dans veille.json, mis à jour chaque jour par GitHub Actions
// (scripts/maj_veille.py). Le fichier est sur le même site : pas de souci de CORS.
function echapper(texte) {
    return String(texte ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function fetchRSS() {
    const rssContainer = document.getElementById('rss-feed-container');
    if (!rssContainer) return;

    try {
        const response = await fetch('veille.json', { cache: 'no-cache' });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const data = await response.json();
        const articles = Array.isArray(data.articles) ? data.articles : [];

        if (articles.length === 0) {
            rssContainer.innerHTML = "<p style='color: #666;'>Aucune actualité pour le moment. La liste se met à jour automatiquement chaque jour.</p>";
            return;
        }

        let html = '<div style="display: flex; flex-direction: column; gap: 1rem;">';
        articles.forEach(item => {
            const lien = /^https?:\/\//.test(item.lien || '') ? item.lien : '#';
            const date = item.date ? new Date(item.date).toLocaleDateString('fr-FR') : '';
            const infos = [item.source, date].filter(Boolean).map(echapper).join(' · ');
            html += `
                <div style="background: #fff; border: 1px solid #ddd; padding: 1rem; border-radius: 6px; border-left: 4px solid var(--primary-color);">
                    <h5 style="margin: 0 0 0.5rem 0; color: #333;">${echapper(item.titre)}</h5>
                    ${infos ? `<p style="font-size: 0.8rem; color: #888; margin-bottom: 0.5rem;">${infos}</p>` : ''}
                    <a href="${echapper(lien)}" target="_blank" rel="noopener" style="font-size: 0.8rem; color: var(--primary-color); font-weight: bold; text-decoration: none;">Lire l'article →</a>
                </div>
            `;
        });
        html += '</div>';
        if (data.mis_a_jour) {
            html += `<p style="font-size: 0.75rem; color: #999; margin-top: 1rem;">Mis à jour le ${echapper(new Date(data.mis_a_jour).toLocaleDateString('fr-FR'))}</p>`;
        }
        rssContainer.innerHTML = html;
    } catch (error) {
        rssContainer.innerHTML = "<p style='color: #666;'>Le flux d'actualités n'est pas disponible pour le moment.</p>";
        console.error("Erreur veille :", error);
    }
}

fetchRSS();
