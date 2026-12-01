(() => {
  const form = document.querySelector('#confirm-shipment-form');
  const button = document.querySelector('#confirm-shipment-button');
  const banner = document.querySelector('#preview-banner');
  const status = document.querySelector('#shipment-status');
  if (!form || !button || !banner || !status) return;

  form.addEventListener('submit', (event) => {
    if (button.disabled) {
      event.preventDefault();
      return;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      button.disabled = true;
      button.textContent = 'Registrando expedição...';
      status.textContent = 'Confirmação recebida. O sistema está registrando a expedição.';
      return;
    }

    event.preventDefault();
    button.disabled = true;
    button.textContent = 'Preparando registro...';
    status.textContent = 'Revisão concluída. Preparando o registro local da expedição.';
    banner.classList.add('is-confirming');

    window.setTimeout(() => form.submit(), 380);
  });
})();
