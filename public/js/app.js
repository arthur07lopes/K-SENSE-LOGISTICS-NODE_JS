(() => {
  const readPreference = (key) => {
    try {
      return window.localStorage.getItem(key) === 'true';
    } catch (error) {
      console.warn('Não foi possível ler preferências de acessibilidade neste navegador.', error);
      return false;
    }
  };
  const writePreference = (key, value) => {
    try {
      window.localStorage.setItem(key, String(value));
    } catch (error) {
      console.warn('Não foi possível salvar preferências de acessibilidade neste navegador.', error);
    }
  };
  const bindPreferenceToggle = (selector, attribute, key) => {
    const button = document.querySelector(selector);
    if (!button) return;

    let enabled = readPreference(key);
    const applyPreference = () => {
      if (enabled) {
        document.documentElement.setAttribute(attribute, 'true');
      } else {
        document.documentElement.removeAttribute(attribute);
      }
      button.setAttribute('aria-pressed', String(enabled));
    };

    applyPreference();
    button.addEventListener('click', () => {
      enabled = !enabled;
      applyPreference();
      writePreference(key, enabled);
    });
  };

  bindPreferenceToggle('[data-accessibility-text]', 'data-text-size', 'ksense.text-size');
  bindPreferenceToggle('[data-accessibility-contrast]', 'data-contrast', 'ksense.high-contrast');

  document.querySelectorAll('[data-password-toggle]').forEach((toggle) => {
    const inputId = toggle.getAttribute('aria-controls');
    const passwordInput = inputId ? document.getElementById(inputId) : null;
    if (!passwordInput) return;

    toggle.addEventListener('click', () => {
      const shouldShow = passwordInput.type === 'password';
      passwordInput.type = shouldShow ? 'text' : 'password';
      toggle.setAttribute('aria-label', shouldShow ? 'Ocultar senha' : 'Mostrar senha');
      toggle.classList.toggle('is-visible', shouldShow);
    });
  });

  document.querySelectorAll('button[data-confirm]').forEach((button) => {
    button.addEventListener('click', (event) => {
      if (!window.confirm(button.dataset.confirm)) event.preventDefault();
    });
  });

  const paymentToast = document.querySelector('#payment-toast');
  if (paymentToast) {
    const title = paymentToast.querySelector('[data-payment-toast-title]');
    const message = paymentToast.querySelector('[data-payment-toast-message]');
    const receiptLink = paymentToast.querySelector('[data-payment-receipt]');
    const closeButton = paymentToast.querySelector('.payment-toast-close');
    const shipmentId = paymentToast.dataset.shipmentId;
    const returnStatus = paymentToast.dataset.paymentReturn;
    let polling = false;

    const showPaymentToast = (state, heading, detail, receiptAvailable = false) => {
      paymentToast.dataset.state = state;
      title.textContent = heading;
      message.textContent = detail;
      receiptLink.hidden = !receiptAvailable;
      paymentToast.hidden = false;
    };

    const applyPaymentStatus = (status) => {
      if (status.receiptAvailable) {
        showPaymentToast(
          'success',
          'Pagamento realizado com sucesso',
          'A Stripe confirmou o pagamento. O comprovante demonstrativo está disponível.',
          true
        );
        return true;
      }

      if (status.shipmentStatus === 'PAYMENT_FAILED' || status.paymentStatus === 'FAILED') {
        showPaymentToast(
          'failure',
          'Pagamento não realizado',
          'A Stripe não confirmou o pagamento. A expedição não foi concluída e o estoque foi restaurado.'
        );
        return true;
      }

      return false;
    };

    const pollPaymentStatus = async () => {
      if (polling || !shipmentId) return;
      polling = true;
      for (let attempt = 0; attempt < 30; attempt += 1) {
        try {
          const response = await fetch(`/shipments/${encodeURIComponent(shipmentId)}/payment-status`, {
            headers: { Accept: 'application/json' },
            cache: 'no-store',
            credentials: 'same-origin'
          });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const status = await response.json();
          if (applyPaymentStatus(status)) return;
        } catch (error) {
          console.error('Não foi possível verificar o status do pagamento.', error);
          showPaymentToast(
            'waiting',
            'Verificação de pagamento indisponível',
            'Não foi possível consultar a Stripe agora. Atualize esta página para verificar novamente.'
          );
          return;
        }
        await new Promise((resolve) => window.setTimeout(resolve, 2000));
      }

      showPaymentToast(
        'waiting',
        'Pagamento aguardando confirmação',
        'A Stripe ainda não enviou a confirmação. Atualize esta página em instantes.'
      );
    };

    if (returnStatus === 'cancelled') {
      showPaymentToast(
        'failure',
        'Pagamento não realizado',
        'O checkout foi fechado antes da confirmação. A expedição continua pendente enquanto a Stripe atualiza o status.'
      );
      pollPaymentStatus();
    } else if (returnStatus === 'failed' || paymentToast.dataset.shipmentStatus === 'PAYMENT_FAILED') {
      showPaymentToast(
        'failure',
        'Pagamento não realizado',
        'A Stripe não confirmou o pagamento. A expedição não foi concluída e o estoque foi restaurado.'
      );
    } else if (returnStatus === 'processing') {
      showPaymentToast(
        'waiting',
        'Verificando pagamento',
        'Aguardando a confirmação segura enviada pela Stripe.'
      );
      pollPaymentStatus();
    } else if (paymentToast.dataset.paymentStatus === 'PAID') {
      showPaymentToast(
        'success',
        'Pagamento realizado com sucesso',
        'A Stripe confirmou o pagamento. O comprovante demonstrativo está disponível.',
        true
      );
    }

    closeButton.addEventListener('click', () => {
      paymentToast.hidden = true;
    });
  }

  document.querySelectorAll('.company-logo img').forEach((image) => {
    image.addEventListener('error', () => {
      const fallback = document.createElement('span');
      const companyName = image.alt.replace(/^Logo oficial de /, '');
      fallback.className = 'company-logo-fallback';
      fallback.setAttribute('aria-hidden', 'true');
      fallback.textContent = companyName.slice(0, 2).toUpperCase();
      image.replaceWith(fallback);
    }, { once: true });
  });

  const imageField = document.querySelector('#imagePath');
  const imagePreview = document.querySelector('#imagePreview');
  const imageMessage = document.querySelector('#imagePreviewMessage');
  const previewImage = imagePreview?.querySelector('img');

  if (imageField && imagePreview && imageMessage && previewImage) {
    const localImagePath = /^\/assets\/products\/[a-zA-Z0-9._-]+\.(png|jpe?g|webp|avif)$/i;

    imageField.addEventListener('input', () => {
      const source = imageField.value.trim();
      previewImage.hidden = true;
      imagePreview.classList.remove('has-image');

      if (!source) {
        previewImage.removeAttribute('src');
        imageMessage.textContent = 'PRÉVIA // INFORME UMA URL DE IMAGEM';
        return;
      }

      let isHttpsUrl = false;
      try {
        const url = new URL(source);
        isHttpsUrl = url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password;
      } catch {
        isHttpsUrl = false;
      }

      if (!localImagePath.test(source) && !isHttpsUrl) {
        previewImage.removeAttribute('src');
        imageMessage.textContent = 'USE UM CAMINHO LOCAL OU UMA URL HTTPS VALIDA';
        return;
      }

      imageMessage.textContent = 'CARREGANDO PREVIA...';
      previewImage.onload = () => {
        previewImage.hidden = false;
        imagePreview.classList.add('has-image');
        imageMessage.textContent = 'PRÉVIA // IMAGEM CARREGADA';
      };
      previewImage.onerror = () => {
        previewImage.hidden = true;
        imagePreview.classList.remove('has-image');
        imageMessage.textContent = 'NÃO FOI POSSÍVEL CARREGAR A IMAGEM';
      };
      previewImage.src = source;
    });

    imageField.dispatchEvent(new Event('input'));
  }

  const manufacturerField = document.querySelector('#manufacturer');
  const manufacturerPreview = document.querySelector('#manufacturerPreview');
  const manufacturerMark = document.querySelector('#manufacturerMark');
  const manufacturerLogo = document.querySelector('#manufacturerLogo');
  const manufacturerName = document.querySelector('#manufacturerName');
  const manufacturerDescription = document.querySelector('#manufacturerDescription');

  if (manufacturerField && manufacturerPreview && manufacturerMark && manufacturerLogo
    && manufacturerName && manufacturerDescription) {
    const normalizeManufacturer = (value) => value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/gi, '')
      .toLowerCase();
    const manufacturerProfiles = Object.freeze(Object.fromEntries(
      Array.from(document.querySelectorAll('#manufacturerOptions option')).map((option) => [
        normalizeManufacturer(option.value),
        {
          name: option.value,
          slug: option.dataset.brand,
          mark: option.dataset.mark,
          logoUrl: option.dataset.logoUrl
        }
      ])
    ));
    let logoRequest = 0;

    const updateManufacturerPreview = () => {
      const requestId = ++logoRequest;
      const value = manufacturerField.value.trim();
      const profile = manufacturerProfiles[normalizeManufacturer(value)];
      manufacturerPreview.dataset.brand = profile ? profile.slug : 'generic';
      manufacturerPreview.classList.toggle('has-brand', Boolean(profile));
      manufacturerMark.textContent = profile ? profile.mark : (value ? value.slice(0, 2).toUpperCase() : 'KS');
      manufacturerMark.hidden = false;
      manufacturerLogo.hidden = true;
      manufacturerLogo.removeAttribute('src');
      manufacturerName.textContent = profile ? profile.name : (value || 'Selecione ou informe uma marca');
      manufacturerDescription.textContent = profile
        ? 'Fabricante identificado. O destino da expedição é definido separadamente.'
        : value
          ? 'Fabricante personalizado; o texto informado será mantido na ficha do produto.'
          : 'Escolha uma sugestão ou informe outra marca para atualizar a apresentação.';

      if (profile?.logoUrl) {
        manufacturerLogo.onload = () => {
          if (requestId !== logoRequest) return;
          manufacturerLogo.hidden = false;
          manufacturerMark.hidden = true;
        };
        manufacturerLogo.onerror = () => {
          if (requestId !== logoRequest) return;
          manufacturerLogo.hidden = true;
          manufacturerMark.hidden = false;
        };
        manufacturerLogo.src = profile.logoUrl;
      }
    };

    manufacturerField.addEventListener('input', updateManufacturerPreview);
    updateManufacturerPreview();
  }

  const forms = document.querySelectorAll('form');
  forms.forEach((form) => {
    form.addEventListener('submit', () => {
      const submit = form.querySelector('button[type="submit"]');
      if (!submit || submit.dataset.keepLabel === 'true') return;
      submit.dataset.originalLabel = submit.textContent;
      submit.setAttribute('aria-busy', 'true');
    });
  });
})();
