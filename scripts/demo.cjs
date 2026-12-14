// Serve only the public dashboard over loopback. No keys, wallet or collector.
const { createServer } = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const dir = path.resolve(__dirname, '../src/dashboard/site');
const types = { '.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.mjs':'text/javascript' };

function server() {
  const allowed = new Set(fs.readdirSync(dir).filter(f => Object.hasOwn(types, path.extname(f))));
  return createServer((req,res) => {
    const file = req.url.split('?')[0].slice(1) || 'index.html';
    if (!allowed.has(file) || !['GET','HEAD'].includes(req.method)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type':types[path.extname(file)] + '; charset=utf-8', 'Cache-Control':'no-store' });
    fs.createReadStream(path.join(dir,file)).pipe(res);
  });
}
module.exports = server;
if (require.main === module) {
  const port = Number(process.env.PORT || 3100);
  server().listen(port,'127.0.0.1',() => console.log('Guardian AI · http://127.0.0.1:' + port));
}
