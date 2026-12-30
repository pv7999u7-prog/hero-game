// 各年級預設段考（日期與範圍留空，由家長專區設定；範圍會先依單元順序推定）
const mk = (g, names) => names.map((name, i) => ({
  id: i === names.length - 1 ? `g${g}-fin` : i === 0 ? `g${g}-mid` : `g${g}-mid${i + 1}`,
  name, date: '', scope: {},
}));
export const DEFAULT_EXAMS = {};
for (const g of [3, 4, 5, 6]) DEFAULT_EXAMS[g] = mk(g, ['期中考', '期末考']);
for (const g of [7, 8, 9]) DEFAULT_EXAMS[g] = mk(g, ['第一次段考', '第二次段考', '第三次段考']);
export default DEFAULT_EXAMS;
