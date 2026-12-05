import { ExplorerTreeItem, filterExplorerTree } from '../filterExplorerTree';

const createCollection = (
  id: string,
  name: string,
  fOrders: string[] = [],
  rOrders: string[] = []
): ExplorerTreeItem => ({
  name,
  __meta: { fOrders, rOrders },
  __ref: { id },
});

const createFolder = (
  id: string,
  name: string,
  collectionId: string,
  folderId?: string,
  fOrders: string[] = [],
  rOrders: string[] = []
): ExplorerTreeItem => ({
  name,
  __meta: { fOrders, rOrders },
  __ref: { id, collectionId, ...(folderId ? { folderId } : {}) },
});

const createRequest = (
  id: string,
  name: string,
  collectionId: string,
  folderId?: string
): ExplorerTreeItem => ({
  __meta: { name },
  __ref: { id, collectionId, ...(folderId ? { folderId } : {}) },
});

const createTree = () => ({
  collections: [
    createCollection(
      'users-collection',
      'Users Collection',
      ['users-folder', 'admin-folder'],
      ['health-request']
    ),
    createCollection(
      'payments-collection',
      'Payments',
      [],
      ['payment-status-request']
    ),
  ],
  folders: [
    createFolder(
      'users-folder',
      'Users',
      'users-collection',
      undefined,
      ['profiles-folder'],
      ['create-user', 'list-users', 'delete-user']
    ),
    createFolder(
      'profiles-folder',
      'Profiles',
      'users-collection',
      'users-folder',
      [],
      ['update-profile']
    ),
    createFolder('admin-folder', 'Administration', 'users-collection'),
  ],
  requests: [
    createRequest(
      'create-user',
      'Create user',
      'users-collection',
      'users-folder'
    ),
    createRequest(
      'list-users',
      'List users',
      'users-collection',
      'users-folder'
    ),
    createRequest(
      'delete-user',
      'Delete user',
      'users-collection',
      'users-folder'
    ),
    createRequest(
      'update-profile',
      'Update profile',
      'users-collection',
      'profiles-folder'
    ),
    createRequest('health-request', 'Health check', 'users-collection'),
    createRequest(
      'payment-status-request',
      'Payment status',
      'payments-collection'
    ),
  ],
  rootOrders: ['payments-collection', 'users-collection'],
});

describe('filterExplorerTree', () => {
  it('returns the complete tree for an empty or whitespace-only search', () => {
    const tree = createTree();

    for (const search of ['', '   ']) {
      expect(filterExplorerTree({ ...tree, search })).toEqual({
        ...tree,
        expansionPaths: [],
        directMatchIds: [],
      });
    }
  });

  it('returns only a matching collection without its descendants', () => {
    const result = filterExplorerTree({ ...createTree(), search: 'payments' });

    expect(result.collections).toEqual([
      createCollection('payments-collection', 'Payments'),
    ]);
    expect(result.folders).toEqual([]);
    expect(result.requests).toEqual([]);
    expect(result.rootOrders).toEqual(['payments-collection']);
    expect(result.directMatchIds).toEqual(['payments-collection']);
  });

  it('returns a matching folder and its ancestors without descendants', () => {
    const result = filterExplorerTree({
      ...createTree(),
      search: 'administration',
    });

    expect(result.collections[0].__meta).toEqual({
      fOrders: ['admin-folder'],
      rOrders: [],
    });
    expect(result.folders).toEqual([
      createFolder('admin-folder', 'Administration', 'users-collection'),
    ]);
    expect(result.requests).toEqual([]);
    expect(result.rootOrders).toEqual(['users-collection']);
  });

  it('returns a matching endpoint with its ancestors and hides siblings', () => {
    const result = filterExplorerTree({ ...createTree(), search: 'create' });

    expect(result.collections.map((item) => item.__ref.id)).toEqual([
      'users-collection',
    ]);
    expect(result.collections[0].__meta?.fOrders).toEqual(['users-folder']);
    expect(result.folders.map((item) => item.__ref.id)).toEqual([
      'users-folder',
    ]);
    expect(result.folders[0].__meta).toEqual({
      fOrders: [],
      rOrders: ['create-user'],
    });
    expect(result.requests.map((item) => item.__ref.id)).toEqual([
      'create-user',
    ]);
  });

  it('keeps two matching endpoints in their existing sibling order', () => {
    const tree = createTree();
    tree.requests = tree.requests.map((request) => {
      if (request.__ref.id === 'list-users') {
        return {
          ...request,
          __meta: { ...request.__meta, name: 'Update user' },
        };
      }
      if (request.__ref.id === 'delete-user') {
        return {
          ...request,
          __meta: { ...request.__meta, name: 'Delete account' },
        };
      }
      return request;
    });

    const result = filterExplorerTree({ ...tree, search: 'user' });

    expect(result.folders[0].__meta?.rOrders).toEqual([
      'create-user',
      'list-users',
    ]);
    expect(result.requests.map((item) => item.__ref.id)).toEqual([
      'create-user',
      'list-users',
    ]);
  });

  it('matches names without case sensitivity', () => {
    const result = filterExplorerTree({
      ...createTree(),
      search: 'CrEaTe UsEr',
    });

    expect(result.directMatchIds).toEqual(['create-user']);
  });

  it('returns an empty projection when no item matches', () => {
    const result = filterExplorerTree({
      ...createTree(),
      search: 'missing endpoint',
    });

    expect(result).toEqual({
      collections: [],
      folders: [],
      requests: [],
      rootOrders: [],
      expansionPaths: [],
      directMatchIds: [],
    });
  });

  it('returns expansion paths from the collection to each endpoint', () => {
    const result = filterExplorerTree({
      ...createTree(),
      search: 'update profile',
    });

    expect(result.expansionPaths).toEqual([
      ['users-collection', 'users-folder', 'profiles-folder', 'update-profile'],
    ]);
  });

  it('preserves relative order in root and child order arrays', () => {
    const collections = [
      createCollection('collection-a', 'Alpha', [], ['target-a']),
      createCollection('collection-b', 'Beta', [], ['target-b', 'other-b']),
      createCollection('collection-c', 'Gamma', [], ['other-c']),
    ];
    const requests = [
      createRequest('target-a', 'Target alpha', 'collection-a'),
      createRequest('other-b', 'Other beta', 'collection-b'),
      createRequest('target-b', 'Target beta', 'collection-b'),
      createRequest('other-c', 'Other gamma', 'collection-c'),
    ];

    const result = filterExplorerTree({
      collections,
      folders: [],
      requests,
      rootOrders: ['collection-c', 'collection-b', 'collection-a'],
      search: 'target',
    });

    expect(result.rootOrders).toEqual(['collection-b', 'collection-a']);
    expect(result.collections.map((item) => item.__ref.id)).toEqual([
      'collection-a',
      'collection-b',
    ]);
    expect(result.collections[1].__meta?.rOrders).toEqual(['target-b']);
    expect(result.requests.map((item) => item.__ref.id)).toEqual([
      'target-a',
      'target-b',
    ]);
  });

  it('does not mutate collections, folders, requests, or order arrays', () => {
    const tree = createTree();
    const originalTree = JSON.parse(JSON.stringify(tree));

    filterExplorerTree({ ...tree, search: 'create' });

    expect(tree).toEqual(originalTree);
  });

  it('stops walking ancestors when malformed data contains a cycle', () => {
    const folders = [
      createFolder('folder-a', 'Target folder', 'collection-a', 'folder-b'),
      createFolder('folder-b', 'Parent folder', 'collection-a', 'folder-a'),
    ];

    const result = filterExplorerTree({
      collections: [createCollection('collection-a', 'Collection')],
      folders,
      requests: [],
      rootOrders: ['collection-a'],
      search: 'target',
    });

    expect(result.folders.map((item) => item.__ref.id)).toEqual([
      'folder-a',
      'folder-b',
    ]);
    expect(result.expansionPaths).toEqual([['folder-b', 'folder-a']]);
  });
});
