// Same-page smooth scrolling for hash links only
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', function (e) {
        const hash = this.getAttribute('href');
        if (!hash || hash === '#') return;
        const target = document.querySelector(hash);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });

    // Active nav for path-based pages
    (function highlightActiveNav() {
      const path = window.location.pathname.replace(/\.html$/, '') || '/';
      document.querySelectorAll('.nav-link').forEach((link) => {
        const href = link.getAttribute('href') || '';
        if (href.startsWith('#')) return;
        const normalized = href.replace(/\.html$/, '') || '/';
        const isHomeAbout = path === '/' && normalized === '/#about';
        const isMatch =
          normalized === path ||
          (path === '/' && normalized === '/') ||
          (normalized === '/pricing' && path === '/pricing');
        if (isMatch && !href.includes('#about')) {
          link.classList.add('active');
        } else if (href === '/#about' && window.location.hash === '#about') {
          link.classList.add('active');
        }
      });
    })();

    // Mobile menu toggle
    const mobileToggle = document.querySelector('.mobile-menu-toggle');
    const navMenu = document.querySelector('.nav-menu');

    function setMobileNavOpen(isOpen) {
      if (!navMenu || !mobileToggle) return;
      // Stacking class first so the first paint is already above the hero
      document.body.classList.toggle('nav-open', isOpen);
      navMenu.classList.toggle('show', isOpen);
      mobileToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      const icon = mobileToggle.querySelector('i');
      if (icon) {
        icon.classList.toggle('fa-bars', !isOpen);
        icon.classList.toggle('fa-xmark', isOpen);
      }
    }

    if (mobileToggle && navMenu) {
      mobileToggle.addEventListener('click', () => {
        setMobileNavOpen(!navMenu.classList.contains('show'));
      });

      navMenu.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => setMobileNavOpen(false));
      });

      window.addEventListener('resize', () => {
        if (window.innerWidth > 768) setMobileNavOpen(false);
      });
    }

    // Platform notice modal (replaces browser alert dialogs)
    function closePlatformNotice() {
      const overlay = document.getElementById('cfPlatformNotice');
      if (overlay) overlay.remove();
      document.body.style.overflow = '';
    }

    function showPlatformNotice(options) {
      closePlatformNotice();

      const {
        title,
        subtitle,
        items = [],
        followUp = '',
        buttonText = 'Got It',
        iconClass = 'fa-solid fa-sparkles',
        variant = 'gold'
      } = options;

      const itemsHtml = items.length
        ? `<ul class="cf-notice-list">${items.map(item => `<li><i class="fa-solid fa-circle-check"></i><span>${item}</span></li>`).join('')}</ul>`
        : '';

      const followUpHtml = followUp
        ? `<div class="cf-notice-followup">${followUp}</div>`
        : '';

      const overlay = document.createElement('div');
      overlay.id = 'cfPlatformNotice';
      overlay.className = 'cf-notice-overlay active';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.innerHTML = `
        <div class="cf-notice-wrap">
          <div class="cf-notice-panel">
            <button type="button" class="cf-notice-close" aria-label="Close notification">
              <i class="fa-solid fa-xmark"></i>
            </button>
            <div class="cf-notice-head">
              <div class="cf-notice-icon ${variant === 'success' ? 'success' : ''}">
                <i class="${iconClass}"></i>
              </div>
              <h2>${title}</h2>
              ${subtitle ? `<p>${subtitle}</p>` : ''}
            </div>
            <div class="cf-notice-body">
              ${itemsHtml}
              ${followUpHtml}
            </div>
            <div class="cf-notice-actions">
              <button type="button" class="cf-notice-btn">${buttonText}</button>
            </div>
          </div>
        </div>
      `;

      document.body.appendChild(overlay);
      document.body.style.overflow = 'hidden';

      const dismiss = () => closePlatformNotice();
      overlay.querySelector('.cf-notice-btn').addEventListener('click', dismiss);
      overlay.querySelector('.cf-notice-close').addEventListener('click', dismiss);
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) dismiss();
      });

      const onKeydown = (e) => {
        if (e.key === 'Escape') {
          dismiss();
          document.removeEventListener('keydown', onKeydown);
        }
      };
      document.addEventListener('keydown', onKeydown);

      overlay.querySelector('.cf-notice-btn').focus();
    }

    // Premium confirmation shown after a contact inquiry goes through
    function showContactSuccess({ firstName = '', email = '', inquiryId = '', serviceLabel = '' } = {}) {
      closePlatformNotice();
      const existing = document.getElementById('cfContactSuccess');
      if (existing) existing.remove();

      const arrow = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      const overlay = document.createElement('div');
      overlay.id = 'cfContactSuccess';
      overlay.className = 'cf-success-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-labelledby', 'cfSuccessTitle');
      overlay.setAttribute('aria-describedby', 'cfSuccessLede');
      overlay.innerHTML = `
        <div class="cf-success-sheet">
          <div class="cf-success-hero">
            <button type="button" class="cf-success-close" aria-label="Close">
              <svg viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
            </button>
            <img class="cf-success-logo" src="/CF_Logo_White2025.png" alt="Cochran Films" width="94" height="22">
            <div class="cf-success-mark" aria-hidden="true">
              <svg viewBox="0 0 30 30" fill="none"><path d="M8 15.5l4.5 4.5L22 10.5" stroke="#0b0b0c" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </div>
            <p class="cf-success-kicker">Message received</p>
            <h2 class="cf-success-title" id="cfSuccessTitle"></h2>
            <p class="cf-success-lede" id="cfSuccessLede"></p>
          </div>
          <div class="cf-success-body">
            <div class="cf-success-meta" data-meta>
              <span data-meta-label></span>
              <span data-meta-value></span>
            </div>
            <p class="cf-success-steps-label">What happens next</p>
            <ol class="cf-success-steps">
              <li>
                <span class="cf-success-step-num">1</span>
                <div>
                  <p class="cf-success-step-title">We review your project</p>
                  <p class="cf-success-step-text">Your goals and timeline go straight to our production team.</p>
                </div>
              </li>
              <li>
                <span class="cf-success-step-num">2</span>
                <div>
                  <p class="cf-success-step-title">A producer replies personally</p>
                  <p class="cf-success-step-text">Expect a response within 24 hours with ideas and availability.</p>
                </div>
              </li>
              <li>
                <span class="cf-success-step-num">3</span>
                <div>
                  <p class="cf-success-step-title">We plan your project</p>
                  <p class="cf-success-step-text">A short call to lock in scope, dates, and next steps.</p>
                </div>
              </li>
            </ol>
          </div>
          <div class="cf-success-actions">
            <button type="button" class="cf-success-btn cf-success-btn--primary" data-done>Done</button>
            <a class="cf-success-btn cf-success-btn--ghost" href="/portfolio">See our work ${arrow}</a>
          </div>
          <p class="cf-success-foot">Need us sooner? Call <a href="tel:+14704202169">(470) 420-2169</a></p>
        </div>
      `;

      // User-supplied values go in as text, never HTML
      const name = String(firstName || '').trim();
      overlay.querySelector('#cfSuccessTitle').textContent = name ? `Thank you, ${name}.` : 'Thank you.';
      const lede = overlay.querySelector('#cfSuccessLede');
      if (email) {
        lede.append('A confirmation is on its way to ');
        const strong = document.createElement('strong');
        strong.textContent = email;
        lede.append(strong, '.');
      } else {
        lede.textContent = 'A confirmation is on its way to your inbox.';
      }
      const meta = overlay.querySelector('[data-meta]');
      if (inquiryId) {
        meta.querySelector('[data-meta-label]').textContent = serviceLabel ? `${serviceLabel} inquiry` : 'Inquiry reference';
        meta.querySelector('[data-meta-value]').textContent = inquiryId;
      } else {
        meta.remove();
      }

      const previousFocus = document.activeElement;
      document.body.appendChild(overlay);
      document.body.style.overflow = 'hidden';

      const onKeydown = (e) => {
        if (e.key === 'Escape') dismiss();
        if (e.key === 'Tab') {
          const focusable = overlay.querySelectorAll('button, a[href]');
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      };
      function dismiss() {
        document.removeEventListener('keydown', onKeydown);
        overlay.classList.add('is-closing');
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        setTimeout(() => {
          overlay.remove();
          document.body.style.overflow = '';
          if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus({ preventScroll: true });
        }, reduce ? 0 : 190);
      }

      overlay.querySelector('[data-done]').addEventListener('click', dismiss);
      overlay.querySelector('.cf-success-close').addEventListener('click', dismiss);
      overlay.addEventListener('click', (e) => { if (e.target === overlay) dismiss(); });
      document.addEventListener('keydown', onKeydown);
      overlay.querySelector('[data-done]').focus({ preventScroll: true });
    }

    // Contact form — EmailJS via server API
    const bookingForm = document.getElementById('bookingForm');
    if (bookingForm) {
      const setFormLoadedAt = () => {
        const field = bookingForm.querySelector('input[name="formLoadedAt"]');
        if (field) field.value = String(Date.now());
      };
      setFormLoadedAt();
      if (window.CFTurnstile) {
        window.CFTurnstile.mount(bookingForm, { action: 'contact', before: bookingForm.querySelector('.form-submit') });
      }

      bookingForm.addEventListener('submit', async function(e) {
      e.preventDefault();

      const form = this;
      const submitBtn = form.querySelector('.form-submit');
      const originalBtnHtml = submitBtn ? submitBtn.innerHTML : '';

      const formData = new FormData(form);
      const data = Object.fromEntries(formData);

      if (!data.service) {
        showPlatformNotice({
          title: 'Select a service',
          subtitle: 'Please choose a service interest before sending your message.',
          items: [],
          buttonText: 'OK',
          iconClass: 'fa-solid fa-circle-exclamation',
          variant: 'error'
        });
        return;
      }

      const firstName = String(data.firstName || '').trim();
      const lastName = String(data.lastName || '').trim();
      const email = String(data.email || '').trim();
      const fullName = [firstName, lastName].filter(Boolean).join(' ');

      if (!firstName || !lastName) {
        showPlatformNotice({
          title: 'Name required',
          subtitle: 'Please enter your first and last name.',
          items: [],
          buttonText: 'OK',
          iconClass: 'fa-solid fa-circle-exclamation',
          variant: 'error'
        });
        return;
      }

      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!email || !emailPattern.test(email)) {
        showPlatformNotice({
          title: 'Valid email required',
          subtitle: 'Please enter a valid email address (for example: you@example.com).',
          items: [],
          buttonText: 'OK',
          iconClass: 'fa-solid fa-circle-exclamation',
          variant: 'error'
        });
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Sending...';
      }

      try {
        const loadedAt = Number(data.formLoadedAt) || Date.now();
        const wait = Math.max(0, 4000 - (Date.now() - loadedAt));
        if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
        const turnstileToken = window.CFTurnstile ? await window.CFTurnstile.token(form) : '';

        const response = await fetch('/api/contact/send-inquiry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: fullName,
            firstName,
            lastName,
            email,
            service: data.service,
            message: data.message,
            companyWebsite: String(data.cf_leave_blank || '').trim(),
            formLoadedAt: data.formLoadedAt,
            turnstileToken
          })
        });

        const raw = await response.text();
        let result = {};
        try {
          result = raw ? JSON.parse(raw) : {};
        } catch (parseError) {
          throw new Error(raw && raw.length < 300 ? raw : `Server error (${response.status}).`);
        }

        if (!response.ok) {
          throw new Error(result.error || 'Unable to send message. Please try again.');
        }

        const serviceSelect = form.querySelector('[name="service"]');
        const serviceLabel = serviceSelect && serviceSelect.selectedIndex > 0
          ? serviceSelect.options[serviceSelect.selectedIndex].text.trim()
          : '';
        showContactSuccess({ firstName, email, inquiryId: result.inquiryId, serviceLabel });
        form.reset();
        setFormLoadedAt();
        console.log('Contact inquiry sent:', result.inquiryId);
      } catch (error) {
        console.error('Contact form error:', error);
        showPlatformNotice({
          title: 'Could not send message',
          subtitle: error.message || 'Please try again or email info@cochranfilms.com directly.',
          items: [
            'Email: info@cochranfilms.com',
            'Phone: (470) 420-2169'
          ],
          buttonText: 'OK',
          iconClass: 'fa-solid fa-circle-exclamation',
          variant: 'error'
        });
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalBtnHtml || '<i class="fas fa-paper-plane" aria-hidden="true"></i> Send Message';
        }
      }
    });
    }

    // ========================================
    // AI NEURAL NETWORK BACKGROUND
    // ========================================
    class AINeuralNetwork {
      constructor() {
        this.canvas = document.getElementById('neuralCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.particles = [];
        this.connections = [];
        this.mouse = { x: 0, y: 0 };
        this.animationId = null;
        
        this.init();
      }
      
      init() {
        this.resize();
        this.createParticles();
        this.createConnections();
        this.bindEvents();
        this.animate();
      }
      
      resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
      }
      
      createParticles() {
        this.particles = [];
        const particleCount = 100;
        for (let i = 0; i < particleCount; i++) {
          this.particles.push({
            x: Math.random() * this.canvas.width,
            y: Math.random() * this.canvas.height,
            vx: (Math.random() - 0.5) * 0.3,
            vy: (Math.random() - 0.5) * 0.3,
            size: Math.random() * 2 + 1,
            color: this.getRandomAIColor(),
            pulse: Math.random() * Math.PI * 2
          });
        }
      }
      
      createConnections() {
        this.connections = [];
        const connectionDistance = 120;
        for (let i = 0; i < this.particles.length; i++) {
          for (let j = i + 1; j < this.particles.length; j++) {
            const distance = this.getDistance(this.particles[i], this.particles[j]);
            if (distance < connectionDistance) {
              this.connections.push({
                from: i,
                to: j,
                strength: 1 - (distance / connectionDistance),
                pulse: Math.random() * Math.PI * 2
              });
            }
          }
        }
      }
      
      getRandomAIColor() {
        const colors = [
          'rgba(6, 182, 212, 0.6)',    // AI Cyan
          'rgba(20, 184, 166, 0.6)',   // AI Teal
          'rgba(124, 58, 237, 0.6)',   // AI Violet
          'rgba(99, 102, 241, 0.6)',   // Brand Indigo
          'rgba(255, 178, 0, 0.6)'     // Brand Gold
        ];
        return colors[Math.floor(Math.random() * colors.length)];
      }
      
      getDistance(p1, p2) {
        const dx = p1.x - p2.x;
        const dy = p1.y - p2.y;
        return Math.sqrt(dx * dx + dy * dy);
      }
      
      bindEvents() {
        window.addEventListener('resize', () => this.resize());
        
        document.addEventListener('mousemove', (e) => {
          this.mouse.x = e.clientX;
          this.mouse.y = e.clientY;
        });
      }
      
      updateParticles() {
        this.particles.forEach(particle => {
          // Update position
          particle.x += particle.vx;
          particle.y += particle.vy;
          
          // Bounce off edges
          if (particle.x <= 0 || particle.x >= this.canvas.width) {
            particle.vx *= -1;
          }
          if (particle.y <= 0 || particle.y >= this.canvas.height) {
            particle.vy *= -1;
          }
          
          // Update pulse
          particle.pulse += 0.02;
          
          // Mouse interaction
          const mouseDistance = this.getDistance(particle, this.mouse);
          if (mouseDistance < 150) {
            const angle = Math.atan2(this.mouse.y - particle.y, this.mouse.x - particle.x);
            const force = (150 - mouseDistance) / 150;
            particle.vx += Math.cos(angle) * force * 0.01;
            particle.vy += Math.sin(angle) * force * 0.01;
          }
          
          // Dampen velocity
          particle.vx *= 0.99;
          particle.vy *= 0.99;
        });
      }
      
      draw() {
        // Clear canvas with subtle fade effect
        this.ctx.fillStyle = 'rgba(2, 6, 23, 0.1)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Draw connections
        this.connections.forEach(connection => {
          const from = this.particles[connection.from];
          const to = this.particles[connection.to];
          
          if (from && to) {
            const alpha = 0.3 + Math.sin(connection.pulse) * 0.2;
            this.ctx.strokeStyle = `rgba(99, 102, 241, ${alpha * connection.strength})`;
            this.ctx.lineWidth = 1 * connection.strength;
            this.ctx.beginPath();
            this.ctx.moveTo(from.x, from.y);
            this.ctx.lineTo(to.x, to.y);
            this.ctx.stroke();
            
            connection.pulse += 0.01;
          }
        });
        
        // Draw particles
        this.particles.forEach(particle => {
          const alpha = 0.6 + Math.sin(particle.pulse) * 0.4;
          this.ctx.fillStyle = particle.color.replace('0.6)', `${alpha})`);
          this.ctx.beginPath();
          this.ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
          this.ctx.fill();
        });
      }
      
      animate() {
        this.updateParticles();
        this.draw();
        this.animationId = requestAnimationFrame(() => this.animate());
      }
      
      destroy() {
        if (this.animationId) {
          cancelAnimationFrame(this.animationId);
        }
      }
    }

    // Initialize AI Neural Network when canvas is present
    function bootNeuralCanvas() {
      if (!document.getElementById('neuralCanvas')) return;
      new AINeuralNetwork();
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bootNeuralCanvas);
    } else {
      bootNeuralCanvas();
    }

    // Connection hints only. Do not load partner sites in hidden iframes:
    // Kuts By Lee sets window.top.location when framed, which navigates this
    // page to kutsbylee.com. Visible previews are sandboxed in systems-live.js.
    (function warmSystemsConnections() {
      const ORIGINS = [
        'https://www.creatorcollective.media',
        'https://coursecreatoracademy.org',
        'https://www.bizzicloud.io',
        'https://djsneedluv2.com',
        'https://www.shawntahooks.com',
        'https://www.binblastco.com',
        'https://kutsbylee.com'
      ];

      function ensureHeadLinks() {
        ORIGINS.forEach(function (origin) {
          if (document.head.querySelector('link[data-cf-warm-origin="' + origin + '"]')) return;
          const preconnect = document.createElement('link');
          preconnect.rel = 'preconnect';
          preconnect.href = origin;
          preconnect.crossOrigin = 'anonymous';
          preconnect.setAttribute('data-cf-warm-origin', origin);
          document.head.appendChild(preconnect);

          const dns = document.createElement('link');
          dns.rel = 'dns-prefetch';
          dns.href = origin;
          document.head.appendChild(dns);
        });
      }

      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', ensureHeadLinks);
      } else {
        ensureHeadLinks();
      }
    })();