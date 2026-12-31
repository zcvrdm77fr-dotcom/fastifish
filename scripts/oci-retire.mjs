// Final one-shot deployment on the original Railway service.
// It never loads FastFishing, opens the data volume, or accepts application writes.
// End successfully once Railway has handed over from the migration process.
import http from 'node:http';

const server = http.createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.url === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ maintenance: true, phase: 'retired' }));
  }
  if (['GET', 'HEAD'].includes(req.method) && ['/', '/saaliit', '/saaliit/'].includes(req.url)) {
    res.writeHead(302, { Location: 'https://fastfishin.com/#saaliit' });
    return res.end();
  }
  res.writeHead(410, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'FastFishingin palvelin on vaihtunut. Päivitä sivu osoitteessa fastfishin.com.' }));
});
server.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => {
  setTimeout(() => {
    server.close();
    server.closeAllConnections();
    console.info('FastFishing API moved to Oracle. Shutting down the old service.');
  }, 60000);
});
