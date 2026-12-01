// Локальный статический сервер без зависимостей.
// Запуск: node serve.mjs            → только этот компьютер (127.0.0.1)
//         HOST=0.0.0.0 node serve.mjs → доступно телефону в той же Wi-Fi сети
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath, а не .pathname: .pathname оставляет пробелы в виде %20,
// и если в имени папки есть пробел, каждый запрос получает 404.
const ROOT = fileURLToPath(new URL('.', import.meta.url));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
};

const server = createServer(async (req, res) => {
  try {
    let urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (urlPath === '/') urlPath = '/index.html';

    const filePath = normalize(join(ROOT, urlPath));
    // Защита от выхода за папку сайта (../../ и т.п.)
    if (!filePath.startsWith(ROOT)) throw new Error('outside root');

    const type = MIME[extname(filePath).toLowerCase()] || 'application/octet-stream';
    const headers = { 'Content-Type': type, 'Cache-Control': 'no-store' };

    // Safari на iPhone не проигрывает видео, если сервер не умеет отдавать
    // его кусками (Range-запросы, ответ 206). Поэтому для .mp4 — отдельная ветка.
    if (type === 'video/mp4') {
      const { size } = await stat(filePath);
      const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
      headers['Accept-Ranges'] = 'bytes';
      if (range) {
        const start = range[1] ? Number(range[1]) : size - Number(range[2]);
        const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
        if (start > end || start >= size) {
          res.writeHead(416, { 'Content-Range': `bytes */${size}` });
          return res.end();
        }
        res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
        return createReadStream(filePath, { start, end }).pipe(res);
      }
      res.writeHead(200, { ...headers, 'Content-Length': size });
      return createReadStream(filePath).pipe(res);
    }

    const body = await readFile(filePath);
    res.writeHead(200, headers);
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('not found');
  }
});

const PORT = Number(process.env.PORT) || 8123;
const HOST = process.env.HOST || '127.0.0.1';
server.listen(PORT, HOST, () => {
  console.log(`Сайт запущен: http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
});
