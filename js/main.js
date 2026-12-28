document.addEventListener('DOMContentLoaded', () => {
  const nav = document.querySelector('.nav');
  const menuButton = document.querySelector('.menu-button');
  const navLinks = document.querySelector('.nav-links');

  if (nav && menuButton && navLinks) {
    menuButton.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('open');
      menuButton.setAttribute('aria-expanded', String(isOpen));
      menuButton.textContent = isOpen ? 'Close' : 'Menu';
    });

    navLinks.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        nav.classList.remove('open');
        menuButton.setAttribute('aria-expanded', 'false');
        menuButton.textContent = 'Menu';
      });
    });
  }

  document.querySelectorAll('[data-event]').forEach((element) => {
    element.addEventListener('click', () => {
      window.dispatchEvent(new CustomEvent('portfolio:interaction', {
        detail: { event: element.dataset.event, href: element.getAttribute('href') || null }
      }));
    });
  });

  document.querySelectorAll('[data-filter]').forEach((controls) => {
    const library = document.getElementById(controls.dataset.filter);
    if (!library) return;

    const buttons = controls.querySelectorAll('button[data-value]');
    const entries = Array.from(library.children).filter((entry) => entry.hasAttribute('data-category'));
    const select = (value) => {
      buttons.forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.value === value));
      });
      entries.forEach((entry) => {
        entry.hidden = value !== 'all' && value !== entry.dataset.category;
      });
    };

    buttons.forEach((button) => {
      button.addEventListener('click', () => select(button.dataset.value));
    });
    library.addEventListener('portfolio:reveal', (event) => {
      const entry = entries.find((item) => item.contains(event.detail));
      if (entry?.hidden) select(entry.dataset.category);
    });
    controls.hidden = false;
  });

  if (typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal === 'function') {
    const panelGroups = [
      ['Consultancy services', 'expertise', 'skills', 'approach'],
      ['Government digital', 'government'],
      ['Case studies', 'work'],
      ['Independent products', 'projects'],
      ['About me', 'about', 'insights'],
      ['Send a message', 'contactForm']
    ];
    const panels = new Map();

    panelGroups.forEach(([label, ...ids]) => {
      const sections = ids.map((id) => document.getElementById(id)).filter(Boolean);
      if (!sections.length) return;

      const dialog = document.createElement('dialog');
      dialog.className = 'case-modal portfolio-modal';
      dialog.id = `panel-${ids[0]}`;
      const toolbar = document.createElement('div');
      toolbar.className = 'panel-toolbar';
      const title = document.createElement('span');
      title.id = `${dialog.id}-title`;
      title.textContent = label;
      dialog.setAttribute('aria-labelledby', title.id);
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'modal-close';
      close.textContent = 'Close';
      toolbar.append(title, close);
      dialog.append(toolbar, ...sections);
      document.querySelector('main').append(dialog);
      sections.forEach((section) => panels.set(section, dialog));
    });

    let pageScroll = null;
    const openers = new WeakMap();
    const openDialog = (dialog, opener) => {
      if (dialog.open) return;
      if (pageScroll === null) {
        pageScroll = window.scrollY;
        document.body.style.top = `-${pageScroll}px`;
        document.body.classList.add('modal-open');
      }
      openers.set(dialog, opener);
      dialog.showModal();
      dialog.scrollTop = 0;
    };

    document.querySelectorAll('dialog.case-modal').forEach((dialog) => {
      const close = dialog.querySelector('.modal-close');
      if (close && !dialog.classList.contains('portfolio-modal')) {
        const toolbar = document.createElement('div');
        toolbar.className = 'panel-toolbar';
        close.textContent = 'Close';
        toolbar.append(close);
        dialog.prepend(toolbar);
      }
      close?.addEventListener('click', () => dialog.close());
      dialog.addEventListener('click', (event) => {
        if (event.target !== dialog) return;
        const bounds = dialog.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
      });
      dialog.addEventListener('close', () => {
        if (!document.querySelector('dialog[open]') && pageScroll !== null) {
          document.body.classList.remove('modal-open');
          document.body.style.top = '';
          window.scrollTo({top: pageScroll, behavior: 'instant'});
          pageScroll = null;
        }
        const opener = openers.get(dialog);
        if (opener?.getClientRects().length) opener.focus({preventScroll: true});
        openers.delete(dialog);
      });
    });

    document.querySelectorAll('[data-case-modal]').forEach((opener) => {
      const dialog = document.getElementById(opener.dataset.caseModal);
      if (!dialog) return;
      opener.addEventListener('click', () => {
        openDialog(dialog, opener);
        window.dispatchEvent(new CustomEvent('portfolio:interaction', {
          detail: {event: `open_${dialog.id}`}
        }));
      });
    });

    const openPanel = (hash, opener) => {
      const target = document.getElementById(hash.slice(1));
      const panel = target?.closest('.portfolio-modal');
      if (!panel) return false;
      openDialog(panel, opener);
      target.dispatchEvent(new CustomEvent('portfolio:reveal', {bubbles: true, detail: target}));
      if (target !== panel.children[1]) target.scrollIntoView({behavior: 'instant'});
      return true;
    };

    document.querySelectorAll('a[href^="#"]').forEach((link) => {
      const hash = link.getAttribute('href');
      const panel = document.getElementById(hash.slice(1))?.closest('.portfolio-modal');
      if (!panel) return;
      link.setAttribute('aria-haspopup', 'dialog');
      link.setAttribute('aria-controls', panel.id);
      link.addEventListener('click', (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        const opener = link.getClientRects().length ? link : menuButton;
        openPanel(hash, opener);
      });
    });

    const openLinkedPanel = () => {
      const hash = window.location.hash;
      const opener = Array.from(document.querySelectorAll('.portfolio-index a'))
        .find((link) => link.getAttribute('href') === hash);
      openPanel(hash, opener);
    };
    window.addEventListener('hashchange', openLinkedPanel);
    openLinkedPanel();
  }

  const form = document.querySelector('#contactForm');
  if (!form) return;

  const success = document.querySelector('#cfSuccess');
  const error = document.querySelector('#cfError');
  const button = form.querySelector('button[type="submit"]');
  const buttonText = button?.querySelector('.cf-btn-text');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!button || !success || !error) return;

    const originalText = buttonText?.textContent || 'Send message';
    button.disabled = true;
    if (buttonText) buttonText.textContent = 'Sending…';
    success.textContent = '';
    error.textContent = '';

    const formData = new FormData(form);
    formData.append('access_key', '288907e9-dc2d-4c34-8070-b2f6e14af91b');
    formData.append('from_name', 'Lyubo Voynov portfolio');
    formData.append('subject', 'New consultancy or contract enquiry');

    try {
      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(Object.fromEntries(formData))
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'Unable to send');

      success.textContent = 'Thanks — your message has been sent.';
      form.reset();
      window.dispatchEvent(new CustomEvent('portfolio:interaction', {
        detail: { event: 'contact_form_success' }
      }));
    } catch {
      error.textContent = 'The form could not send. Please email ' + 'voynov.lyuboslav@gmail.com' + ' instead.';
    } finally {
      button.disabled = false;
      if (buttonText) buttonText.textContent = originalText;
    }
  });
});
