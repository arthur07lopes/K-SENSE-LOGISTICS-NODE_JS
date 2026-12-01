function toCents(value) {
  const normalized = String(value).trim().replace(',', '.');
  const match = normalized.match(/^(\d+)(?:\.(\d{1,2}))?$/);

  if (!match) {
    throw new Error('Informe um preço válido, não negativo e com no máximo duas casas decimais.');
  }

  const whole = Number(match[1]);
  const fraction = Number((match[2] || '').padEnd(2, '0'));
  const cents = whole * 100 + fraction;

  if (!Number.isSafeInteger(cents)) {
    throw new Error('O preço informado ultrapassa o limite seguro de cálculo.');
  }

  return cents;
}

function formatMoney(cents, currency = 'BRL') {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency', currency
  }).format(Number(cents || 0) / 100);
}

module.exports = { toCents, formatMoney };
