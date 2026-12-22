export function mountPromptCopy(button, field, status, message = 'Промпт скопирован.') {
  const manualOnly = field.hidden;
  let reset;
  button.hidden = false;
  button.addEventListener('click', async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(field.value);
      if (manualOnly) field.hidden = true;
      status.textContent = message;
      reset = setTimeout(() => {
        if (status.textContent === message) status.textContent = '';
      }, 2500);
    } catch {
      const details = field.closest('details');
      if (details) details.open = true;
      field.hidden = false;
      field.focus();
      field.select();
      status.textContent = 'Текст выделен. Выбери «Скопировать».';
    }
  });
}
