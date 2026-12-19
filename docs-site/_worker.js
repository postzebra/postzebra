export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === "www.postzebra.com") {
      url.hostname = "postzebra.com";
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }
    return env.ASSETS.fetch(request);
  }
};
