function suspendAffiliatePromoDuringReview(){
  // Sivuston sisältöarvioinnin ajan etusivulla ei näytetä kaupallista affiliate-tuoteruudukkoa.
  // Varsinaiset ei-kaupalliset varuste- ja turvallisuusvinkit jäävät näkyviin.
  const promoHead = document.querySelector('.gear-promo-head');
  const promoGrid = document.getElementById('gearPromoGrid');
  if (promoHead) promoHead.remove();
  if (promoGrid) promoGrid.remove();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', suspendAffiliatePromoDuringReview, { once:true });
else suspendAffiliatePromoDuringReview();
