import figlet from 'figlet';

const server = Bun.serve({
  port: 3000,
  routes: {
    "/": () => new Response(Bun.file("./index.html")),
    "/style.css": () => new Response(Bun.file("./style.css"), {
      headers: { "Content-Type": "text/css" }
    }),
    "/digger.js": () => new Response(Bun.file("./digger.js"), {
      headers: { "Content-Type": "application/javascript" }
    }),
    "/figlet": () => {
      const body = figlet.textSync('Bun!');
      return new Response(body);
    }
  }
});

console.log(`Listening on ${server.url}`);