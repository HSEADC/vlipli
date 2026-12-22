const minute = 60_000;
const formatTime = new Intl.DateTimeFormat('ru-RU', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function mountSiteClock(masthead) {
  const clock = document.createElement('time');
  clock.className = 'A_SiteClock';
  clock.title = 'Время на устройстве';
  masthead.insertBefore(clock, masthead.querySelector('.A_SearchLink, .C_PrimaryNavigation'));
  let timer;

  function updateClock() {
    clearTimeout(timer);
    const now = new Date();
    clock.dateTime = formatTime.format(now);
    clock.textContent = clock.dateTime;
    if (!document.hidden) timer = setTimeout(updateClock, minute - now.getTime() % minute);
  }

  updateClock();
  document.addEventListener('visibilitychange', updateClock);
}
