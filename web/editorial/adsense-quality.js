function injectGuideHub(){
  const guides = document.getElementById('oppaat');
  if (!guides || document.getElementById('ffGuideHubCallout')) return;
  const head = guides.querySelector('.section-head');
  const card = document.createElement('aside');
  card.id = 'ffGuideHubCallout';
  card.className = 'ff-guide-hub-callout';
  card.innerHTML = `
    <div>
      <span class="ff-guide-hub-kicker">Aloita tästä</span>
      <h3>Tee ensin 10 minuutin kalareissusuunnitelma</h3>
      <p>Valitse aika, paikka A, varapaikka B ja vaihtosääntö. Sen jälkeen avaa kohdelajin tai tekniikan tarkempi opas.</p>
    </div>
    <div class="ff-guide-hub-actions">
      <a class="btn primary" href="kalareissun-suunnittelu.html">Tee reissusuunnitelma</a>
      <a class="btn" href="kalastusoppaat.html">Kaikki oppaat</a>
      <a class="btn" href="vieheen-valinta.html">Vieheen valinta</a>
    </div>`;
  if (head) head.insertAdjacentElement('afterend', card);
  else guides.prepend(card);
}

function suspendAffiliatePromoDuringReview(){
  // Sivuston sisältöarvioinnin ajan etusivulla ei näytetä kaupallista affiliate-tuoteruudukkoa.
  // Varsinaiset ei-kaupalliset varuste- ja turvallisuusvinkit jäävät näkyviin.
  const promoHead = document.querySelector('.gear-promo-head');
  const promoGrid = document.getElementById('gearPromoGrid');
  if (promoHead) promoHead.remove();
  if (promoGrid) promoGrid.remove();
}

function init(){
  suspendAffiliatePromoDuringReview();
  injectGuideHub();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once:true });
else init();
