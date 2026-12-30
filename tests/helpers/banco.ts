/** Banco em memória com subcoleções e transação, no jeito que o servidor usa. */
export function bancoFalso() {
  const docs = new Map<string, any>();
  const ref = (caminho: string): any => ({
    id: caminho.split('/').pop(), path: caminho,
    async get() { const d = docs.get(caminho); return { id: caminho.split('/').pop(), exists: d !== undefined, data: () => (d === undefined ? undefined : { ...d }), ref: ref(caminho) }; },
    async set(d: any, o?: any) { docs.set(caminho, o?.merge ? { ...(docs.get(caminho) || {}), ...d } : { ...d }); },
    async update(d: any) { if (!docs.has(caminho)) throw new Error('NOT_FOUND'); docs.set(caminho, { ...docs.get(caminho), ...d }); },
    async delete() { docs.delete(caminho); },
    collection: (sub: string) => colecao(`${caminho}/${sub}`),
  });
  const colecao = (nome: string, filtro: (d: any) => boolean = () => true): any => ({
    doc: (id: string) => ref(`${nome}/${id}`),
    async add(d: any) { const id = `auto_${docs.size}`; docs.set(`${nome}/${id}`, d); return { id }; },
    where: (campo: string, _op: string, valor: any) => colecao(nome, (d) => filtro(d) && d[campo] === valor),
    limit: () => colecao(nome, filtro),
    async get() {
      const achados = await Promise.all([...docs.keys()].filter((k) => k.startsWith(`${nome}/`) && !k.slice(nome.length + 1).includes('/') && filtro(docs.get(k))).map((k) => ref(k).get()));
      return { docs: achados, empty: achados.length === 0, size: achados.length };
    },
  });
  let fila: Promise<any> = Promise.resolve();
  return {
    docs,
    collection: (n: string) => colecao(n),
    batch() { const ops: Array<() => Promise<void>> = []; return { update: (r: any, d: any) => { ops.push(() => r.update(d)); }, delete: (r: any) => { ops.push(() => r.delete()); }, commit: async () => { for (const op of ops) await op(); } }; },
    getAll: async (...rs: any[]) => Promise.all(rs.map((r) => r.get())),
    runTransaction(fn: any) {
      const roda = fila.then(async () => {
        const ops: Array<() => Promise<void>> = [];
        const t: any = { get: (r: any) => r.get(), set: (r: any, d: any, o?: any) => { ops.push(() => r.set(d, o)); return t; }, update: (r: any, d: any) => { ops.push(() => r.update(d)); return t; } };
        const saida = await fn(t);
        for (const op of ops) await op();
        return saida;
      });
      fila = roda.catch(() => undefined);
      return roda;
    },
  };
}
