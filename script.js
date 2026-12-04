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


// FLUX D'ACTUALITÉS DE LA VEILLE (Google Alerts)
// 1. On lit l'alerte en direct via rss2json.
// 2. Si ça échoue, on affiche veille.json (copie mise à jour par GitHub Actions, scripts/maj_veille.py).
const GOOGLE_ALERTS_RSS = "https://www.google.com/alerts/feeds/01545327521995142841/13883230391714116842"; // adresse de l'icône RSS orange de l'alerte

function echapper(texte) {
    return String(texte ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function sansBalises(texte) {
    const div = document.createElement('div');
    div.innerHTML = texte || '';
    return (div.textContent || '').replace(/\s+/g, ' ').trim();
}

function vraiLien(lien) {
    // Google Alerts emballe les liens : google.com/url?...&url=VRAI_LIEN
    try {
        const u = new URL(lien);
        return u.searchParams.get('url') || lien;
    } catch (e) {
        return lien;
    }
}

async function articlesDuFichier() {
    const response = await fetch('veille.json', { cache: 'no-cache' });
    if (!response.ok) return { articles: [] };
    const data = await response.json();
    return { articles: Array.isArray(data.articles) ? data.articles : [], miseAJour: data.mis_a_jour };
}

async function articlesEnDirect() {
    const apiUrl = 'https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(GOOGLE_ALERTS_RSS);
    const response = await fetch(apiUrl);
    const data = await response.json();
    if (data.status !== 'ok') throw new Error(data.message || 'flux indisponible');
    return {
        articles: (data.items || []).map(item => ({
            titre: sansBalises(item.title),
            lien: vraiLien(item.link),
            date: item.pubDate ? item.pubDate.replace(' ', 'T') + 'Z' : ''
        })),
        miseAJour: null
    };
}

async function fetchRSS() {
    const rssContainer = document.getElementById('rss-feed-container');
    if (!rssContainer) return;

    // D'abord l'alerte en direct ; si ça échoue, la dernière copie enregistrée dans veille.json
    let resultat = { articles: [] };
    try { resultat = await articlesEnDirect(); } catch (e) { console.error('Google Alerts :', e); }
    if (resultat.articles.length === 0) {
        try { resultat = await articlesDuFichier(); } catch (e) { console.error('veille.json :', e); }
    }

    const articles = resultat.articles.slice(0, 8);
    if (articles.length === 0) {
        rssContainer.innerHTML = "<p style='color: #666;'>Aucune actualité pour le moment. Google Alerts ajoutera les nouveaux articles dès leur parution.</p>";
        return;
    }

    let html = '<div style="display: flex; flex-direction: column; gap: 1rem;">';
    articles.forEach(item => {
        const lien = /^https?:\/\//.test(item.lien || '') ? item.lien : '#';
        const d = item.date ? new Date(item.date) : null;
        const date = d && !isNaN(d) ? d.toLocaleDateString('fr-FR') : '';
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
    if (resultat.miseAJour) {
        html += `<p style="font-size: 0.75rem; color: #999; margin-top: 1rem;">Mis à jour le ${echapper(new Date(resultat.miseAJour).toLocaleDateString('fr-FR'))}</p>`;
    }
    rssContainer.innerHTML = html;
}

fetchRSS();
