import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import type { AxiosInstance } from 'axios';

import BookshelfAPI from '@server/api/servarr/bookshelf';

function buildBookshelf(): BookshelfAPI {
  return new BookshelfAPI({
    url: 'http://localhost:8787/api/v1',
    apiKey: 'test',
  });
}

function getAxios(client: BookshelfAPI): AxiosInstance {
  return (client as unknown as { axios: AxiosInstance }).axios;
}

const lookup = [
  {
    foreignBookId: '42',
    foreignEditionId: 'edition-1',
    title: 'Test Book',
    authorTitle: 'Test Author',
    editions: [{ foreignEditionId: 'edition-1', title: 'Test Book' }],
  },
];

describe('BookshelfAPI addBook search trigger', () => {
  afterEach(() => mock.restoreAll());

  it('queues BookSearch after adding a new book', async () => {
    const client = buildBookshelf();
    const get = mock.method(getAxios(client), 'get', async () => ({
      data: lookup,
    }));
    const post = mock.method(getAxios(client), 'post', async (url: string) => {
      if (url === '/book') {
        return { data: { id: 99, title: 'Test Book' } };
      }
      return { data: { id: 7, status: 'queued' } };
    });

    const book = await client.addBook({
      foreignBookId: '42',
      foreignAuthorId: 'author-1',
      profileId: 1,
      metadataProfileId: 1,
      rootFolderPath: '/books',
      searchNow: true,
    });

    assert.equal(book.id, 99);
    assert.equal(get.mock.callCount(), 1);
    assert.equal(post.mock.callCount(), 2);
    assert.equal(post.mock.calls[0].arguments[0], '/book');
    assert.deepEqual(post.mock.calls[1].arguments[0], '/command');
    assert.deepEqual(post.mock.calls[1].arguments[1], {
      name: 'BookSearch',
      bookIds: [99],
    });
  });

  it('does not queue BookSearch when searchNow is false', async () => {
    const client = buildBookshelf();
    mock.method(getAxios(client), 'get', async () => ({
      data: lookup,
    }));
    const post = mock.method(getAxios(client), 'post', async () => ({
      data: { id: 99, title: 'Test Book' },
    }));

    await client.addBook({
      foreignBookId: '42',
      foreignAuthorId: 'author-1',
      profileId: 1,
      metadataProfileId: 1,
      rootFolderPath: '/books',
      searchNow: false,
    });

    assert.equal(post.mock.callCount(), 1);
    assert.equal(post.mock.calls[0].arguments[0], '/book');
  });
});
