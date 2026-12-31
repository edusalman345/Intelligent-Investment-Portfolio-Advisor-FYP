export const watchSymbols = ['OGDC','PSO','LUCK','HBL','SYS','KSE100','KSEALL'] as const;
export interface PkrWatchlist {
  id: string;
  name: string;
  symbols: (typeof watchSymbols)[number][];
}
