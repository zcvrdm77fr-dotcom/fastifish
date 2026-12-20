'use strict';
// Vanhat kutsut ohjataan osallistujasivulle ennen mainoskoodin latausta.
if (location.hash) {
  const invite = location.hash;
  history.replaceState(null,'',location.pathname);
  location.replace('/kisa/omat.html'+invite);
}
window.dataLayer = window.dataLayer || [];
function gtag(){window.dataLayer.push(arguments);}
gtag('consent','default',{
  ad_storage:'denied', ad_user_data:'denied', ad_personalization:'denied',
  analytics_storage:'denied', wait_for_update:500
});
