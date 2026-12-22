function rotate(items, offset) {
  const start = offset % items.length;
  return [...items.slice(start), ...items.slice(0, start)];
}

export function selectHomeEdition(articles, friends, edition) {
  const conversations = articles.filter(({ conversation }) => conversation);
  const order = rotate(articles, edition + conversations.length);
  // Give each article a turn as the main banner and in both card sizes.
  const stride = Math.floor(order.length / 3);
  const lead = order[0];
  const medium = order[stride];
  const small = order[stride * 2];
  const available = order.filter((article) => ![lead, medium, small].includes(article));

  const quick = rotate(conversations, edition).filter((article) => available.includes(article)).slice(0, 3);
  const afterQuick = available.filter((article) => !quick.includes(article));
  const evening = rotate(articles.filter(({ evening }) => evening), edition)
    .filter((article) => afterQuick.includes(article)).slice(0, 3);
  const [secondBanner, ...remaining] = afterQuick.filter((article) => !evening.includes(article));

  return {
    banners: [lead.slug, friends[edition % friends.length], secondBanner.slug],
    quick: quick.map(({ slug }) => slug),
    evening: evening.map(({ slug }) => slug),
    more: [medium, small, ...remaining.slice(0, 2)].map(({ slug }) => slug),
  };
}

export function updateHomeEdition(track) {
  const bank = document.querySelector('#home-material-templates').content;
  const banners = new Map([...bank.querySelectorAll('[data-home-banner]')]
    .map((node) => [node.dataset.homeBanner, node]));
  const cards = new Map([...bank.querySelectorAll('[data-home-card]')]
    .map((node) => [node.dataset.homeCard, node]));
  const articles = [...cards].map(([slug, node]) => ({
    slug,
    conversation: node.hasAttribute('data-home-conversation'),
    evening: node.hasAttribute('data-home-evening'),
  }));
  const friends = [...banners.keys()].filter((slug) => !cards.has(slug));

  const edition = nextEdition(articles.length * friends.length);
  if (edition === 0) return; // The first edition is already in the HTML.

  const selection = selectHomeEdition(articles, friends, edition);
  track.replaceChildren(...selection.banners.map((slug, index) => {
    const banner = banners.get(slug).cloneNode(true);
    banner.dataset.position = ['current', 'next', 'previous'][index];
    if (index === 0) {
      const cover = banner.querySelector('img');
      if (cover) {
        cover.removeAttribute('loading');
        cover.fetchPriority = 'high';
      }
    } else {
      banner.setAttribute('aria-hidden', 'true');
      banner.querySelector('a').inert = true;
    }
    return banner;
  }));

  for (const section of ['quick', 'evening', 'more']) {
    const list = document.querySelector(`[data-home-list="${section}"]`);
    list.replaceChildren(...selection[section].map((slug, index) => {
      const card = cards.get(slug).cloneNode(true);
      if (section === 'evening' || (section === 'more' && index === 0)) {
        card.classList.add('O_MaterialCard--wide');
      }
      return card;
    }));
  }
}

function nextEdition(period) {
  const key = 'vlipli-home-edition';
  try {
    const saved = Number(sessionStorage.getItem(key));
    const edition = Number.isSafeInteger(saved) && saved >= 0 ? saved % period : 0;
    sessionStorage.setItem(key, String((edition + 1) % period));
    return edition;
  } catch {
    return Math.floor(Math.random() * period);
  }
}
