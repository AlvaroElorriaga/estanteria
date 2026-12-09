import { afterEach, describe, expect, it, vi } from 'vitest';
import { bookCoverCandidates, searchBooks } from '../catalog';

afterEach(() => vi.unstubAllGlobals());

describe('portadas de libros', () => {
  it('si Google falla (429) usa Open Library con título limpio y apellido', async () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (u: string | URL) => {
      const s = String(u); calls.push(s);
      if (s.includes('googleapis')) return new Response('', { status: 429 });
      return new Response(JSON.stringify({ docs: [{ title: 'Fundación', author_name: ['Isaac Asimov'], cover_i: 123 }] }));
    }));
    const r = await bookCoverCandidates({ title: 'Fundación (Trilogía de la Fundación, #1)', creator: 'Isaac Asimov', isbn: '9788497594257' });
    const ol = calls.find((c) => c.includes('openlibrary.org/search'))!;
    expect(decodeURIComponent(ol)).toContain('title=Fundación&');
    expect(ol).toContain('author=Asimov');
    expect(r.urls).toEqual(['https://covers.openlibrary.org/b/id/123-L.jpg', 'https://covers.openlibrary.org/b/isbn/9788497594257-L.jpg?default=false']);
  });
  it('la búsqueda manual también cae a Open Library', async () => {
    vi.stubGlobal('fetch', vi.fn(async (u: string | URL) => String(u).includes('googleapis')
      ? new Response('', { status: 429 })
      : new Response(JSON.stringify({ docs: [{ title: 'Patria', cover_i: 9 }] }))));
    const r = await searchBooks('patria aramburu');
    expect(r[0].cover).toContain('/b/id/9-L.jpg');
  });
});
