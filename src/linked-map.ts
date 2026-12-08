class Node<K, V> {
  public prev: Node<K, V> | null = null;
  public next: Node<K, V> | null = null;
  public deleted = false;

  constructor(
    public readonly key: K,
    public value: V,
    /**
     * Token of the iterator that last visited this node.
     */
    public visited: number,
  ) {}
}

export class LinkedMap<K, V> implements Map<K, V> {
  private _map: Map<K, Node<K, V>> = new Map();
  private _head: Node<K, V> | null = null;
  private _tail: Node<K, V> | null = null;
  private _version = 0;
  private _restart = 0;
  private _iter = 0;

  constructor(iterable?: Iterable<readonly [K, V]> | null) {
    if (iterable) {
      for (const [k, v] of iterable) {
        this.set(k, v);
      }
    }
  }

  dispose(): void {
    this._map.clear();
    this._head = null;
    this._tail = null;
    this._version++;
    this._restart++;
  }

  clear(): void {
    this.dispose();
  }

  delete(key: K): boolean {
    const node = this._map.get(key);
    if (!node) {
      return false;
    }

    this._map.delete(key);

    node.deleted = true;
    const prev = node.prev;
    const next = node.next;

    if (this._head === node) {
      this._head = next;
    }
    if (this._tail === node) {
      this._tail = prev;
    }

    if (prev) {
      prev.next = next;
    }
    if (next) {
      next.prev = prev;
    }

    this._version++;
    return true;
  }

  forEach(
    callbackfn: (value: V, key: K, map: Map<K, V>) => void,
    thisArg?: any,
  ): void {
    const cb = thisArg !== undefined ? callbackfn.bind(thisArg) : callbackfn;
    for (const node of this._walk()) {
      cb(node.value, node.key, this);
    }
  }

  get(key: K): V | undefined {
    return this._map.get(key)?.value;
  }

  get_and_move_to_tail(key: K): V | undefined {
    const node = this._map.get(key);
    if (!node) {
      return;
    }

    if (node !== this._tail) {
      node.deleted = true;
      const prev = node.prev;
      const next = node.next!;

      if (this._head === node) {
        this._head = next;
      }

      if (prev) {
        prev.next = next;
      }
      next.prev = prev;

      const new_node = new Node(key, node.value, node.visited);
      this._map.set(key, new_node);
      new_node.prev = this._tail;
      this._tail!.next = new_node;
      this._tail = new_node;
      this._version++;
    }

    return node.value;
  }

  has(key: K): boolean {
    return this._map.has(key);
  }

  set(key: K, value: V): this {
    const node = this._map.get(key);
    if (node) {
      node.value = value;

      if (node !== this._tail) {
        node.deleted = true;
        const prev = node.prev;
        const next = node.next!;

        if (this._head === node) {
          this._head = next;
        }

        if (prev) {
          prev.next = next;
        }
        next.prev = prev;

        const new_node = new Node(key, value, node.visited);
        this._map.set(key, new_node);
        new_node.prev = this._tail;
        this._tail!.next = new_node;
        this._tail = new_node;
      }
    } else {
      const node = new Node(key, value, 0);
      this._map.set(key, node);

      if (this._tail) {
        node.prev = this._tail;
        this._tail.next = node;
      } else {
        this._head = node;
      }
      this._tail = node;
    }

    this._version++;
    return this;
  }

  get size(): number {
    return this._map.size;
  }

  *entries(): MapIterator<[K, V]> {
    for (const node of this._walk()) {
      yield [node.key, node.value];
    }
  }

  *keys(): MapIterator<K> {
    for (const node of this._walk()) {
      yield node.key;
    }
  }

  *values(): MapIterator<V> {
    for (const node of this._walk()) {
      yield node.value;
    }
  }

  [Symbol.iterator](): MapIterator<[K, V]> {
    return this.entries();
  }

  [Symbol.toStringTag] = "LinkedMap";

  private *_walk(): Generator<Node<K, V>> {
    const token = ++this._iter;

    let restart = this._restart;
    let version = this._version;
    let node = this._head;

    while (node) {
      if (node.deleted || node.visited === token) {
        node = node.next;
        continue;
      }

      node.visited = token;
      yield node;

      // The map was cleared while iterating: restart from the new head.
      if (this._restart !== restart) {
        restart = this._restart;
        version = this._version;
        node = this._head;
        continue;
      }

      node = node.next;
      // The iterator reached the tail but the map changed: nodes may have been
      // appended (or re-linked), so rescan from the head; visited nodes are
      // skipped by the check above.
      if (!node && this._version !== version) {
        version = this._version;
        node = this._head;
      }
    }
  }
}
