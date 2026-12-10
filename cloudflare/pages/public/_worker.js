const origin = "https://metanotes.pages.dev";

const pagesEntry = {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.origin !== origin) {
      return Response.redirect(origin + url.pathname + url.search, 308);
    }
    return env.METANOTES.fetch(request);
  },
};

export default pagesEntry;
