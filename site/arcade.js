const stops = [
  ['dachshund', 'Dachshund at the movies'],
  ['chocolate', 'Cold chocolate counter'],
  ['dolphin', 'Dolphin sound check'],
  ['slide', 'Water slide stories'],
  ['risk', 'Risk analyst awards desk'],
  ['cards', 'Mono Deal table'],
  ['letter', 'The last letter']
];

export function journey(round) {
  const [sprite, place] = stops[round];
  const markers = stops.map(([asset], index) => {
    const state = index === round ? 'current' : index < round ? 'visited' : '';
    return '<li class="' + state + '"><img src="./art/' + asset + '.png" alt=""></li>';
  }).join('');
  return '<div class="journey"><ol aria-hidden="true">' + markers + '</ol><p><img src="./art/' + sprite + '.png" alt="">' + place + '</p></div>';
}

export const welcome = `<section class="board">
  <div class="board-copy"><p class="kicker">Seven rounds · One mystery writer per round</p>
  <h1>For <i>Sathya.</i></h1><p>Leave seven clues. She knows your stories, but can she pick <em>you</em> out of the crowd?</p></div>
  <img class="park" src="./art/splash-park.png" width="300" height="170" alt="A dachshund queues for a coral water slide while a dolphin jumps out of the pool.">
</section>`;

export const practice = `<details class="practice"><summary><img src="./art/cards.png" alt="">Mono Deal break <small>Try a practice hand</small></summary>
<p>Risk analyst’s briefing: this practice deck has four shared picks, two solo picks and one ruled-out pick. Draw a card to try the scoring.</p>
<div class="hand"></div><p class="deal-outcome" role="status"></p></details>`;

export function dealPractice(container) {
  const values = [1, 1, 1, 1, 3, 3, 0];
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  const hand = container.querySelector('.hand');
  const outcome = container.querySelector('.deal-outcome');
  outcome.textContent = '';
  hand.replaceChildren();
  values.forEach((value, index) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'playing-card';
    card.textContent = '✦';
    card.setAttribute('aria-label', 'Draw card ' + (index + 1));
    card.onclick = () => {
      for (const button of hand.children) button.disabled = true;
      card.classList.add('turned');
      card.textContent = '+' + value;
      const note = {0:'Ruled out. This pick earns 0.', 1:'Shared pick! Each guest earns 1 point.', 3:'Only you picked it! That’s 3 points.'};
      outcome.textContent = note[value] + ' ';
      const again = document.createElement('button');
      again.type = 'button';
      again.className = 'redeal';
      again.textContent = 'Deal again';
      again.onclick = () => { dealPractice(container); hand.firstChild.focus(); };
      outcome.append(again);
      again.focus();
    };
    hand.append(card);
  });
}
