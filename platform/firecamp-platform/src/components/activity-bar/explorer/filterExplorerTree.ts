type ExplorerTreeMeta = {
  name?: string;
  fOrders?: string[];
  rOrders?: string[];
};

type ExplorerTreeReference = {
  id: string;
  collectionId?: string;
  folderId?: string;
};

export type ExplorerTreeItem = {
  name?: string;
  __meta?: ExplorerTreeMeta;
  __ref: ExplorerTreeReference;
};

type FilterExplorerTreeInput<
  Collection extends ExplorerTreeItem,
  Folder extends ExplorerTreeItem,
  Request extends ExplorerTreeItem
> = {
  collections: readonly Collection[];
  folders: readonly Folder[];
  requests: readonly Request[];
  rootOrders: readonly string[];
  search: string;
};

export type FilterExplorerTreeResult<
  Collection extends ExplorerTreeItem,
  Folder extends ExplorerTreeItem,
  Request extends ExplorerTreeItem
> = {
  collections: Collection[];
  folders: Folder[];
  requests: Request[];
  rootOrders: string[];
  expansionPaths: string[][];
  directMatchIds: string[];
};

const cloneItem = <Item extends ExplorerTreeItem>(item: Item): Item => {
  const clonedMeta = item.__meta
    ? {
        ...item.__meta,
        ...(item.__meta.fOrders ? { fOrders: [...item.__meta.fOrders] } : {}),
        ...(item.__meta.rOrders ? { rOrders: [...item.__meta.rOrders] } : {}),
      }
    : undefined;

  return {
    ...item,
    ...(clonedMeta ? { __meta: clonedMeta } : {}),
    __ref: { ...item.__ref },
  } as Item;
};

const cloneItemWithVisibleOrders = <Item extends ExplorerTreeItem>(
  item: Item,
  visibleIds: Record<string, boolean>
): Item => {
  const clonedItem = cloneItem(item);
  if (!clonedItem.__meta) return clonedItem;

  return {
    ...clonedItem,
    __meta: {
      ...clonedItem.__meta,
      ...(clonedItem.__meta.fOrders
        ? {
            fOrders: clonedItem.__meta.fOrders.filter((id) =>
              Boolean(visibleIds[id])
            ),
          }
        : {}),
      ...(clonedItem.__meta.rOrders
        ? {
            rOrders: clonedItem.__meta.rOrders.filter((id) =>
              Boolean(visibleIds[id])
            ),
          }
        : {}),
    },
  } as Item;
};

const getItemName = (item: ExplorerTreeItem): string =>
  item.name || item.__meta?.name || '';

const getParentId = (item: ExplorerTreeItem): string | undefined =>
  item.__ref.folderId || item.__ref.collectionId;

export const filterExplorerTree = <
  Collection extends ExplorerTreeItem,
  Folder extends ExplorerTreeItem,
  Request extends ExplorerTreeItem
>({
  collections,
  folders,
  requests,
  rootOrders,
  search,
}: FilterExplorerTreeInput<
  Collection,
  Folder,
  Request
>): FilterExplorerTreeResult<Collection, Folder, Request> => {
  const normalizedSearch = search.trim().toLowerCase();

  if (!normalizedSearch) {
    return {
      collections: collections.map(cloneItem),
      folders: folders.map(cloneItem),
      requests: requests.map(cloneItem),
      rootOrders: [...rootOrders],
      expansionPaths: [],
      directMatchIds: [],
    };
  }

  const allItems: ExplorerTreeItem[] = [
    ...collections,
    ...folders,
    ...requests,
  ];
  const itemsById = allItems.reduce<Record<string, ExplorerTreeItem>>(
    (items, item) => {
      items[item.__ref.id] = item;
      return items;
    },
    Object.create(null)
  );
  const directMatches = allItems.filter(
    (item) => getItemName(item).toLowerCase().indexOf(normalizedSearch) >= 0
  );
  const visibleIds: Record<string, boolean> = Object.create(null);
  const expansionPaths = directMatches.map((directMatch) => {
    const path: string[] = [];
    const visitedIds: Record<string, boolean> = Object.create(null);
    let currentId: string | undefined = directMatch.__ref.id;

    while (currentId && !visitedIds[currentId]) {
      const currentItem = itemsById[currentId];
      if (!currentItem) break;

      visitedIds[currentId] = true;
      visibleIds[currentId] = true;
      path.push(currentId);
      currentId = getParentId(currentItem);
    }

    return path.reverse();
  });

  return {
    collections: collections
      .filter((item) => Boolean(visibleIds[item.__ref.id]))
      .map((item) => cloneItemWithVisibleOrders(item, visibleIds)),
    folders: folders
      .filter((item) => Boolean(visibleIds[item.__ref.id]))
      .map((item) => cloneItemWithVisibleOrders(item, visibleIds)),
    requests: requests
      .filter((item) => Boolean(visibleIds[item.__ref.id]))
      .map(cloneItem),
    rootOrders: rootOrders.filter((id) => Boolean(visibleIds[id])),
    expansionPaths,
    directMatchIds: directMatches.map((item) => item.__ref.id),
  };
};
