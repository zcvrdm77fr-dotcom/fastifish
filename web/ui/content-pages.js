(function () {
  // Sisältösivuilta oppaisiin johtavat vanhat linkit viedään oikealle opaskeskukselle.
  document.querySelectorAll('a[href="index.html#oppaat"], a[href="/index.html#oppaat"]').forEach(link => {
    link.setAttribute('href', 'kalastusoppaat.html');
  });

  const footerLinks = document.querySelector('.footer-links');
  if (footerLinks) {
    if (!footerLinks.querySelector('a[href="kalastusoppaat.html"]')) {
      const guides = document.createElement('a');
      guides.href = 'kalastusoppaat.html';
      guides.textContent = 'Kalastusoppaat';
      footerLinks.prepend(guides);
    }
    if (!footerLinks.querySelector('a[href="kalareissun-suunnittelu.html"]')) {
      const planner = document.createElement('a');
      planner.href = 'kalareissun-suunnittelu.html';
      planner.textContent = 'Reissusuunnittelu';
      footerLinks.prepend(planner);
    }
  }
})();
