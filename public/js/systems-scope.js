(function () {
  const ALTS = {
    hire: {
      frame: 'Hiring one good builder can top $150,000 in the first year.',
      blurb: 'And one person rarely does it all. There’s pay, tools, and the time it takes to learn your business.',
    },
    enterprise: {
      frame: 'Big software can cost six figures before you earn a dollar.',
      blurb: 'And you still have to bend it to fit the way you work.',
    },
    nothing: {
      frame: 'Waiting costs money too.',
      blurb: 'Every missed booking and every hour of typing things in by hand adds up while you wait.',
    },
  };

  function recommendTier(needs) {
    const weight = needs.length;
    const heavy = needs.some((n) => ['marketplace', 'whitelabel', 'ai', 'portal'].includes(n));
    if (weight >= 4 || (heavy && weight >= 3)) return 'Domination';
    if (weight >= 2 || heavy) return 'Growth';
    return 'Launch';
  }

  function initSystemsScope() {
    const root = document.getElementById('systems-scope-tool');
    if (!root) return;

    const frameEl = root.querySelector('[data-scope-frame]');
    const blurbEl = root.querySelector('[data-scope-blurb]');
    const tierEl = root.querySelector('[data-scope-tier]');
    const cta = root.querySelector('[data-scope-cta]');
    if (!frameEl || !blurbEl || !tierEl || !cta) return;

    function selectedAlt() {
      return root.querySelector('input[name="sys-alt"]:checked')?.value || 'hire';
    }

    function selectedNeeds() {
      return Array.from(root.querySelectorAll('input[name="sys-need"]:checked')).map((el) => el.value);
    }

    function render() {
      const alt = selectedAlt();
      const needs = selectedNeeds();
      const altCopy = ALTS[alt] || ALTS.hire;
      const tier = recommendTier(needs);

      frameEl.textContent = altCopy.frame;
      blurbEl.textContent = altCopy.blurb;
      if (tierEl.textContent !== tier) {
        tierEl.textContent = tier;
        const cue = root.querySelector('[data-cue-scope]');
        if (cue && cue.cueStage) cue.cueStage.pose({ Launch: 'thumbs', Growth: 'proud', Domination: 'cheer' }[tier], 2400);
      }
      tierEl.setAttribute('data-tier', tier.toLowerCase());

      const params = new URLSearchParams({
        type: 'systems-consult',
        alt,
        needs: needs.join(',') || 'general',
        tier: tier.toLowerCase(),
      });
      cta.href = `/contact?${params.toString()}`;
    }

    // Custom click handling avoids native focus-scroll jumps from visually hidden inputs.
    root.addEventListener('click', (event) => {
      const label = event.target.closest('label');
      if (!label || !root.contains(label)) return;
      const input = label.querySelector('input');
      if (!input) return;
      event.preventDefault();
      if (input.type === 'radio') {
        input.checked = true;
      } else if (input.type === 'checkbox') {
        input.checked = !input.checked;
      }
      render();
    });

    root.addEventListener('change', render);
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSystemsScope);
  } else {
    initSystemsScope();
  }
})();
