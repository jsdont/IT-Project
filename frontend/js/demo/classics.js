// Supplement both fresh and existing browser demos without changing any saved IDs.
async function collection(name) {
  const response = await fetch(new URL("../../assets/classics/" + name + ".json", import.meta.url));
  if (!response.ok) throw new Error("Could not load the classics collection.");
  return response.json();
}

export async function addClassics(state) {
  const catalog = await collection("catalog");
  const installed = new Set(state.books.map(book => book.classicSlug));
  if (catalog.every(item => installed.has(item.slug))) return false;

  const files = await Promise.all(["english", "russian", "stories"].map(collection));
  const texts = new Map(files.flat().map(book => [book.slug, book]));
  let userId = Math.max(0, ...state.users.map(user => user.id));
  let bookId = Math.max(0, ...state.books.map(book => book.id));

  catalog.forEach((item, position) => {
    if (installed.has(item.slug)) return;
    const data = texts.get(item.slug);
    let author = state.users.find(user => user.classicAuthor && user.pen_name === item.author);
    if (!author) {
      // These records identify authors only. They have no login address or password.
      author = {id: ++userId, display_name: item.author, pen_name: item.author, role: "author", classicAuthor: true};
      state.users.push(author);
    }
    const published = new Date(Date.UTC(2025, 9, 1 - position)).toISOString();
    const editions = Object.entries(data.titles).map(([language, edition_title], column) => ({
      language, edition_title,
      segments: data.passages.map((pair, i) => ({key: "S" + (i + 1), order: i + 1, text: pair[column]})),
    }));
    state.books.push({
      id: ++bookId, classicSlug: item.slug, title: item.title, author_id: author.id,
      description: data.description, genre: state.genres.find(g => g.slug === data.genre),
      price: item.price, currency: "USD", original_language: data.original, editions,
      status: "published", published_at: published, updated_at: published,
      sample_segments: data.passages.length <= 6 ? 1 : 2, rights_declared: true,
      rights_note: "Public domain source: " + item.source + " | Translation: " +
        (item.translation_source || "New translation for this project"),
    });
  });
  return true;
}
