// Service Package Builder System
    const SPB_STORAGE_KEY = 'cf-spb-draft-v1';
    let invoiceCreateInFlight = false;

    async function initializeServicePackageBuilder() {
      const serviceItems = document.querySelectorAll('.service-item');
      const packageDropzone = document.getElementById('packageDropzone');
      const selectedServices = document.getElementById('selectedServices');
      const quoteSummary = document.getElementById('quoteSummary');
      const categoryTabs = document.querySelectorAll('.category-tab');
      const generateInvoiceBtn = document.getElementById('generateInvoice');
      const clearPackageBtn = document.getElementById('clearPackage');
      const quoteEmptyHint = document.getElementById('quoteEmptyHint');
      const catalogSearch = document.getElementById('catalogSearch');
      
      let selectedServicesList = [];
      let currentCategory = 'event-packages';
      let lastAddedServiceId = null;
      let catalogSearchQuery = '';
      
      const dropzoneEmpty = document.getElementById('dropzoneEmpty');
      const dropzoneAddMore = document.getElementById('dropzoneAddMore');
      const packageServiceCount = document.getElementById('packageServiceCount');

      const fallbackServiceData = {
        // Photo + Video Packages & Event Add-ons
        'event-duo-2hr': { name: 'Event Duo', price: 1150, duration: '2 hours, photo + video + recap', icon: 'fas fa-camera-retro', category: 'event-packages' },
        'event-duo-nightlife': { name: 'Nightlife Duo', price: 1950, duration: '3 hours, photo + video + raw clips', icon: 'fas fa-champagne-glasses', category: 'event-packages' },
        'event-duo-5hr': { name: 'Full Event Duo', price: 2550, duration: '5 hours, photo + video + recap', icon: 'fas fa-star', category: 'event-packages' },
        'extra-vertical-reel': { name: 'Extra Vertical Reel', price: 200, duration: '30 to 60 seconds', icon: 'fas fa-mobile-screen', category: 'event-packages' },
        'second-shooter': { name: 'Second Shooter', price: 150, hourly: true, hourlyRate: 150, maxHours: 12, duration: 'Per hour', icon: 'fas fa-user-plus', category: 'event-packages' },
        'rush-delivery': { name: '48 Hour Delivery', price: 250, duration: 'Edited files in 48 hours', icon: 'fas fa-bolt', category: 'event-packages' },
        'holiday-date': { name: 'Holiday Date', price: 300, duration: 'Added to any event booking', icon: 'fas fa-calendar-day', category: 'event-packages' },

        // Website Development Packages
        'starter-site': { name: 'Starter Site', price: 750, duration: '1-page scroll layout', icon: 'fas fa-laptop-code', category: 'website' },
        'business-pro-site': { name: 'Business Pro Site', price: 1800, duration: '3–5 fully designed pages', icon: 'fas fa-globe', category: 'website' },
        'brand-builder-site': { name: 'Brand Builder Site', price: 3500, duration: '6–10 page branded website', icon: 'fas fa-rocket', category: 'website' },
        'white-label-launch': { name: 'White-Label Launch System', price: 2500, setupFee: 2500, monthlyFee: 199, duration: 'Agency partner · setup + monthly', icon: 'fas fa-users-gear', category: 'website', subcategory: 'white-label', billing: { type: 'subscription', interval: 'month', model: 'setup_then_monthly', envPriceKey: 'STRIPE_PRICE_WHITE_LABEL_LAUNCH' } },
        'white-label-growth': { name: 'White-Label Growth System', price: 4500, setupFee: 4500, monthlyFee: 349, duration: 'Agency partner · setup + monthly', icon: 'fas fa-chart-line', category: 'website', subcategory: 'white-label', featured: true, billing: { type: 'subscription', interval: 'month', model: 'setup_then_monthly', envPriceKey: 'STRIPE_PRICE_WHITE_LABEL_GROWTH' } },
        'white-label-domination': { name: 'White-Label Domination System', price: 8500, setupFee: 8500, monthlyFee: 699, duration: 'Agency partner · setup + monthly', icon: 'fas fa-crown', category: 'website', subcategory: 'white-label', billing: { type: 'subscription', interval: 'month', model: 'setup_then_monthly', envPriceKey: 'STRIPE_PRICE_WHITE_LABEL_DOMINATION' } },

        // Photography Packages
        'flash-start': { name: 'Flash Start', price: 350, duration: '1 hour coverage', icon: 'fas fa-camera', category: 'photography' },
        'prime-exposure': { name: 'Prime Exposure', price: 600, duration: '2 hours coverage', icon: 'fas fa-camera-retro', category: 'photography' },
        'legacy-capture': { name: 'Legacy Capture', price: 900, duration: '3 hours coverage', icon: 'fas fa-award', category: 'photography' },

        'photo-half-day': { name: 'Half Day Coverage', price: 1400, duration: '5 hours coverage', icon: 'fas fa-images', category: 'photography' },

        // Videography, Hourly & Add-ons
        'hourly-video': { name: 'General Hourly Rate', price: 250, hourly: true, hourlyRate: 250, maxHours: 16, duration: 'Per hour', icon: 'fas fa-clock', category: 'videography' },
        'raw-files': { name: 'Raw Files (Additional)', price: 300, duration: 'Full project files', icon: 'fas fa-file-video', category: 'videography' },

        // Events
        'event-video-2hr': { name: '2 Hours + 60 Sec. Recap', price: 650, duration: '2 hours', icon: 'fas fa-video', category: 'videography' },
        'event-video-3hr': { name: '3 Hours + 60 Sec. Recap', price: 900, duration: '3 hours', icon: 'fas fa-film', category: 'videography' },
        'event-video-5hr': { name: '5 Hours + 60–90 Sec. Recap', price: 1400, duration: '5 hours', icon: 'fas fa-camera', category: 'videography' },
        'event-video-8hr-no-edit': { name: '8 Hours, No Edits', price: 2000, duration: '8 hours', icon: 'fas fa-video-camera', category: 'videography' },
        'event-video-8hr-recap': { name: '8 Hours + 60 Sec. Recap', price: 2200, duration: '8 hours', icon: 'fas fa-film', category: 'videography' },

        // Live Production
        'live-production-3hr': { name: '3 Hours + Production Edit', price: 2500, duration: 'Up to 3 cameras', icon: 'fas fa-broadcast-tower', category: 'videography' },
        'live-production-5hr': { name: '5 Hours + Production Edit', price: 3500, duration: 'Up to 3 cameras', icon: 'fas fa-satellite-dish', category: 'videography' },
        'live-production-8hr': { name: '8 Hours + Production Edit', price: 4500, duration: 'Up to 3 cameras', icon: 'fas fa-tower-broadcast', category: 'videography' },

        // Podcast
        'podcast-1hr': { name: '1 Hour Podcast + Edits (2 Cams)', price: 750, duration: '1 hour', icon: 'fas fa-podcast', category: 'videography' },
        'podcast-2hr': { name: '2 Hour Podcast + Edits (2 Cams)', price: 1100, duration: '2 hours', icon: 'fas fa-microphone', category: 'videography' },
        'podcast-3hr': { name: '3 Hour Podcast + Edits (2 Cams)', price: 1450, duration: '3 hours', icon: 'fas fa-headphones', category: 'videography' },
        'podcast-shoot-only': { name: 'Podcast Shoot Only', price: 250, hourly: true, hourlyRate: 250, maxHours: 12, duration: 'Per hour', icon: 'fas fa-camera-retro', category: 'videography' },
        'podcast-extra-camera': { name: 'Podcast Extra Camera', price: 100, hourly: true, hourlyRate: 100, maxHours: 12, duration: 'Per hour', icon: 'fas fa-video', category: 'videography' },

        // Commercials
        'commercial-basic': { name: 'Basic Shoot (No Direction)', price: 750, duration: 'Single camera, 3 hrs', icon: 'fas fa-ad', category: 'videography' },
        'commercial-edit': { name: 'Shoot + Edit (No Direction)', price: 1500, duration: '3–5 hrs + edit', icon: 'fas fa-cut', category: 'videography' },
        'commercial-directed': { name: 'Directed Shoot', price: 2500, duration: 'Pre-production + 4–6 hrs + edit', icon: 'fas fa-bullhorn', category: 'videography' },
        'commercial-full': { name: 'Full Commercial Package', price: 5500, duration: 'Full creative direction + crew', icon: 'fas fa-crown', category: 'videography' },

        // Monthly Content Packages
        'fast-frame-monthly': { name: 'Fast Frame (1 Month)', price: 2500, duration: '4 videos OR 3 podcasts', icon: 'fas fa-bolt', category: 'retainer', billing: { type: 'subscription', interval: 'month', commitmentMonths: 1, envPriceKey: 'STRIPE_PRICE_FAST_FRAME' } },
        'cinematic-spotlight': { name: 'Cinematic Spotlight (2 Months)', price: 4800, duration: '6 videos OR 5 podcasts', icon: 'fas fa-star', category: 'retainer', billing: { type: 'subscription', interval: 'month', commitmentMonths: 2, envPriceKey: 'STRIPE_PRICE_CINEMATIC_SPOTLIGHT' } },
        'masterpiece-collection': { name: 'Masterpiece Collection (3 Months)', price: 7000, duration: '9 videos OR 7 podcasts', icon: 'fas fa-trophy', category: 'retainer', billing: { type: 'subscription', interval: 'month', commitmentMonths: 3, envPriceKey: 'STRIPE_PRICE_MASTERPIECE' } },

        // Brand Building Packages
        'ignite-brand': { name: 'Ignite', price: 1200, duration: 'Logo + landing page + strategy', icon: 'fas fa-fire', category: 'branding' },
        'collaborate-brand': { name: 'Collaborate', price: 2400, duration: 'Multi-page site + social setup', icon: 'fas fa-handshake', category: 'branding' },
        'transform-brand': { name: 'Transform', price: 4500, duration: 'E-commerce + automation', icon: 'fas fa-rocket', category: 'branding' },
        'character-cameo': { name: 'Cameo Character', price: 4500, duration: '3D character + 12 pictures + rule book', icon: 'fas fa-star', category: 'characters' },
        'character-costar': { name: 'Co-star Character', price: 9500, duration: 'Cameo + live on your website and emails', icon: 'fas fa-wand-magic-sparkles', category: 'characters' },
        'character-lead': { name: 'Lead Character', price: 18500, duration: 'Co-star + full brand + new website + short films', icon: 'fas fa-crown', category: 'characters' },
        'character-showrunner': { name: 'Showrunner Character', price: 28500, duration: 'Lead + plugged into 3 of your tools + 3 months of care', icon: 'fas fa-plug', category: 'characters' },
        'character-outfit': { name: 'Extra Character Outfit', price: 400, duration: 'One new outfit', icon: 'fas fa-shirt', category: 'characters' },
        'character-moves': { name: 'More Character Moves', price: 600, duration: 'Four new poses or tricks', icon: 'fas fa-person-running', category: 'characters' },
        'character-film': { name: 'Extra Character Film', price: 1500, duration: 'One short film', icon: 'fas fa-clapperboard', category: 'characters' },
        'character-connect': { name: 'One More Connected Tool', price: 2500, duration: 'Your character plugged into one more tool', icon: 'fas fa-plug', category: 'characters' },

        // On-Site Printing, 4×6
        'quick-print-4x6': { name: 'Quick Print Booth (4×6)', price: 500, duration: 'Up to 100 prints', icon: 'fas fa-print', category: 'printing' },
        'signature-snap-4x6': { name: 'Signature Snap Station (4×6)', price: 800, duration: 'Up to 200 prints', icon: 'fas fa-images', category: 'printing' },
        'legacy-lab-4x6': { name: 'Legacy Lab Experience (4×6)', price: 1100, duration: 'Up to 350 prints', icon: 'fas fa-trophy', category: 'printing' },

        // On-Site Printing, 5×7
        'quick-print-5x7': { name: 'Quick Print Booth (5×7)', price: 750, duration: 'Up to 75 prints', icon: 'fas fa-print', category: 'printing' },
        'signature-snap-5x7': { name: 'Signature Snap Station (5×7)', price: 1050, duration: 'Up to 175 prints', icon: 'fas fa-images', category: 'printing' },
        'legacy-lab-5x7': { name: 'Legacy Lab Experience (5×7)', price: 1400, duration: 'Up to 275 prints', icon: 'fas fa-trophy', category: 'printing' },

        // Print Add-ons (starting prices)
        'print-photo-sleeves': { name: 'Branded Photo Sleeves', price: 25, duration: 'From $25–$100', icon: 'fas fa-envelope', category: 'printing' },
        'print-backdrop-upgrade': { name: 'Premium Backdrop Upgrade', price: 50, duration: 'From $50–$150', icon: 'fas fa-image', category: 'printing' },
        'print-extra-media-roll': { name: 'Extra Media Roll', price: 175, duration: 'Adds 100+ prints', icon: 'fas fa-scroll', category: 'printing' },
        'print-extra-hour': { name: 'Additional Hour of Printing', price: 150, duration: 'From $150–$200', icon: 'fas fa-clock', category: 'printing' },
        'print-extra-staff': { name: 'Extra Staff Member', price: 100, duration: 'From $100/hr', icon: 'fas fa-user-plus', category: 'printing' },
        'print-rush-setup': { name: 'Rush Setup / Breakdown', price: 50, duration: 'From $50–$100', icon: 'fas fa-truck-fast', category: 'printing' }
      };

      let serviceData = { ...fallbackServiceData };
      try {
        const catalogRes = await fetch('/data/services-catalog.json', { cache: 'no-store' });
        if (catalogRes.ok) {
          const catalogJson = await catalogRes.json();
          if (catalogJson && typeof catalogJson === 'object' && Object.keys(catalogJson).length > 0) {
            serviceData = catalogJson;
          }
        }
      } catch (_) {
        /* use fallback catalog */
      }

      function savePackageDraft() {
        try {
          localStorage.setItem(SPB_STORAGE_KEY, JSON.stringify({
            services: selectedServicesList,
            savedAt: Date.now(),
          }));
        } catch (_) { /* storage unavailable */ }
      }

      function restorePackageDraft() {
        try {
          const raw = localStorage.getItem(SPB_STORAGE_KEY);
          if (!raw) return;
          const parsed = JSON.parse(raw);
          if (!Array.isArray(parsed?.services) || parsed.services.length === 0) return;
          const maxAge = 7 * 24 * 60 * 60 * 1000;
          if (Date.now() - (parsed.savedAt || 0) > maxAge) {
            localStorage.removeItem(SPB_STORAGE_KEY);
            return;
          }
          // Saved carts always reload at current catalog prices, or checkout would reject them
          selectedServicesList = parsed.services
            .filter((s) => s?.id && serviceData[s.id])
            .map((s) => {
              const current = serviceData[s.id];
              return { ...s, name: current.name, price: current.hourly ? current.hourlyRate : current.price };
            });
          if (selectedServicesList.length > 0) {
            updatePackageDisplay();
            updateQuoteSummary();
          }
        } catch (_) { /* ignore corrupt draft */ }
      }

      function parseServiceFeatures(rawText) {
        if (!rawText) return [];
        const normalized = rawText.replace(/\s+/g, ' ').trim();
        const parts = normalized
          .split(/,\s+(?=[A-Za-z0-9(])/)
          .map((part) => part.trim())
          .filter(Boolean);
        if (parts.length <= 1) {
          return parts.slice(0, 1);
        }
        return parts.slice(0, 4);
      }

      const DEFAULT_MAX_HOURLY = 16;
      const MAX_QTY = 10;
      let undoSnapshot = null;

      function syncHoursSelect(serviceId, hours) {
        const item = document.querySelector(`.service-item[data-service="${serviceId}"]`);
        const select = item?.querySelector('.service-hours-select');
        if (select) select.value = String(hours);
        if (item) updateHourlyCardPriceDisplay(item, serviceId);
      }

      function setServiceQuantity(serviceId, qty, options = {}) {
        const line = selectedServicesList.find((s) => s.id === serviceId);
        const def = serviceData[serviceId];
        if (!line || !def) return;
        if (isSubscriptionCatalogService(serviceId)) return;
        const max = line.isHourly ? (def.maxHours || DEFAULT_MAX_HOURLY) : MAX_QTY;
        const next = Math.round(Number(qty));
        if (next < 1) {
          removeServiceFromPackage(serviceId);
          return;
        }
        line.quantity = Math.min(next, max);
        if (line.isHourly) {
          line.duration = formatHourlyDuration(line.quantity, line.price);
          syncHoursSelect(serviceId, line.quantity);
        }
        lastAddedServiceId = null;
        updatePackageDisplay();
        updateQuoteSummary();
        savePackageDraft();
        if (!options.silent && next > max) {
          showNotification(line.isHourly ? `Up to ${max} hours can be booked online. Contact us for longer days.` : `Up to ${max} per package. Contact us for larger orders.`, 'info');
        }
      }
      window.setServiceQuantity = setServiceQuantity;

      function isHourlyService(serviceId) {
        return Boolean(serviceData[serviceId]?.hourly);
      }

      function getHoursFromServiceCard(serviceId) {
        const item = document.querySelector(`.service-item[data-service="${serviceId}"]`);
        const select = item?.querySelector('.service-hours-select');
        const max = serviceData[serviceId]?.maxHours || DEFAULT_MAX_HOURLY;
        const hours = parseInt(select?.value, 10) || 1;
        return Math.min(Math.max(1, hours), max);
      }

      function formatHourlyDuration(hours, rate) {
        return `${hours} hour${hours !== 1 ? 's' : ''} @ $${rate}/hr`;
      }

      function updateHourlyCardPriceDisplay(item, serviceId) {
        const data = serviceData[serviceId];
        if (!data?.hourly || !item) return;
        const hours = getHoursFromServiceCard(serviceId);
        const priceEl = item.querySelector('.service-price');
        if (!priceEl) return;
        const total = data.hourlyRate * hours;
        if (hours === 1) {
          priceEl.innerHTML = `<span class="price-amount">$${data.hourlyRate}</span><span class="price-sub">/hr</span>`;
        } else {
          priceEl.innerHTML = `<span class="price-amount">$${total.toLocaleString()}</span><span class="price-sub">${hours} hrs × $${data.hourlyRate}/hr</span>`;
        }
      }

      function buildHoursSelectOptions(maxHours) {
        const max = maxHours || DEFAULT_MAX_HOURLY;
        return Array.from({ length: max }, (_, i) => {
          const h = i + 1;
          return `<option value="${h}">${h} hour${h === 1 ? '' : 's'}</option>`;
        }).join('');
      }

      function parseDropServicePayload(raw) {
        if (!raw) return { serviceId: null, hours: null };
        try {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.id) {
            return { serviceId: parsed.id, hours: parsed.hours };
          }
        } catch (err) {
          /* plain service id */
        }
        return { serviceId: raw, hours: null };
      }

      const CATEGORY_SEARCH_ALIASES = {
        website: ['website', 'websites', 'web', 'site', 'sites', 'landing', 'homepage', 'page', 'pages', 'develop', 'development', 'seo', 'blog', 'ecommerce', 'white label', 'white-label', 'agency', 'reseller', 'partner', 'launch system', 'growth system', 'domination', 'crm', 'funnel', 'saas'],
        'event-packages': ['event', 'events', 'party', 'nightlife', 'club', 'gala', 'wedding', 'photo', 'photographer', 'video', 'videographer', 'photo and video', 'bundle', 'package', 'packages', 'recap', 'reel', 'vertical', 'holiday', 'rush', 'add-on'],
        photography: ['photography', 'photographer', 'photo', 'photos', 'shoot', 'camera', 'gallery', 'coverage', 'portrait', 'wedding', 'event photos', 'digital photos'],
        videography: ['video', 'videography', 'videos', 'film', 'filming', 'filmmaker', 'event', 'events', 'podcast', 'podcasts', 'commercial', 'commercials', 'production', 'recap', 'live', 'edit', 'editing', 'raw files', 'hourly', 'camera', 'broadcast'],
        characters: ['character', 'characters', 'mascot', 'mascots', 'flare', '3d', 'cartoon', 'brand', 'cameo', 'co-star', 'costar', 'lead', 'showrunner', 'connect', 'outfit', 'animation'],
        branding: ['brand', 'branding', 'logo', 'identity', 'strategy', 'social', 'ignite', 'collaborate', 'transform', 'crm'],
        printing: ['print', 'printing', 'booth', 'prints', '4x6', '5x7', 'snap', 'station', 'media roll', 'backdrop', 'sleeves', 'onsite', 'on-site'],
        retainer: ['retainer', 'monthly', 'subscription', 'content', 'package', 'packages', 'fast frame', 'cinematic', 'masterpiece', 'spotlight'],
      };

      const CATEGORY_DISPLAY_NAMES = {
        website: 'websites web development',
        'event-packages': 'photo and video event packages',
        photography: 'photography photos',
        videography: 'video videography film',
        branding: 'branding brand',
        characters: 'characters character mascot',
        printing: 'printing print booth',
        retainer: 'retainer monthly content',
      };

      function normalizeSearchText(value) {
        return String(value ?? '')
          .toLowerCase()
          .normalize('NFKD')
          .replace(/[\u2013\u2014]/g, '-')
          .replace(/[^a-z0-9$×x.@+\s-]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
      }

      function buildServiceSearchBlob(serviceId, data, description, features) {
        const category = data.category || '';
        const aliases = CATEGORY_SEARCH_ALIASES[category] || [];
        return normalizeSearchText([
          serviceId.replace(/-/g, ' '),
          data.name,
          data.duration,
          category,
          CATEGORY_DISPLAY_NAMES[category] || '',
          ...aliases,
          description,
          ...(features || []),
          data.hourly ? 'hourly rate per hour' : '',
          data.price != null ? `$${data.price}` : '',
          data.setupFee != null ? `$${data.setupFee} setup` : '',
          data.monthlyFee != null ? `$${data.monthlyFee} month monthly mo` : '',
          data.subcategory === 'white-label' ? 'white label agency partner reseller' : '',
          data.hourlyRate != null ? `$${data.hourlyRate} hr hour` : '',
        ].join(' '));
      }

      function getSearchTokens(query) {
        const normalized = normalizeSearchText(query);
        if (!normalized) return [];
        return normalized.split(' ').filter(Boolean);
      }

      function tokenMatchesHaystack(token, haystack) {
        if (!token) return true;
        if (haystack.includes(token)) return true;
        if (token.length >= 3) {
          const words = haystack.split(' ');
          if (words.some((word) => word.startsWith(token))) return true;
        }
        return false;
      }

      function applyServiceCardTitle(titleEl, title) {
        const match = String(title || '').match(/^(.+?)\s*(\(\d+\s*Months?\))$/i);
        if (!match) {
          titleEl.textContent = title;
          return;
        }
        titleEl.replaceChildren();
        const main = document.createElement('span');
        main.className = 'service-title-main';
        main.textContent = match[1].trim();
        const duration = document.createElement('span');
        duration.className = 'service-title-duration';
        duration.textContent = match[2];
        titleEl.appendChild(main);
        titleEl.appendChild(duration);
      }

      function formatServiceCatalogCards() {
        document.querySelectorAll('.service-item[data-service]').forEach((item) => {
          if (item.dataset.formatted === 'true') return;

          const key = item.dataset.service;
          const data = serviceData[key];
          if (!data) return;

          const header = item.querySelector('.service-item-header');
          const info = item.querySelector('.service-info');
          if (!header || !info) return;

          const description = info.querySelector('p')?.textContent || '';
          const title = info.querySelector('h4')?.textContent?.trim() || data.name;
          const isWhiteLabel =
            data.subcategory === 'white-label' || item.dataset.subcategory === 'white-label';
          let features = parseServiceFeatures(description);
          const icon = header.querySelector('.service-icon');
          const existingBadge = item.querySelector('.service-item-badge');

          if (isWhiteLabel) {
            item.classList.add('service-item--white-label');
            features = features.filter(
              (feature) => !/setup \+ first month|auto-renews monthly/i.test(feature)
            );
          }

          header.innerHTML = '';

          if (isWhiteLabel) {
            const headerTop = document.createElement('div');
            headerTop.className = 'service-item-header-top';
            if (icon) headerTop.appendChild(icon);
            if (data.featured || item.classList.contains('service-item--featured')) {
              const badge = existingBadge || document.createElement('span');
              if (!existingBadge) {
                badge.className = 'service-item-badge';
                badge.setAttribute('aria-hidden', 'true');
                badge.textContent = 'Most Popular';
              }
              headerTop.appendChild(badge);
            }
            header.appendChild(headerTop);

            const titleEl = document.createElement('h4');
            titleEl.className = 'service-item-title service-item-title--white-label';
            const shortName = title.replace(/^White-Label\s+/i, '').trim();
            titleEl.innerHTML = `<span class="service-title-eyebrow">White-Label</span><span class="service-title-main">${shortName}</span>`;
            header.appendChild(titleEl);
          } else {
            if (existingBadge) existingBadge.remove();
            if (icon) header.appendChild(icon);

            const titleEl = document.createElement('h4');
            titleEl.className = 'service-item-title';
            applyServiceCardTitle(titleEl, title);
            header.appendChild(titleEl);
          }

          let body = item.querySelector('.service-item-body');
          if (!body) {
            body = document.createElement('div');
            body.className = 'service-item-body';
            const price = item.querySelector('.service-price');
            item.insertBefore(body, price);
          }

          body.replaceChildren();

          const tagline = document.createElement('p');
          tagline.className = isWhiteLabel
            ? 'service-tagline service-tagline--white-label'
            : 'service-tagline';
          if (isWhiteLabel) {
            tagline.textContent = data.duration || 'Agency partner · setup + monthly';
          } else {
            tagline.textContent = data.duration;
          }
          body.appendChild(tagline);

          const list = document.createElement('ul');
          list.className = 'service-features';
          features.forEach((feature) => {
            const li = document.createElement('li');
            li.textContent = feature;
            list.appendChild(li);
          });
          body.appendChild(list);

          const priceEl = item.querySelector('.service-price');
          if (priceEl && data.setupFee != null && data.monthlyFee != null) {
            const setupAmount = Number(data.setupFee) || Number(data.price);
            const firstInvoice = Number(data.price) || setupAmount;
            if (isWhiteLabel) {
              priceEl.innerHTML = `<span class="price-amount">$${setupAmount.toLocaleString()}</span><span class="price-sub">setup fee</span><span class="price-monthly">$${Number(data.monthlyFee).toLocaleString()}/mo</span>`;
            } else {
              priceEl.innerHTML = `<span class="price-amount">$${firstInvoice.toLocaleString()}</span><span class="price-sub">first invoice</span><span class="price-sub">$${Number(data.setupFee).toLocaleString()} setup + $${Number(data.monthlyFee).toLocaleString()}/mo</span>`;
            }
          } else if (priceEl && !data.hourly) {
            const amount = Number(data.price);
            if (!Number.isNaN(amount)) {
              priceEl.innerHTML = `<span class="price-amount">$${amount.toLocaleString()}</span>`;
            }
          }

          if (isWhiteLabel) {
            const wlPriceEl = item.querySelector('.service-price');
            if (wlPriceEl) {
              let wlFooter = item.querySelector('.service-item-footer--white-label');
              if (!wlFooter) {
                wlFooter = document.createElement('div');
                wlFooter.className = 'service-item-footer service-item-footer--white-label';
                item.appendChild(wlFooter);
              }
              wlFooter.appendChild(wlPriceEl);
            }
          }

          if (data.hourly) {
            item.classList.add('service-item--hourly');
            const hoursRow = document.createElement('div');
            hoursRow.className = 'service-hours-row';
            const selectId = `hours-select-${key}`;
            hoursRow.innerHTML = `
              <label class="service-hours-label" for="${selectId}">Hours</label>
              <select id="${selectId}" class="service-hours-select" data-service-hours="${key}" aria-label="Number of hours for ${title}">
                ${buildHoursSelectOptions(data.maxHours)}
              </select>
            `;
            const priceEl = item.querySelector('.service-price');
            let footer = item.querySelector('.service-item-footer');
            if (!footer) {
              footer = document.createElement('div');
              footer.className = 'service-item-footer';
              item.appendChild(footer);
            }
            footer.appendChild(hoursRow);
            if (priceEl) footer.appendChild(priceEl);
            updateHourlyCardPriceDisplay(item, key);
          }

          info.remove();
          item.setAttribute('role', 'button');
          item.setAttribute('tabindex', '0');
          if (!item.querySelector('.service-add-indicator')) {
            const indicator = document.createElement('span');
            indicator.className = 'service-add-indicator';
            indicator.setAttribute('aria-hidden', 'true');
            indicator.innerHTML = '<i class="fas fa-plus spb-ind-add"></i><i class="fas fa-check spb-ind-added"></i>';
            item.appendChild(indicator);
          }
          item.dataset.searchText = buildServiceSearchBlob(key, data, description, features);
          item.dataset.searchOwn = normalizeSearchText([
            key.replace(/-/g, ' '), title, data.name, data.duration, description, ...(features || []),
            ({ website: 'website websites site web', photography: 'photo photos photography photographer', videography: 'video videos videography film', branding: 'brand branding', characters: 'character characters mascot mascots flare', printing: 'print prints printing', retainer: 'retainer monthly content' })[data.category] || '',
            data.subcategory === 'white-label' ? 'white label white-label agency partner reseller' : '',
          ].join(' '));
          item.dataset.formatted = 'true';
        });
      }

      formatServiceCatalogCards();

      const serviceItemsEl = document.getElementById('serviceItems');
      if (serviceItemsEl) {
        serviceItemsEl.addEventListener('change', (e) => {
          const select = e.target.closest('.service-hours-select');
          if (!select) return;
          e.stopPropagation();
          const serviceId = select.dataset.serviceHours;
          const item = select.closest('.service-item');
          if (item) updateHourlyCardPriceDisplay(item, serviceId);
          if (selectedServicesList.some((s) => s.id === serviceId)) {
            const updated = addServiceToPackage(serviceId, { silent: true });
            if (updated) showNotification('Hours updated in your package', 'info');
          }
        });
      }
      
      // Prefer services whose own name or description matches; fall back to category keywords
      let searchUsesOwnText = false;
      function serviceMatchesSearch(item, forceOwn) {
        if (!catalogSearchQuery) return true;
        const useOwn = forceOwn ?? searchUsesOwnText;
        const haystack = (useOwn ? item.dataset.searchOwn : item.dataset.searchText) || normalizeSearchText(item.textContent);
        const tokens = getSearchTokens(catalogSearchQuery);
        if (tokens.length === 0) return true;
        return tokens.every((token) => tokenMatchesHaystack(token, haystack));
      }

      function filterServicesByCategory(category) {
        const isSearchActive = catalogSearchQuery.length > 0;
        const effectiveCategory = isSearchActive ? 'all' : category;
        const serviceNodes = document.querySelectorAll('.service-item');
        const sectionHeaders = document.querySelectorAll('.service-section-header');
        const categoriesEl = document.getElementById('serviceCategories');
        const statusEl = document.getElementById('catalogSearchStatus');
        const emptyEl = document.getElementById('catalogSearchEmpty');

        let visibleCount = 0;
        searchUsesOwnText = isSearchActive && [...serviceNodes].some((item) => serviceMatchesSearch(item, true));

        serviceNodes.forEach((item) => {
          const itemCategory = item.dataset.category;
          const categoryMatch = effectiveCategory === 'all' || itemCategory === effectiveCategory;
          const searchMatch = serviceMatchesSearch(item);
          const shouldShow = categoryMatch && searchMatch;

          item.style.display = shouldShow ? '' : 'none';
          item.classList.toggle('hidden', !shouldShow);
          if (shouldShow) {
            visibleCount += 1;
          }
        });

        sectionHeaders.forEach((header) => {
          const headerCategory = header.dataset.category;
          // While searching, a heading stays only if something under it matched.
          let node = header.nextElementSibling;
          let hasMatch = false;
          while (node && !node.classList.contains('service-section-header')) {
            if (node.classList.contains('service-item') && !node.classList.contains('hidden')) { hasMatch = true; break; }
            node = node.nextElementSibling;
          }
          const shouldShow = isSearchActive
            ? hasMatch
            : effectiveCategory === 'all' || headerCategory === effectiveCategory;
          header.style.display = shouldShow ? '' : 'none';
          header.classList.toggle('hidden', !shouldShow);
        });

        if (categoriesEl) {
          categoriesEl.classList.toggle('is-searching', isSearchActive);
        }

        if (statusEl) {
          if (isSearchActive) {
            statusEl.hidden = false;
            statusEl.textContent = visibleCount
              ? `${visibleCount} service${visibleCount === 1 ? '' : 's'} found across all categories`
              : 'No matches. Try photo, video, wedding, podcast, print, or website';
          } else {
            statusEl.hidden = true;
            statusEl.textContent = '';
          }
        }

        if (emptyEl) {
          if (isSearchActive && !visibleCount && emptyEl.hidden) document.dispatchEvent(new CustomEvent('cf:none'));
          emptyEl.hidden = !isSearchActive || visibleCount > 0;
        }

        syncCatalogSelectedState();
      }

      if (catalogSearch) {
        catalogSearch.addEventListener('input', () => {
          catalogSearchQuery = catalogSearch.value.trim();
          filterServicesByCategory(currentCategory);
        });
        catalogSearch.addEventListener('search', () => {
          catalogSearchQuery = catalogSearch.value.trim();
          filterServicesByCategory(currentCategory);
        });
      }

      categoryTabs.forEach((tab) => {
        tab.addEventListener('click', (e) => {
          e.preventDefault();
          const category = tab.dataset.category;
          currentCategory = category;
          if (catalogSearch && catalogSearchQuery) {
            catalogSearch.value = '';
            catalogSearchQuery = '';
          }
          categoryTabs.forEach((t) => t.classList.remove('active'));
          tab.classList.add('active');
          filterServicesByCategory(category);
        });
      });

      function applyUrlPackagePrefill() {
        try {
          const params = new URLSearchParams(window.location.search);
          const categoryParam = (params.get('category') || '').trim().toLowerCase();
          const preselectRaw = (params.get('preselect') || '').trim();
          const allowedCategories = new Set(['event-packages', 'website', 'photography', 'videography', 'branding', 'characters', 'printing', 'retainer']);

          if (categoryParam && allowedCategories.has(categoryParam)) {
            currentCategory = categoryParam;
          }

          const searchParam = (params.get('q') || '').trim().slice(0, 60);
          if (searchParam && catalogSearch) {
            catalogSearch.value = searchParam;
            catalogSearchQuery = searchParam;
          }

          const ids = preselectRaw
            ? preselectRaw.split(',').map((id) => id.trim()).filter(Boolean)
            : [];

          if (!ids.length) {
            if (categoryParam || searchParam) {
              try {
                window.history.replaceState({}, '', window.location.pathname + (window.location.hash || ''));
              } catch (_) { /* ignore */ }
            }
            return false;
          }

          let addedAny = false;
          ids.forEach((entry) => {
            const [serviceId, qtyRaw] = entry.split(':');
            if (!serviceData[serviceId]) return;
            if (!selectedServicesList.some((s) => s.id === serviceId)) {
              const qty = parseInt(qtyRaw, 10);
              const added = addServiceToPackage(serviceId, {
                silent: true,
                hours: isHourlyService(serviceId) && qty > 0 ? qty : undefined,
              });
              if (added) {
                addedAny = true;
                if (!isHourlyService(serviceId) && qty > 1) setServiceQuantity(serviceId, qty, { silent: true });
                if (isHourlyService(serviceId) && qty > 0) syncHoursSelect(serviceId, qty);
              }
            }
          });

          if (addedAny || (categoryParam && allowedCategories.has(categoryParam))) {
            try {
              const cleanUrl = window.location.pathname + (window.location.hash || '');
              window.history.replaceState({}, '', cleanUrl);
            } catch (_) { /* ignore */ }
          }

          return addedAny;
        } catch (_) {
          return false;
        }
      }

      setTimeout(() => {
        const prefilled = applyUrlPackagePrefill();
        categoryTabs.forEach((t) => t.classList.remove('active'));
        const activeTab = document.querySelector(`[data-category="${currentCategory}"]`);
        if (activeTab) {
          activeTab.classList.add('active');
        }
        filterServicesByCategory(currentCategory);
        if (!prefilled) {
          restorePackageDraft();
        } else {
          updatePackageDisplay();
          updateQuoteSummary();
        }
      }, 200);
      
      // Drag and drop event handlers
      let isDragging = false;
      
      function handleDragStart(e) {
        if (e.target.closest('.service-hours-select')) {
          e.preventDefault();
          return;
        }
        const serviceItem = e.target.closest('.service-item');
        const serviceId = serviceItem.dataset.service;
        if (getServiceAddBlockReason(serviceId)) {
          e.preventDefault();
          return;
        }
        serviceItem.classList.add('dragging');
        isDragging = true;
        let payload = serviceId;
        if (isHourlyService(serviceId)) {
          payload = JSON.stringify({ id: serviceId, hours: getHoursFromServiceCard(serviceId) });
        }
        e.dataTransfer.setData('text/plain', payload);
        e.dataTransfer.effectAllowed = 'copy';
      }
      
      function handleDragEnd(e) {
        const serviceItem = e.target.closest('.service-item');
        serviceItem.classList.remove('dragging');
        
        // Reset drag state after a short delay
        setTimeout(() => {
          isDragging = false;
        }, 100);
      }
      
      function handleDragOver(e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }
      
      function handleDragEnter(e) {
        e.preventDefault();
        if (packageDropzone) {
          packageDropzone.classList.add('drag-over');
        }
      }
      
      function handleDragLeave(e) {
        if (packageDropzone && !packageDropzone.contains(e.relatedTarget)) {
          packageDropzone.classList.remove('drag-over');
        }
      }
      
      function handleDrop(e) {
        e.preventDefault();
        
        if (packageDropzone) {
          packageDropzone.classList.remove('drag-over');
        }
        
        const { serviceId, hours } = parseDropServicePayload(e.dataTransfer.getData('text/plain'));
        
        if (serviceId) {
          const added = addServiceToPackage(serviceId, { hours });
          if (added) {
            const label = serviceData[serviceId]?.name || 'Service';
            showNotification(`${label} added. Keep building your package!`, 'success');
          }
        } else {
        }
      }

      // Catalog listeners use event delegation once, so card state (like the hours picker) survives filtering
      function initializeServiceListeners() {
        syncCatalogSelectedState();
      }

      if (serviceItemsEl) {
        serviceItemsEl.addEventListener('dragstart', (e) => {
          if (e.target.closest && e.target.closest('.service-item')) handleDragStart(e);
        });
        serviceItemsEl.addEventListener('dragend', (e) => {
          if (e.target.closest && e.target.closest('.service-item')) handleDragEnd(e);
        });
        serviceItemsEl.addEventListener('click', handleServiceClick);
        serviceItemsEl.addEventListener('keydown', (e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          const item = e.target.closest('.service-item');
          if (!item || e.target !== item) return;
          e.preventDefault();
          handleServiceClick(e);
        });
      }

      // Initialize listeners
      initializeServiceListeners();
      
      if (packageDropzone) {
        packageDropzone.addEventListener('dragover', handleDragOver);
        packageDropzone.addEventListener('drop', handleDrop);
        packageDropzone.addEventListener('dragenter', handleDragEnter);
        packageDropzone.addEventListener('dragleave', handleDragLeave);
      } else {
        console.error('Package dropzone not found!');
      }
      
      if (selectedServices) {
        selectedServices.addEventListener('click', (e) => {
          const removeBtn = e.target.closest('[data-remove]');
          if (removeBtn) {
            removeServiceFromPackage(removeBtn.dataset.remove);
            return;
          }
          const stepBtn = e.target.closest('.spb-step');
          if (stepBtn && !stepBtn.disabled) {
            const line = selectedServicesList.find((s) => s.id === stepBtn.dataset.id);
            if (line) setServiceQuantity(line.id, line.quantity + Number(stepBtn.dataset.step));
          }
        });
      }

      function updateShareButton() {
        const btn = document.getElementById('spbShare');
        if (btn) btn.hidden = selectedServicesList.length === 0;
      }

      function buildShareUrl() {
        const ids = selectedServicesList.map((s) => (s.quantity > 1 ? `${s.id}:${s.quantity}` : s.id)).join(',');
        return `${window.location.origin}/pricing?preselect=${encodeURIComponent(ids).replace(/%2C/g, ',').replace(/%3A/g, ':')}#serviceBuilder`;
      }

      document.getElementById('spbShare')?.addEventListener('click', async () => {
        const url = buildShareUrl();
        const coarse = window.matchMedia('(pointer: coarse)').matches;
        if (coarse && navigator.share) {
          try {
            await navigator.share({ title: 'My Cochran Films package', url });
            return;
          } catch (_) { /* fall back to copy */ }
        }
        try {
          await navigator.clipboard.writeText(url);
          showNotification('Package link copied. Send it to your team or save it for later.', 'success');
        } catch (_) {
          window.prompt('Copy your package link:', url);
        }
      });

      document.querySelectorAll('[data-spb-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const ids = btn.dataset.spbPreset.split(',').filter((id) => serviceData[id]);
          let added = 0;
          let blocked = '';
          ids.forEach((id) => {
            if (selectedServicesList.some((s) => s.id === id)) return;
            const reason = getServiceAddBlockReason(id);
            if (reason) { blocked = reason; return; }
            if (addServiceToPackage(id, { silent: true })) added += 1;
          });
          if (added) {
            flyToPackage(btn);
            showNotification(`${added} service${added === 1 ? '' : 's'} added. Adjust anything you like.`, 'success');
          } else if (blocked) {
            showNotification(blocked, 'error');
          } else {
            showNotification('Those services are already in your package.', 'info');
          }
        });
      });

      const mobileBar = document.getElementById('spbMobileBar');
      const packageBuilderEl = document.querySelector('.package-builder');
      mobileBar?.querySelector('.spb-mbar-btn')?.addEventListener('click', () => {
        const nav = document.querySelector('.cx-head, .nav-wrapper');
        const offset = (nav?.offsetHeight || 72) + 12;
        const top = packageBuilderEl.getBoundingClientRect().top + window.scrollY - offset;
        window.scrollTo({ top, behavior: 'smooth' });
      });
      if (mobileBar && packageBuilderEl && 'IntersectionObserver' in window) {
        const section = document.getElementById('serviceBuilder');
        let inSection = false;
        let packageVisible = false;
        const sync = () => {
          const active = inSection && !packageVisible && selectedServicesList.length > 0;
          mobileBar.classList.toggle('is-active', active);
          document.body.classList.toggle('has-spb-mbar', active && window.matchMedia('(max-width: 900px)').matches);
        };
        mobileBar.spbSync = sync;
        new IntersectionObserver(([entry]) => { inSection = entry.isIntersecting; sync(); }, { threshold: 0 }).observe(section);
        new IntersectionObserver(([entry]) => { packageVisible = entry.isIntersecting; sync(); }, { threshold: 0.25 }).observe(packageBuilderEl);
      }

      // Button event listeners
      if (generateInvoiceBtn) {
        generateInvoiceBtn.addEventListener('click', generateInvoice);
      }
      if (clearPackageBtn) {
        clearPackageBtn.addEventListener('click', clearPackage);
      }
      
      function syncCatalogSelectedState() {
        const subscriptionLocked = isSubscriptionOnlyPackage(selectedServicesList);
        const hasNonSubscription =
          selectedServicesList.length > 0 &&
          selectedServicesList.some((service) => !isSubscriptionCatalogService(service.id));

        document.querySelectorAll('.service-item[data-service]').forEach((item) => {
          const serviceId = item.dataset.service;
          const inPackage = selectedServicesList.some((service) => service.id === serviceId);
          const isSubscriptionItem = isSubscriptionCatalogService(serviceId);
          const blocked = !inPackage && (
            Boolean(getServiceAddBlockReason(serviceId)) ||
            (subscriptionLocked && !inPackage) ||
            (hasNonSubscription && isSubscriptionItem));

          item.classList.toggle('in-package', inPackage);
          item.classList.toggle('add-blocked', blocked);
          item.setAttribute('aria-pressed', inPackage ? 'true' : 'false');
          item.setAttribute('aria-disabled', blocked ? 'true' : 'false');
          item.draggable = !blocked && !inPackage;
          const label = item.querySelector('.service-item-title')?.textContent?.trim() || serviceData[serviceId]?.name || 'service';
          item.setAttribute('aria-label', inPackage ? `${label}, in your package. Activate to remove.` : `Add ${label} to your package`);
        });
      }

      function updatePackageCountBadge(count) {
        if (!packageServiceCount) return;
        packageServiceCount.innerHTML = `<span class="package-count-label">${count === 1 ? 'item' : 'items'}</span><span class="package-count-value">${count}</span>`;
        packageServiceCount.classList.remove('is-pop');
        void packageServiceCount.offsetWidth;
        if (count > 0) {
          packageServiceCount.classList.add('is-pop');
        }
      }

      function isSubscriptionCatalogService(serviceId) {
        return serviceData[serviceId]?.billing?.type === 'subscription';
      }

      function isSubscriptionOnlyPackage(services) {
        return (
          Array.isArray(services) &&
          services.length > 0 &&
          services.every((service) => isSubscriptionCatalogService(service.id))
        );
      }

      function isRetainerOnlyPackage(services) {
        return (
          isSubscriptionOnlyPackage(services) &&
          services.every((service) => serviceData[service.id]?.category === 'retainer')
        );
      }

      function isWhiteLabelOnlyPackage(services) {
        return (
          isSubscriptionOnlyPackage(services) &&
          services.every((service) => serviceData[service.id]?.billing?.model === 'setup_then_monthly')
        );
      }

      function packageHasSubscription(services = selectedServicesList) {
        return services.some((service) => isSubscriptionCatalogService(service.id));
      }

      function packageHasRetainer(services = selectedServicesList) {
        return services.some((service) => service.category === 'retainer');
      }

      function getServiceAddBlockReason(serviceId) {
        const service = serviceData[serviceId];
        if (!service) return 'Unknown service.';

        const isSubscription = isSubscriptionCatalogService(serviceId);
        const inPackage = selectedServicesList.some((s) => s.id === serviceId);
        const hasSubscription = packageHasSubscription();

        if (hasSubscription) {
          if (inPackage) {
            return 'This plan is already in your package.';
          }
          return 'Monthly plans check out on their own. Clear your package to add other services.';
        }

        if (selectedServicesList.length > 0 && isSubscription) {
          return 'Monthly plans check out on their own. Clear your package first, then pick your plan.';
        }

        return null;
      }

      function updateGenerateInvoiceButtonLabel() {
        if (!generateInvoiceBtn) return;
        const isWhiteLabel = isWhiteLabelOnlyPackage(selectedServicesList);
        const isRetainer = isRetainerOnlyPackage(selectedServicesList);
        const iconClass = isWhiteLabel || isRetainer ? 'fa-repeat' : 'fa-file-invoice-dollar';
        const label = isWhiteLabel
          ? 'Start White-Label Plan'
          : isRetainer
            ? 'Start My Retainer'
            : 'Create My Invoice';
        generateInvoiceBtn.innerHTML = `<i class="fas ${iconClass}"></i> ${label}`;
      }

      function updatePackageDisplay() {
        const count = selectedServicesList.length;
        const subscriptionLocked = isSubscriptionOnlyPackage(selectedServicesList);
        const packageBuilderHint = document.getElementById('packageBuilderHint');
        const packageRetainerLockHint = document.getElementById('packageRetainerLockHint');

        if (packageDropzone) {
          packageDropzone.classList.toggle('retainer-locked', subscriptionLocked);
          packageDropzone.classList.toggle('has-items', count > 0);
          packageDropzone.setAttribute(
            'aria-label',
            count
              ? `Your package has ${count} service${count === 1 ? '' : 's'}. Drop or click more to keep building.`
              : 'Drop services here to build your package'
          );
        }

        if (count === 0) {
          if (selectedServices) {
            selectedServices.style.display = 'none';
            selectedServices.innerHTML = '';
          }
          if (quoteSummary) quoteSummary.classList.add('is-empty');
          if (quoteEmptyHint) quoteEmptyHint.hidden = false;
          const breakdownEl = document.getElementById('quoteBreakdown');
          if (breakdownEl) breakdownEl.hidden = true;
          if (generateInvoiceBtn) {
            generateInvoiceBtn.disabled = true;
            generateInvoiceBtn.setAttribute('aria-disabled', 'true');
            updateGenerateInvoiceButtonLabel();
          }
          if (packageBuilderHint) packageBuilderHint.hidden = false;
          if (packageRetainerLockHint) packageRetainerLockHint.classList.add('is-hidden');
          dropzoneEmpty?.classList.remove('is-hidden');
          dropzoneAddMore?.classList.add('is-hidden');
          if (dropzoneAddMore) dropzoneAddMore.setAttribute('aria-hidden', 'true');
          updatePackageCountBadge(0);
          syncCatalogSelectedState();
          lastAddedServiceId = null;
          updateQuoteSummary();
          return;
        }

        dropzoneEmpty?.classList.add('is-hidden');
        if (subscriptionLocked) {
          dropzoneAddMore?.classList.add('is-hidden');
          if (dropzoneAddMore) dropzoneAddMore.setAttribute('aria-hidden', 'true');
          if (packageBuilderHint) packageBuilderHint.hidden = true;
          if (packageRetainerLockHint) packageRetainerLockHint.classList.remove('is-hidden');
        } else {
          dropzoneAddMore?.classList.remove('is-hidden');
          if (dropzoneAddMore) dropzoneAddMore.setAttribute('aria-hidden', 'false');
          if (packageBuilderHint) packageBuilderHint.hidden = false;
          if (packageRetainerLockHint) packageRetainerLockHint.classList.add('is-hidden');
        }

        if (selectedServices) {
          selectedServices.style.display = 'flex';
          selectedServices.innerHTML = selectedServicesList.map((service) => {
            const isSub = isSubscriptionCatalogService(service.id);
            const unitLabel = service.isHourly ? 'hr' : '';
            const lineTotal = service.price * service.quantity;
            const max = service.isHourly ? (serviceData[service.id]?.maxHours || DEFAULT_MAX_HOURLY) : MAX_QTY;
            const stepper = isSub
              ? '<span class="spb-line-tag">Plan</span>'
              : `<div class="spb-stepper" role="group" aria-label="${service.isHourly ? 'Hours' : 'Quantity'} for ${service.name}">
                  <button type="button" class="spb-step" data-step="-1" data-id="${service.id}" aria-label="${service.quantity <= 1 ? 'Remove' : 'Decrease'} ${service.name}">${service.quantity <= 1 ? '<i class="fas fa-trash-can" aria-hidden="true"></i>' : '<i class="fas fa-minus" aria-hidden="true"></i>'}</button>
                  <span class="spb-step-val" aria-live="polite">${service.quantity}${unitLabel ? `<small>${unitLabel}${service.quantity === 1 ? '' : 's'}</small>` : ''}</span>
                  <button type="button" class="spb-step" data-step="1" data-id="${service.id}" aria-label="Increase ${service.name}"${service.quantity >= max ? ' disabled' : ''}><i class="fas fa-plus" aria-hidden="true"></i></button>
                </div>`;
            return `
            <div class="selected-service${service.id === lastAddedServiceId ? ' just-added' : ''}" data-service-id="${service.id}">
              <div class="selected-service-info">
                <div class="selected-service-icon">
                  <i class="${service.icon}"></i>
                </div>
                <div class="selected-service-details">
                  <h5>${service.name}</h5>
                  <p>${service.isHourly ? `$${service.price.toLocaleString()}/hr` : service.quantity > 1 ? `$${service.price.toLocaleString()} each` : service.duration}</p>
                </div>
              </div>
              <div class="selected-service-side">
                <span class="selected-service-total">$${lineTotal.toLocaleString()}</span>
                ${stepper}
              </div>
              <button type="button" class="remove-service" data-remove="${service.id}" aria-label="Remove ${service.name} from package">
                <i class="fas fa-times" aria-hidden="true"></i>
              </button>
            </div>`;
          }).join('');
        }

        if (quoteSummary) quoteSummary.classList.remove('is-empty');
        if (quoteEmptyHint) quoteEmptyHint.hidden = true;
        const breakdownEl = document.getElementById('quoteBreakdown');
        if (breakdownEl) breakdownEl.hidden = false;
        if (generateInvoiceBtn) {
          generateInvoiceBtn.disabled = false;
          generateInvoiceBtn.setAttribute('aria-disabled', 'false');
          updateGenerateInvoiceButtonLabel();
        }
        updatePackageCountBadge(count);
        syncCatalogSelectedState();

        requestAnimationFrame(() => {
          // Keep the newest line in view inside the package list without moving the page
          const newest = selectedServices?.querySelector('.selected-service.just-added');
          if (newest && selectedServices.scrollHeight > selectedServices.clientHeight) {
            const top = newest.offsetTop - selectedServices.offsetTop;
            selectedServices.scrollTo({ top: Math.max(0, top - 8), behavior: 'smooth' });
          }
        });
      }
      
      function addServiceToPackage(serviceId, options = {}) {
        const service = serviceData[serviceId];
        if (!service) return false;

        const existingForHours = selectedServicesList.find((s) => s.id === serviceId);
        const blockReason = existingForHours && service.hourly ? null : getServiceAddBlockReason(serviceId);
        if (blockReason) {
          if (!options.silent) showNotification(blockReason, 'error');
          return false;
        }

        const isHourly = Boolean(service.hourly);
        const hours = isHourly
          ? Math.min(
              Math.max(1, options.hours ?? getHoursFromServiceCard(serviceId)),
              service.maxHours || DEFAULT_MAX_HOURLY
            )
          : 1;
        const unitPrice = isHourly ? service.hourlyRate : service.price;
        const duration = isHourly ? formatHourlyDuration(hours, service.hourlyRate) : service.duration;

        const existingService = selectedServicesList.find((s) => s.id === serviceId);
        if (existingService) {
          if (isHourly) {
            existingService.quantity = hours;
            existingService.price = unitPrice;
            existingService.duration = duration;
            existingService.isHourly = true;
          } else if (!isSubscriptionCatalogService(serviceId)) {
            existingService.quantity = Math.min(existingService.quantity + 1, MAX_QTY);
          }
        } else {
          selectedServicesList.push({
            id: serviceId,
            name: service.name,
            price: unitPrice,
            duration,
            icon: service.icon,
            category: service.category,
            quantity: isHourly ? hours : 1,
            isHourly,
          });
        }

        lastAddedServiceId = serviceId;
        updatePackageDisplay();
        updateQuoteSummary();
        savePackageDraft();
        return true;
      }
      
      function snapshotPackage() {
        return selectedServicesList.map((s) => ({ ...s }));
      }

      function restoreSnapshot() {
        if (!undoSnapshot) return;
        selectedServicesList = undoSnapshot;
        undoSnapshot = null;
        selectedServicesList.forEach((s) => { if (s.isHourly) syncHoursSelect(s.id, s.quantity); });
        updatePackageDisplay();
        updateQuoteSummary();
        savePackageDraft();
      }

      function removeServiceFromPackage(serviceId) {
        const removed = selectedServicesList.find((s) => s.id === serviceId);
        if (!removed) return;
        undoSnapshot = snapshotPackage();
        selectedServicesList = selectedServicesList.filter(s => s.id !== serviceId);
        lastAddedServiceId = null;
        updatePackageDisplay();
        updateQuoteSummary();
        savePackageDraft();
        showNotification(`${removed.name} removed`, 'info', { label: 'Undo', onClick: restoreSnapshot });
      }
      
      // Make removeServiceFromPackage globally accessible for onclick handlers
      window.removeServiceFromPackage = removeServiceFromPackage;
      
      let shownTotal = 0;
      let totalRaf = 0;
      const fmtMoney = (n) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

      function animateTotal(el, to) {
        cancelAnimationFrame(totalRaf);
        const from = shownTotal;
        if (from === to || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          shownTotal = to;
          el.textContent = fmtMoney(to);
          return;
        }
        const start = performance.now();
        const dur = 520;
        const step = (now) => {
          const t = Math.min(1, (now - start) / dur);
          const eased = 1 - Math.pow(1 - t, 3);
          const v = Math.round(from + (to - from) * eased);
          el.textContent = fmtMoney(t === 1 ? to : v);
          if (t < 1) totalRaf = requestAnimationFrame(step);
          else shownTotal = to;
        };
        totalRaf = requestAnimationFrame(step);
        el.classList.remove('is-bump');
        void el.offsetWidth;
        el.classList.add('is-bump');
      }

      function updateMobileBar(total) {
        const bar = document.getElementById('spbMobileBar');
        if (!bar) return;
        const count = selectedServicesList.length;
        bar.classList.toggle('has-items', count > 0);
        if (typeof bar.spbSync === 'function') bar.spbSync();
        const countEl = bar.querySelector('.spb-mbar-count');
        const totalEl = bar.querySelector('.spb-mbar-total');
        if (countEl) countEl.textContent = count ? `${count} service${count === 1 ? '' : 's'}` : 'Your package';
        if (totalEl) totalEl.textContent = count ? `$${total.toLocaleString()}` : 'Tap a service to start';
        const btn = bar.querySelector('.spb-mbar-btn');
        if (btn) btn.disabled = count === 0;
      }

      function updateQuoteSummary() {
        const total = selectedServicesList.reduce((sum, service) => sum + (service.price * service.quantity), 0);
        const quoteTotalEl = document.getElementById('quoteTotal');
        if (quoteTotalEl) {
          animateTotal(quoteTotalEl, total);
        }
        updateMobileBar(total);
        updateShareButton();
        // Flare holds the total up on the clapperboard (js/cf.js).
        document.dispatchEvent(new CustomEvent('cf:package', { detail: { total, count: selectedServicesList.length } }));

        const breakdown = document.getElementById('quoteBreakdown');
        if (!breakdown) return;

        if (selectedServicesList.length === 0) {
          breakdown.innerHTML = '';
          breakdown.hidden = true;
          return;
        }

        breakdown.hidden = false;
        const lineItems = selectedServicesList.map((service) => `
          <div class="quote-item">
            <span class="quote-item-label">${service.name}${service.isHourly ? ` (${service.quantity} hrs)` : service.quantity > 1 ? ` × ${service.quantity}` : ''}</span>
            <span class="quote-item-value">$${(service.price * service.quantity).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
        `).join('');

        breakdown.innerHTML = `
          ${lineItems}
          <div class="quote-item">
            <span class="quote-item-label">Total</span>
            <span class="quote-item-value">$${total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </div>
        `;
      }
      
      function clearPackage(e) {
        const userInitiated = Boolean(e && e.type === 'click');
        if (userInitiated && selectedServicesList.length) {
          undoSnapshot = snapshotPackage();
        }
        selectedServicesList = [];
        lastAddedServiceId = null;
        try {
          localStorage.removeItem(SPB_STORAGE_KEY);
        } catch (_) { /* ignore */ }
        updatePackageDisplay();
        updateQuoteSummary();
        if (userInitiated && undoSnapshot) {
          showNotification('Package cleared', 'info', { label: 'Undo', onClick: restoreSnapshot });
        }
      }
      
      function generateInvoice() {
        if (selectedServicesList.length === 0) {
          showNotification('Add at least one service from the catalog to create your invoice.', 'error');
          document.getElementById('serviceItems')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }

        if (packageHasSubscription(selectedServicesList) && !isSubscriptionOnlyPackage(selectedServicesList)) {
          showNotification(
            'Subscription packages must be checked out alone. Remove other services or keep only one subscription plan.',
            'error'
          );
          return;
        }

        if (selectedServicesList.filter((service) => isSubscriptionCatalogService(service.id)).length > 1) {
          showNotification('Please select only one subscription package per checkout.', 'error');
          return;
        }

        const invoiceData = {
          services: selectedServicesList,
          subtotal: selectedServicesList.reduce((sum, service) => sum + (service.price * service.quantity), 0),
          total: selectedServicesList.reduce((sum, service) => sum + (service.price * service.quantity), 0),
          date: new Date().toISOString(),
          invoiceNumber: 'CF-' + Date.now()
        };

        showInvoiceModal(invoiceData);
      }

      function getBuilderPrefill() {
        const first = document.getElementById('firstName')?.value?.trim() || '';
        const last = document.getElementById('lastName')?.value?.trim() || '';
        const name = [first, last].filter(Boolean).join(' ');
        const email = document.getElementById('contactEmail')?.value?.trim() || '';
        return { name, email };
      }

      function showInvoiceModal(invoiceData) {
        document.querySelectorAll('.modal-overlay:not(.success-modal-overlay)').forEach((m) => m.remove());

        const prefill = getBuilderPrefill();
        const totalLabel = `$${invoiceData.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        const isSubscriptionCheckout = isSubscriptionOnlyPackage(invoiceData.services);
        const isWhiteLabelCheckout = isWhiteLabelOnlyPackage(invoiceData.services);
        const isRetainerCheckout = isRetainerOnlyPackage(invoiceData.services);
        const modalTitle = isWhiteLabelCheckout
          ? 'Start your white-label plan'
          : isRetainerCheckout
            ? 'Start your monthly plan'
            : 'Where should we send it?';
        const modalIntro = isWhiteLabelCheckout
          ? 'Enter your details below. We&apos;ll email your plan summary and setup invoice, usually within a minute. After setup is paid, monthly renewals bill automatically on the same date each month.'
          : isRetainerCheckout
            ? 'Enter your details below. We&apos;ll email your retainer summary and first monthly invoice, usually within a minute. You&apos;ll be billed on the same date each month through your commitment term.'
            : 'We&apos;ll email your package and a safe Stripe link to pay, usually within a minute.';
        const eventDateLabel = isSubscriptionCheckout
          ? 'Billing start date <span style="font-weight:500;opacity:0.7">(optional)</span>'
          : 'Event / shoot date <span style="font-weight:500;opacity:0.7">(optional)</span>';
        const submitLabel = isWhiteLabelCheckout
          ? '<i class="fas fa-repeat"></i> Start my plan'
          : isRetainerCheckout
            ? '<i class="fas fa-repeat"></i> Start my plan'
            : '<i class="fas fa-file-invoice-dollar"></i> Email my invoice';

        const modal = document.createElement('div');
        modal.className = 'modal-overlay active invoice-create-modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'invoice-modal-title');
        modal.innerHTML = `
          <div class="modal-content invoice-create-modal__panel">
            <div class="invoice-create-modal__accent" aria-hidden="true"></div>
            <button type="button" class="modal-close" aria-label="Close">&times;</button>
            <div class="invoice-create-modal__inner">
            <div class="modal-header">
              <div class="modal-icon">
                <i class="fas fa-file-invoice-dollar"></i>
              </div>
              <h2 id="invoice-modal-title">${modalTitle}</h2>
              <p>${modalIntro}</p>
            </div>

            <div class="contact-form-section">
              <h3>Your details</h3>
              <p class="modal-trust-line"><i class="fas fa-lock" aria-hidden="true"></i> Secure checkout via Stripe · No spam</p>

              <div class="contact-form">
                <div class="form-group">
                  <label for="customerName">Full Name *</label>
                  <input type="text" id="customerName" required autocomplete="name" placeholder="Your full name">
                </div>

                <div class="form-group">
                  <label for="customerEmail">Email Address *</label>
                  <input type="email" id="customerEmail" required autocomplete="email" inputmode="email" placeholder="you@example.com">
                </div>

                <div class="form-group">
                  <label for="customerPhone">Phone <span style="font-weight:500;opacity:0.7">(optional)</span></label>
                  <input type="tel" id="customerPhone" autocomplete="tel" placeholder="For scheduling follow-up">
                </div>

                <div class="form-group">
                  <label for="projectType">Project type <span style="font-weight:500;opacity:0.7">(optional)</span></label>
                  <input type="text" id="projectType" placeholder="e.g. Wedding, brand film, podcast">
                </div>

                <div class="form-group">
                  <label for="eventDate">${eventDateLabel}</label>
                  <span class="invoice-date-field">
                    <input type="date" id="eventDate" aria-label="${isRetainerCheckout ? 'Billing start date' : 'Event or shoot date'}">
                    <button type="button" class="invoice-date-picker-btn" aria-label="Open calendar">
                      <i class="fas fa-calendar" aria-hidden="true"></i>
                    </button>
                  </span>
                </div>
              </div>
            </div>

            <details class="invoice-preview-collapsible">
              <summary>Package breakdown (${totalLabel})</summary>
              <div class="invoice-details">
                <div class="invoice-header">
                  <h3>Invoice #${invoiceData.invoiceNumber}</h3>
                  <p>Date: ${new Date(invoiceData.date).toLocaleDateString()}</p>
                </div>
                <div class="invoice-items">
                  ${invoiceData.services.map(service => `
                    <div class="invoice-item">
                      <div class="item-details">
                        <h4>${service.name}</h4>
                        <p>${service.duration}</p>
                      </div>
                      <div class="item-price">
                        <span>$${(service.price * (service.quantity || 1)).toFixed(2)}</span>
                      </div>
                    </div>
                  `).join('')}
                </div>
                <div class="invoice-total">
                  <div class="total-line total">
                    <span>Total:</span>
                    <span>$${invoiceData.total.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </details>

            <div class="form-actions">
              <button type="button" class="btn-primary modal-submit-invoice">
                ${submitLabel}
              </button>
              <button type="button" class="btn-secondary modal-cancel">
                Cancel
              </button>
            </div>
            </div>
          </div>
        `;

        document.body.appendChild(modal);

        const nameInput = modal.querySelector('#customerName');
        const emailInput = modal.querySelector('#customerEmail');
        if (prefill.name && nameInput) nameInput.value = prefill.name;
        if (prefill.email && emailInput) emailInput.value = prefill.email;
        (emailInput?.value ? emailInput : nameInput)?.focus({ preventScroll: true });

        const opener = document.activeElement;
        document.documentElement.classList.add('spb-modal-open');
        document.getElementById('spbToast')?.classList.remove('is-visible');
        const onKey = (e) => {
          if (e.key === 'Escape' && !invoiceCreateInFlight) {
            closeModal();
            return;
          }
          if (e.key === 'Tab') {
            const focusables = [...modal.querySelectorAll('button:not([disabled]), input, summary, a[href]')].filter((el) => el.offsetParent !== null);
            if (!focusables.length) return;
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
          }
        };
        const closeModal = () => {
          document.removeEventListener('keydown', onKey);
          document.documentElement.classList.remove('spb-modal-open');
          modal.classList.add('is-closing');
          setTimeout(() => modal.remove(), 180);
          if (opener && typeof opener.focus === 'function') opener.focus({ preventScroll: true });
        };
        modal.querySelector('.modal-close')?.addEventListener('click', closeModal);
        modal.querySelector('.modal-cancel')?.addEventListener('click', closeModal);
        modal.addEventListener('click', (e) => {
          if (e.target === modal && !invoiceCreateInFlight) closeModal();
        });
        document.addEventListener('keydown', onKey);
        modal.querySelectorAll('#customerName, #customerEmail').forEach((input) => {
          input.addEventListener('input', () => setFieldError(input, ''));
        });
        modal.querySelector('.contact-form')?.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'date') {
            e.preventDefault();
            validateAndSendProject(invoiceData);
          }
        });

        const eventDateInput = modal.querySelector('#eventDate');
        const datePickerBtn = modal.querySelector('.invoice-date-picker-btn');
        const openEventDatePicker = () => {
          if (!eventDateInput) return;
          if (typeof eventDateInput.showPicker === 'function') {
            try {
              eventDateInput.showPicker();
              return;
            } catch (_) { /* fall through to focus */ }
          }
          eventDateInput.focus();
        };
        datePickerBtn?.addEventListener('click', (e) => {
          e.preventDefault();
          openEventDatePicker();
        });
        eventDateInput?.addEventListener('click', () => {
          openEventDatePicker();
        });

        modal.querySelector('.modal-submit-invoice')?.addEventListener('click', () => {
          validateAndSendProject(invoiceData);
        });
        const turnstileHost = modal.querySelector('.contact-form');
        if (turnstileHost && window.CFTurnstile) {
          window.CFTurnstile.mount(turnstileHost, { action: 'checkout' });
        }
      }

      function validateAndSendProject(invoiceData) {
        const customerName = document.getElementById('customerName').value.trim();
        const customerEmail = document.getElementById('customerEmail').value.trim();
        const customerPhone = document.getElementById('customerPhone').value.trim();
        
        const nameEl = document.getElementById('customerName');
        const emailEl = document.getElementById('customerEmail');
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const nameError = customerName ? '' : 'Enter your full name.';
        const emailError = !customerEmail
          ? 'Enter your email so we can send your invoice.'
          : emailRegex.test(customerEmail) ? '' : 'That email doesn\u2019t look right. Check it and try again.';
        setFieldError(nameEl, nameError);
        setFieldError(emailEl, emailError);
        if (nameError || emailError) {
          (nameError ? nameEl : emailEl).focus();
          return;
        }
        
        // Add customer information to invoice data
        invoiceData.customer = {
          name: customerName,
          email: customerEmail,
          phone: customerPhone
        };
        invoiceData.projectType = document.getElementById('projectType')?.value?.trim() || '';
        invoiceData.eventDate = document.getElementById('eventDate')?.value?.trim() || '';

        sendToEmailJS(invoiceData);
      }
      
      function setFieldError(input, message) {
        if (!input) return;
        const group = input.closest('.form-group');
        let msg = group?.querySelector('.spb-field-error');
        if (!message) {
          input.removeAttribute('aria-invalid');
          group?.classList.remove('has-error');
          msg?.remove();
          return;
        }
        input.setAttribute('aria-invalid', 'true');
        group?.classList.add('has-error');
        if (!msg && group) {
          msg = document.createElement('p');
          msg.className = 'spb-field-error';
          msg.id = `${input.id}-error`;
          input.setAttribute('aria-describedby', msg.id);
          group.appendChild(msg);
        }
        if (msg) msg.textContent = message;
      }

      // Make functions globally available
      window.removeServiceFromPackage = removeServiceFromPackage;
      window.validateAndSendProject = validateAndSendProject;
      
      async function postCreateInvoice(invoiceData) {
        const turnstileHost = document.querySelector('.modal-overlay.active .contact-form');
        const turnstileToken = window.CFTurnstile && turnstileHost
          ? await window.CFTurnstile.token(turnstileHost)
          : '';
        const response = await fetch('/api/stripe/create-invoice', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Idempotency-Key': invoiceData.invoiceNumber,
          },
          body: JSON.stringify({
            customer: invoiceData.customer,
            services: invoiceData.services,
            invoiceNumber: invoiceData.invoiceNumber,
            subtotal: invoiceData.subtotal,
            total: invoiceData.total,
            date: invoiceData.date,
            projectType: invoiceData.projectType,
            eventDate: invoiceData.eventDate,
            turnstileToken,
          }),
        });

        const raw = await response.text();
        let result = {};
        try {
          result = raw ? JSON.parse(raw) : {};
        } catch (parseError) {
          throw new Error(
            raw && raw.length < 300
              ? raw
              : `Server error (${response.status}). Check Vercel function logs.`
          );
        }

        return { response, result };
      }

      async function sendToEmailJS(invoiceData) {
        if (invoiceCreateInFlight) return;

        const modal = document.querySelector('.modal-overlay.active');
        const submitBtn = modal?.querySelector('.modal-submit-invoice');
        const originalText = submitBtn ? submitBtn.innerHTML : '';

        invoiceCreateInFlight = true;
        // Flare gets to work while the invoice is made (js/cf.js).
        document.dispatchEvent(new CustomEvent('cf:work'));

        if (submitBtn) {
          submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating your invoice\u2026';
          submitBtn.disabled = true;
        }

        try {
          let { response, result } = await postCreateInvoice(invoiceData);

          if (response.status === 409 && result.retryable) {
            await new Promise((resolve) => setTimeout(resolve, 2500));
            ({ response, result } = await postCreateInvoice(invoiceData));
          }

          if (!response.ok) {
            throw new Error(result.error || `Unable to create invoice (${response.status}).`);
          }

          const emailNotes = [result.emailWarning, result.adminEmailWarning].filter(Boolean).join(' ');
          const checkoutPayload = {
            invoiceUrl: result.invoiceUrl,
            emailWarning: emailNotes || null,
            paymentDueDate: result.paymentDueDate,
            result: {
              billingMode: result.billingMode,
              subscriptionModel: result.subscriptionModel,
              nextBillingDate: result.nextBillingDate,
              commitmentTerm: result.commitmentTerm,
            },
            customer: invoiceData.customer,
            services: invoiceData.services,
            total: invoiceData.total,
            subtotal: invoiceData.subtotal,
            invoiceNumber: invoiceData.invoiceNumber,
            ts: Date.now(),
          };
          try {
            sessionStorage.setItem('cfCheckout', JSON.stringify(checkoutPayload));
          } catch (_) { /* ignore */ }
          try {
            localStorage.removeItem(SPB_STORAGE_KEY);
          } catch (_) { /* ignore */ }
          clearPackage();
          if (submitBtn) submitBtn.innerHTML = '<i class="fas fa-circle-check"></i> Invoice created, opening checkout\u2026';
          window.location.href = '/checkout';
        } catch (error) {
          console.error('Invoice submission error:', error);
          document.dispatchEvent(new CustomEvent('cf:oops'));
          showNotification(error.message || 'Unable to create invoice. Please contact us directly.', 'error');
          if (submitBtn) {
            submitBtn.innerHTML = originalText || '<i class="fas fa-file-invoice-dollar"></i> Email my invoice';
            submitBtn.disabled = false;
          }
        } finally {
          invoiceCreateInFlight = false;
        }
      }
      
      // Show prominent success modal for project submission
      function showSuccessModal(invoiceUrl, emailWarning, paymentDueDate, result = {}) {
        const isSubscription = result.billingMode === 'subscription';
        const isWhiteLabelSuccess = result.subscriptionModel === 'setup_then_monthly';
        const isRetainer = isSubscription && !isWhiteLabelSuccess;
        // Close any existing invoice/project modal first
        const existingModals = document.querySelectorAll('.modal-overlay:not(.success-modal-overlay)');
        existingModals.forEach(modal => modal.remove());
        
        const safeInvoiceUrl = invoiceUrl && /^https:\/\/(invoice\.stripe\.com|pay\.stripe\.com)\//i.test(invoiceUrl) ? invoiceUrl : '';
        const invoiceLinkHtml = safeInvoiceUrl
          ? `<div class="success-detail-item">
              <i class="fas fa-file-invoice-dollar"></i>
              <span><a href="${safeInvoiceUrl}" target="_blank" rel="noopener noreferrer" style="color:var(--brand-gold);font-weight:700;">View your Stripe invoice</a></span>
            </div>`
          : '';
        const emailNote = emailWarning
          ? `<p style="margin:12px 0 0;font-size:13px;color:var(--text-muted);">${emailWarning}</p>`
          : '';
        const dueNote = paymentDueDate
          ? `<div class="success-detail-item"><i class="fas fa-calendar-check"></i><span>Payment due by ${paymentDueDate}</span></div>`
          : '';
        const renewalNote =
          isRetainer && result.nextBillingDate
            ? `<div class="success-detail-item"><i class="fas fa-repeat"></i><span>Next billing date: ${result.nextBillingDate}</span></div>`
            : '';
        const commitmentNote =
          isRetainer && result.commitmentTerm
            ? `<div class="success-detail-item"><i class="fas fa-calendar-alt"></i><span>Commitment term: ${result.commitmentTerm}</span></div>`
            : '';
        const copyBtnHtml = safeInvoiceUrl
          ? `<button type="button" class="btn-secondary success-copy-link" style="margin-top:12px;"><i class="fas fa-link"></i> Copy payment link</button>`
          : '';
        
        const modal = document.createElement('div');
        modal.className = 'modal-overlay active success-modal-overlay';
        modal.innerHTML = `
          <div class="modal-content">
            <div class="success-modal-header">
              <div class="success-icon">
                <i class="fas fa-check-circle"></i>
              </div>
              <h2>${isWhiteLabelSuccess ? 'Your plan is started!' : isRetainer ? 'Your plan is started!' : 'Your invoice is on its way!'}</h2>
              <p>${
                isWhiteLabelSuccess
                  ? 'Your white-label plan summary and setup invoice have been sent to your email.'
                  : isRetainer
                    ? 'Your monthly retainer summary and first invoice have been sent to your email.'
                    : 'Your project package summary and payment link have been sent to your email.'
              }${emailNote}</p>
            </div>
            
            <div class="success-modal-body">
              <div class="success-details">
                ${invoiceLinkHtml}
                ${dueNote}
                ${renewalNote}
                ${commitmentNote}
                <div class="success-detail-item">
                  <i class="fas fa-envelope"></i>
                  <span>${
                    isWhiteLabelSuccess
                      ? 'Check your inbox for plan details &amp; setup invoice'
                      : isRetainer
                        ? 'Check your inbox for retainer details &amp; first monthly invoice'
                        : 'Check your inbox for package details &amp; payment link'
                  }</span>
                </div>
                <div class="success-detail-item">
                  <i class="fas fa-clock"></i>
                  <span>We'll follow up within 24 hours to kick off your project</span>
                </div>
                <div class="success-detail-item">
                  <i class="fas fa-phone"></i>
                  <span>Questions? Call us anytime</span>
                </div>
              </div>
            </div>
            
            <div class="success-modal-actions">
              ${copyBtnHtml}
              <button class="btn-primary success-btn" onclick="handleAwesomeClick()">
                <i class="fas fa-thumbs-up"></i>
                Awesome, Thanks!
              </button>
            </div>
          </div>
        `;
        
        document.body.appendChild(modal);

        const copyBtn = modal.querySelector('.success-copy-link');
        if (copyBtn && safeInvoiceUrl) {
          copyBtn.addEventListener('click', async () => {
            try {
              await navigator.clipboard.writeText(safeInvoiceUrl);
              showNotification('Payment link copied', 'success');
            } catch (_) {
              showNotification('Could not copy. Use the link above', 'info');
            }
          });
        }
        
        // Auto-close after 8 seconds
        setTimeout(() => {
          // Check if the modal still exists before closing
          const stillExists = document.querySelector('.success-modal-overlay');
          if (stillExists) {
            closeAllModalsAndReset();
          }
        }, 8000);
      }
      
      // Close all modals and reset for next project request
      function closeAllModalsAndReset() {
        
        // Remove ALL modal overlays to ensure clean slate
        const allModals = document.querySelectorAll('.modal-overlay');
        allModals.forEach((modal, index) => {
          modal.remove();
        });
        
        // Reset submit button state for next request
        const submitButtons = document.querySelectorAll('.btn-primary');
        submitButtons.forEach(btn => {
          if (btn.textContent.includes('Send Your Project') || btn.textContent.includes('Sending Request') || btn.textContent.includes('Submitted')) {
            btn.innerHTML = '<i class="fas fa-paper-plane"></i> Send Your Project';
            btn.disabled = false;
          }
        });
      }
      
      // Make function globally available
      window.closeAllModalsAndReset = closeAllModalsAndReset;
      
      // Handle service card clicks to show detailed information
      function handleServiceClick(e) {
        
        // Don't interfere with drag operations
        if (isDragging) {
          return;
        }
        
        const serviceItem = e.target.closest('.service-item');
        
        if (!serviceItem) {
          return;
        }
        
        if (e.target.closest('.service-hours-select, .service-hours-row, .service-hours-label')) {
          return;
        }

        const serviceId = serviceItem.dataset.service;
        
        if (serviceId) {
          e.preventDefault();
          const label = serviceData[serviceId]?.name || 'Service';
          if (selectedServicesList.some((s) => s.id === serviceId)) {
            removeServiceFromPackage(serviceId);
            return;
          }
          const added = addServiceToPackage(serviceId);
          if (added) {
            flyToPackage(serviceItem);
            showNotification(`${label} added to your package`, 'success');
          }
        }
      }

      function flyToPackage(fromEl) {
        if (!fromEl || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const target = window.matchMedia('(max-width: 900px)').matches
          ? document.getElementById('spbMobileBar')
          : document.getElementById('quoteTotal');
        if (!target || !target.getClientRects().length) return;
        const a = fromEl.getBoundingClientRect();
        const b = target.getBoundingClientRect();
        if (!a.width || !b.width) return;
        const dot = document.createElement('span');
        dot.className = 'spb-fly-dot';
        dot.style.left = `${a.left + a.width / 2}px`;
        dot.style.top = `${a.top + a.height / 2}px`;
        document.body.appendChild(dot);
        const dx = b.left + b.width / 2 - (a.left + a.width / 2);
        const dy = b.top + b.height / 2 - (a.top + a.height / 2);
        const anim = dot.animate(
          [
            { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
            { transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${dy * 0.5 - 60}px)) scale(0.9)`, opacity: 1, offset: 0.5 },
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.35)`, opacity: 0.2 },
          ],
          { duration: 620, easing: 'cubic-bezier(.5,0,.3,1)' }
        );
        anim.onfinish = () => dot.remove();
      }

      updateQuoteSummary();
      
      // Handle awesome button click with proper modal cleanup
      function handleAwesomeClick() {
        const awesomeBtn = event.target.closest('button');
        if (awesomeBtn) {
          awesomeBtn.innerHTML = '<i class="fas fa-check"></i> Thanks!';
          awesomeBtn.disabled = true;
        }
        
        // Small delay for visual feedback, then close all modals
        setTimeout(() => {
          closeAllModalsAndReset();
        }, 300);
      }
      
      // Make functions globally available
      window.handleAwesomeClick = handleAwesomeClick;
      
      // Branded toast: one at a time, bottom of screen, optional action (Undo)
      let toastTimer = 0;
      function showNotification(message, type = 'info', action = null) {
        let host = document.getElementById('spbToast');
        if (!host) {
          host = document.createElement('div');
          host.id = 'spbToast';
          host.className = 'spb-toast';
          host.setAttribute('role', 'status');
          host.setAttribute('aria-live', 'polite');
          document.body.appendChild(host);
        }
        const icon = type === 'success' ? 'fa-circle-check' : type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-info';
        host.className = `spb-toast spb-toast--${type}`;
        host.innerHTML = `<i class="fas ${icon}" aria-hidden="true"></i><span class="spb-toast-msg"></span>${action ? '<button type="button" class="spb-toast-action"></button>' : ''}`;
        host.querySelector('.spb-toast-msg').textContent = message;
        if (action) {
          const btn = host.querySelector('.spb-toast-action');
          btn.textContent = action.label;
          btn.addEventListener('click', () => {
            action.onClick();
            host.classList.remove('is-visible');
          }, { once: true });
        }
        requestAnimationFrame(() => host.classList.add('is-visible'));
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => host.classList.remove('is-visible'), action ? 5200 : type === 'error' ? 4200 : 2400);
      }
    }

    // Initialize service package builder when DOM is ready

    if (document.querySelector('.service-builder-section')) {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
          initializeServicePackageBuilder().catch(() => {});
        });
      } else {
        initializeServicePackageBuilder().catch(() => {});
      }
    }