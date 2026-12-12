/**
 * A binary min-heap of keys by priority, which A* takes the cheapest visit
 * from. A key pushed again with a better priority leaves its old entry
 * behind; the search skips entries it has already settled.
 */
export type VisitQueue = {
  readonly push: (key: string, priority: number) => void;
  /** The cheapest key still waiting, or `null` once none is. */
  readonly pop: () => string | null;
};

export const createVisitQueue = (): VisitQueue => {
  const heap: { readonly key: string; readonly priority: number }[] = [];

  const swap = (i: number, j: number) => {
    [heap[i], heap[j]] = [heap[j], heap[i]];
  };

  return {
    push: (key, priority) => {
      heap.push({ key, priority });

      for (let at = heap.length - 1; at > 0;) {
        const parent = (at - 1) >> 1;

        if (heap[parent].priority <= heap[at].priority) {
          break;
        }

        swap(parent, at);
        at = parent;
      }
    },
    pop: () => {
      const top = heap[0];
      const last = heap.pop();

      if (top === undefined || last === undefined) {
        return null;
      }

      if (heap.length > 0) {
        heap[0] = last;

        for (let at = 0; ;) {
          const left = at * 2 + 1;
          const right = left + 1;
          let least = at;

          if (left < heap.length && heap[left].priority < heap[least].priority) {
            least = left;
          }

          if (right < heap.length && heap[right].priority < heap[least].priority) {
            least = right;
          }

          if (least === at) {
            break;
          }

          swap(at, least);
          at = least;
        }
      }

      return top.key;
    },
  };
};
