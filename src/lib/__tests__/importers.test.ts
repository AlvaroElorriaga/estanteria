import { describe, expect, it } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { letterboxdFiles, mergeImport, parseGoodreads, parseLetterboxd } from '../importers';

const GR = `Book Id,Title,Author,Author l-f,Additional Authors,ISBN,ISBN13,My Rating,Average Rating,Publisher,Binding,Number of Pages,Year Published,Original Publication Year,Date Read,Date Added,Bookshelves,Bookshelves with positions,Exclusive Shelf,My Review,Spoiler,Private Notes,Read Count,Owned Copies
1,"Cien años de soledad","Gabriel García Márquez","García Márquez, Gabriel",,"=""0060883286""","=""9780060883287""",5,4.11,Harper,Paperback,417,2006,1967,2024/11/24,2020/01/02,"clasicos","clasicos (#1)",read,"Obra maestra<br/>total",,"nota privada",2,0
2,"Patria","Fernando Aramburu","Aramburu, Fernando",,"=""""","=""""",0,4.2,Tusquets,Hardcover,656,2016,2016,,2026/12/01,,,currently-reading,,,,0,0
3,"Ulises","James Joyce","Joyce, James",,"=""""","=""""",0,3.7,X,Paperback,730,1922,1922,,2025/03/01,"abandonados","abandonados (#2)",abandonados,,,,0,0
4,"Dune","Frank Herbert","Herbert, Frank",,"=""""","=""""",0,4.2,X,Paperback,600,1965,1965,,2025/03/01,to-read,to-read (#3),to-read,,,,0,0
`;

describe('Goodreads', () => {
  it('lee estados, notas, ISBN y relecturas', () => {
    const { items } = parseGoodreads(GR, '2026-12-09T00:00:00Z');
    expect(items).toHaveLength(4);
    const cien = items[0];
    expect(cien.status).toBe('read');
    expect(cien.isbn).toBe('9780060883287');
    expect(cien.rating).toBe(5);
    expect(cien.year).toBe(1967);
    expect(cien.log).toHaveLength(2);
    expect(cien.log[0].date).toBe('2024-11-24');
    expect(cien.log[0].note).toContain('Obra maestra\ntotal');
    expect(cien.log[0].note).toContain('nota privada');
    expect(cien.tags).toEqual(['clasicos']);
    expect(items[1].status).toBe('reading');
    expect(items[1].rating).toBeUndefined();
    expect(items[2].status).toBe('dropped');
    expect(items[3].status).toBe('want');
  });
  it('rechaza otro CSV', () => {
    expect(() => parseGoodreads('a,b\n1,2')).toThrow();
  });
});

const zip = zipSync({
  'letterboxd-x/watched.csv': strToU8('Date,Name,Year,Letterboxd URI\n2024-01-01,Parasite,2019,https://boxd.it/a\n2024-02-01,Aftersun,2022,https://boxd.it/b\n'),
  'letterboxd-x/ratings.csv': strToU8('Date,Name,Year,Letterboxd URI,Rating\n2024-01-01,Parasite,2019,https://boxd.it/a,4.5\n'),
  'letterboxd-x/diary.csv': strToU8('Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2024-01-02,Parasite,2019,https://boxd.it/d1,4,,cine,2024-01-01\n2024-06-02,Parasite,2019,https://boxd.it/d2,4.5,Yes,,2024-06-01\n'),
  'letterboxd-x/reviews.csv': strToU8('Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date\n2024-06-02,Parasite,2019,https://boxd.it/r1,4.5,Yes,"Mejor la segunda vez",,2024-06-01\n'),
  'letterboxd-x/watchlist.csv': strToU8('Date,Name,Year,Letterboxd URI\n2024-03-01,Perfect Days,2023,https://boxd.it/c\n2024-03-01,Parasite,2019,https://boxd.it/a\n'),
  'letterboxd-x/lists/fav.csv': strToU8('x'),
});

describe('Letterboxd', () => {
  it('une watched, ratings, diary, reviews y watchlist', () => {
    const { items } = parseLetterboxd(letterboxdFiles(zip));
    expect(items).toHaveLength(3);
    const p = items.find((i) => i.title === 'Parasite')!;
    expect(p.status).toBe('watched');
    expect(p.rating).toBe(4.5);
    expect(p.log).toHaveLength(2);
    expect(p.log[1].rewatch).toBe(true);
    expect(p.log[1].note).toBe('Mejor la segunda vez');
    expect(p.tags).toEqual(['cine']);
    expect(items.find((i) => i.title === 'Aftersun')!.log).toHaveLength(1);
    expect(items.find((i) => i.title === 'Perfect Days')!.status).toBe('want');
  });
});

describe('Reimportar', () => {
  it('no duplica y conserva lo editado', () => {
    const first = parseLetterboxd(letterboxdFiles(zip)).items;
    const edited = first.map((i) => (i.title === 'Parasite' ? { ...i, rating: 4.75 } : i));
    const again = parseLetterboxd(letterboxdFiles(zip)).items;
    const r = mergeImport(edited, again);
    expect(r.added).toBe(0);
    expect(r.updated).toBe(0);
    const more = again.map((i) => (i.title === 'Perfect Days' ? { ...i, status: 'watched' as const, log: [{ id: 'z', date: '2026-12-01', rating: 4 }] } : i));
    const r2 = mergeImport(edited, more);
    expect(r2.updated).toBe(1);
    expect(r2.toSave[0].status).toBe('watched');
  });
});
