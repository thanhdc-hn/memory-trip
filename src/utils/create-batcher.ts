interface Pending<V> {
  resolve: (value: V) => void;
  reject: (reason: unknown) => void;
}

/** Groups single-key loads made at nearly the same time into one request. */
export function createBatcher<V>(
  loadMany: (keys: string[]) => Promise<Map<string, V>>,
  { delay = 16, maxSize = 50 } = {},
): (key: string) => Promise<V> {
  let queue = new Map<string, Pending<V>[]>();
  let timer: ReturnType<typeof setTimeout> | null = null;

  const run = async () => {
    if (timer) clearTimeout(timer);
    timer = null;
    const batch = queue;
    queue = new Map();
    try {
      const values = await loadMany([...batch.keys()]);
      for (const [key, waiting] of batch) {
        const value = values.get(key);
        for (const { resolve, reject } of waiting) {
          if (value === undefined) reject(new Error(`No result for ${key}`));
          else resolve(value);
        }
      }
    } catch (err) {
      for (const waiting of batch.values())
        waiting.forEach(({ reject }) => reject(err));
    }
  };

  return (key) =>
    new Promise<V>((resolve, reject) => {
      const waiting = queue.get(key) ?? [];
      waiting.push({ resolve, reject });
      queue.set(key, waiting);
      if (queue.size >= maxSize) void run();
      else timer ??= setTimeout(run, delay);
    });
}
